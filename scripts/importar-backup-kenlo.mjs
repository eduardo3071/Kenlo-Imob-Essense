// Importa o backup do Kenlo Imob (pasta com as planilhas .xlsx) para o banco do CRM.
//
//   1. Rode supabase/schema.sql no SQL Editor do Supabase (cria as colunas kenlo_id).
//   2. Coloque no .env.local: NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY.
//   3. npm run importar:kenlo -- "C:\caminho\Backup-Essense"            (grava)
//      npm run importar:kenlo -- "C:\caminho\Backup-Essense" --simular  (só confere, não grava nada)
//      npm run importar:kenlo -- "C:\caminho\Backup-Essense" --atualizar (sobrescreve o que já foi importado)
//
// Pode rodar de novo quantas vezes quiser: cada registro guarda o id do Kenlo (kenlo_id)
// e nada é duplicado. Sem --atualizar, registros já importados não são alterados
// (o que a equipe editou no CRM fica como está).
//
// O backup tem dados pessoais de clientes (LGPD). Ele nunca deve ir para o GitHub:
// deixe a pasta fora do projeto. Este script lê a pasta e grava direto no Supabase.

import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const args = process.argv.slice(2);
const pasta = args.find((a) => !a.startsWith('--'));
const SIMULAR = args.includes('--simular');
const ATUALIZAR = args.includes('--atualizar');

if (!pasta || !fs.existsSync(path.join(pasta, 'Clientes.xlsx'))) {
  console.error('Informe a pasta do backup (a que tem Clientes.xlsx e Imoveis.xlsx).');
  console.error('Ex.: npm run importar:kenlo -- "C:\\Backup-Essense" --simular');
  process.exit(1);
}

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SECRET_KEY;
if (!SIMULAR && (!URL_SUPABASE || !CHAVE)) {
  console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local (ou rode com --simular).');
  process.exit(1);
}
const db = SIMULAR ? null : createClient(URL_SUPABASE, CHAVE, { auth: { persistSession: false } });

// ---------------------------------------------------------------------------
// Leitura das planilhas
// ---------------------------------------------------------------------------
async function ler(arquivo) {
  const caminho = path.join(pasta, arquivo);
  if (!fs.existsSync(caminho)) {
    console.warn(`  (sem ${arquivo}, pulando)`);
    return [];
  }
  // As planilhas do Kenlo não abrem no leitor em streaming do exceljs; lê o arquivo inteiro.
  const livro = new ExcelJS.Workbook();
  await livro.xlsx.readFile(caminho);
  const linhas = [];
  let cab = null;
  livro.worksheets[0].eachRow({ includeEmpty: false }, (linha) => {
    const v = linha.values.slice(1).map((x) => (x && typeof x === 'object' ? (x.text ?? x.result ?? String(x)) : x));
    if (!cab) cab = v.map((c) => String(c ?? '').trim());
    else linhas.push(Object.fromEntries(cab.map((c, i) => [c, v[i] ?? ''])));
  });
  return linhas;
}

// ---------------------------------------------------------------------------
// Conversões
// ---------------------------------------------------------------------------
const sim = (v) => String(v).trim().toLowerCase() === 'sim';
const texto = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
const ou = (v) => texto(v) || null;
const id = (v) => {
  const s = texto(v).replace(/\.0+$/, '');
  return s && s !== '0' ? s : null;
};
const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
};
const int = (v) => {
  const m = String(v ?? '').match(/\d+/);
  const n = m ? Number(m[0]) : 0;
  return n > 0 ? n : null;
};
// "11/24/2026 4:35:53 PM" (horário de Brasília) -> ISO
function quando(v) {
  const m = String(v ?? '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?)?/i);
  if (!m) return null;
  let h = Number(m[4] ?? 0);
  if (m[7]) h = (h % 12) + (m[7].toUpperCase() === 'PM' ? 12 : 0);
  const p = (n) => String(n).padStart(2, '0');
  return `${m[3]}-${p(m[1])}-${p(m[2])}T${p(h)}:${m[5] ?? '00'}:${m[6] ?? '00'}-03:00`;
}
const dia = (v) => quando(v)?.slice(0, 10) ?? null;
const reais = (n) => (n == null ? '' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const linhas = (...partes) => partes.filter((p) => p && String(p).trim()).join('\n') || null;

/** "Celular: (11) 99999-9999 Tel. Comercial: (11) 4748-0000" -> [{rotulo, numero}] */
function telefones(v) {
  const s = texto(v);
  if (!s) return [];
  const partes = s.split(/(?=(?:Celular|Tel\.\s*\w+|Telefone|Fax|Recado|WhatsApp)\s*:)/i);
  const out = [];
  for (const p of partes) {
    const m = p.match(/^\s*([^:]+):\s*(.*)$/);
    const rotulo = m ? m[1].trim() : '';
    let d = (m ? m[2] : p).replace(/\D/g, '');
    if (d.length < 8) continue;
    if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
    // WhatsApp só para celular de verdade (11 dígitos começando com 9 depois do DDD).
    out.push({ rotulo, numero: d, celular: d.length === 11 && d[2] === '9' });
  }
  return out;
}
function formatarTel(d) {
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}
const emails = (v) =>
  texto(v)
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));

const ORIGEM = [
  [/imovel\s*web/i, 'Imovelweb'],
  [/placa|faixa/i, 'Placa'],
  [/site/i, 'Site'],
  [/viva\s*real/i, 'Viva Real'],
  [/zap/i, 'ZAP Imóveis'],
  [/chaves\s*na\s*m/i, 'Chaves na Mão'],
  [/indica/i, 'Indicação'],
  [/google/i, 'Google'],
  [/whats/i, 'WhatsApp'],
  [/olx/i, 'OLX'],
  [/instagram/i, 'Instagram'],
  [/facebook/i, 'Facebook'],
  [/telefone|liga/i, 'Telefone'],
  [/plant/i, 'Plantão']
];
const origemDe = (v) => ORIGEM.find(([r]) => r.test(String(v ?? '')))?.[1] ?? 'Kenlo';

const STATUS_IMOVEL = { Ativo: 'disponivel', Vendido: 'vendido', Locado: 'alugado' };

const CARACTERISTICAS = {
  'condominio fechado': 'Condomínio fechado', cozinha: 'Cozinha', copa: 'Copa', lavanderia: 'Lavanderia',
  'dormitorio empregada': 'Dormitório de empregada', 'banheiro empregada': 'Banheiro de empregada', despensa: 'Despensa',
  'area serviço': 'Área de serviço', edicula: 'Edícula', caseiro: 'Casa de caseiro', zelador: 'Zelador',
  churrasqueira: 'Churrasqueira', adega: 'Adega', 'quadra poliesportiva': 'Quadra poliesportiva', sauna: 'Sauna',
  vestiario: 'Vestiário', 'campo futebol': 'Campo de futebol', lavabo: 'Lavabo', varanda: 'Varanda', sacada: 'Sacada',
  hidro: 'Hidromassagem', 'armario cozinha': 'Armário na cozinha', 'armario closet': 'Closet',
  'armario banheiro': 'Armário no banheiro', decorado: 'Decorado', 'tv cabo': 'TV a cabo', quintal: 'Quintal',
  escritorio: 'Escritório', alarme: 'Alarme', portao: 'Portão eletrônico', deposito: 'Depósito', terraco: 'Terraço',
  'jardim inverno': 'Jardim de inverno', 'pe direito duplo': 'Pé-direito duplo', lareira: 'Lareira', mobiliado: 'Mobiliado',
  ofuro: 'Ofurô', 'estacao gas': 'Gás encanado', doca: 'Doca', 'cabine primaria': 'Cabine primária',
  'ponte rolante': 'Ponte rolante', 'aquecimento solar': 'Aquecimento solar', recepcao: 'Recepção', guarita: 'Guarita',
  gerador: 'Gerador', mezanino: 'Mezanino', 'armario corredor': 'Armário no corredor',
  'armario dormitorio': 'Armário nos dormitórios', ar: 'Ar-condicionado', elevador: 'Elevador', trifasico: 'Energia trifásica',
  'garagem caminhao': 'Garagem para caminhão', piscina: 'Piscina', 'piso frio': 'Piso frio', 'piso laminado': 'Piso laminado',
  'piso porcelanato': 'Porcelanato', pomar: 'Pomar', artesiano: 'Poço artesiano', lago: 'Lago',
  'varanda gourmet': 'Varanda gourmet', solarium: 'Solarium', 'piso aquecido': 'Piso aquecido'
};

// ---------------------------------------------------------------------------
// Gravação no Supabase
// ---------------------------------------------------------------------------
const resumo = {};

/** Liga registros já existentes no CRM (sem kenlo_id) aos do backup, para não duplicar. */
async function adotar(tabela, coluna, pares) {
  const adotados = new Set();
  if (SIMULAR || pares.length === 0) return adotados;
  for (const [valor, kenloId] of pares) {
    const { data, error } = await db.from(tabela).update({ kenlo_id: kenloId }).is('kenlo_id', null).eq(coluna, valor).select('id');
    if (error) throw new Error(`${tabela}: ${error.message}`);
    if (data?.length) adotados.add(kenloId);
  }
  return adotados;
}

/**
 * Grava em lotes (chave: kenlo_id). O backup do Kenlo repete algumas linhas: fica a última.
 * `completar` lista kenlo_ids que devem ser atualizados mesmo sem --atualizar
 * (registros que já existiam no CRM e acabaram de ser ligados ao backup).
 */
async function gravar(tabela, registros, lote = 500, completar = new Set()) {
  const unicos = [...new Map(registros.map((r) => [r.kenlo_id, r])).values()];
  resumo[tabela] = { lidos: unicos.length };
  if (SIMULAR) return;
  let erros = 0;
  const grupos = [
    [unicos.filter((r) => !completar.has(r.kenlo_id)), !ATUALIZAR],
    [unicos.filter((r) => completar.has(r.kenlo_id)), false]
  ];
  for (const [lista, soNovos] of grupos) {
    for (let n = 0; n < lista.length; n += lote) {
      const parte = lista.slice(n, n + lote);
      const { error } = await db.from(tabela).upsert(parte, { onConflict: 'kenlo_id', ignoreDuplicates: soNovos });
      if (error) {
        erros += parte.length;
        console.error(`  ${tabela} (${n}-${n + parte.length}): ${error.message}`);
      }
      if (lista.length > 5000 && (n / lote) % 20 === 0) process.stdout.write(`  ${tabela}: ${n + parte.length}/${lista.length}\r`);
    }
  }
  resumo[tabela].erros = erros;
}

/** kenlo_id -> uuid de tudo que já está no banco. */
async function mapa(tabela) {
  const m = new Map();
  if (SIMULAR) return m;
  for (let de = 0; ; de += 1000) {
    const { data, error } = await db.from(tabela).select('id,kenlo_id').not('kenlo_id', 'is', null).order('kenlo_id').range(de, de + 999);
    if (error) throw new Error(`${tabela}: ${error.message}`);
    data.forEach((r) => m.set(r.kenlo_id, r.id));
    if (data.length < 1000) break;
  }
  return m;
}
// No modo simulação, devolve um id fictício para conferir as ligações.
const ref = (m, k) => (k == null ? null : SIMULAR ? `sim:${k}` : (m.get(k) ?? null));

// ---------------------------------------------------------------------------
console.log(`Lendo o backup em ${pasta} …`);
const [
  usuarios, clientes, perfis, cliUsuarios, atendimentos, visitas,
  imoveis, fotos, imoveisUsuarios, fechamentos, propostas
] = await Promise.all([
  'Usuarios.xlsx', 'Clientes.xlsx', 'ClientesPerfis.xlsx', 'ClientesUsuarios.xlsx', 'ClientesAtendimentos.xlsx',
  'ClientesVisitas.xlsx', 'Imoveis.xlsx', 'ImoveisFotos.xlsx', 'ImoveisUsuarios.xlsx', 'ImoveisFechamentos.xlsx',
  'ImoveisPropostas.xlsx'
].map(ler));
console.log(`  ${clientes.length} clientes, ${imoveis.length} imóveis, ${atendimentos.length} atendimentos.`);

// ---- 1. Corretores ----------------------------------------------------------
const kenloUsuarios = usuarios
  .filter((u) => id(u.id))
  .map((u) => ({
    id: id(u.id),
    nome: texto(u.nome) || texto(u['nome completo']) || `Usuário ${id(u.id)}`,
    email: emails(u['e-mail'])[0] ?? null,
    creci: ou(String(u.creci ?? '').replace(/\s+/g, ' ')),
    cargo: ou(u.perfil) ?? ou(u.cargo),
    ativo: texto(u.status) === 'Ativo'
  }));
resumo.kenlo_usuarios = { lidos: kenloUsuarios.length };
if (!SIMULAR) {
  const { error } = await db.from('kenlo_usuarios').upsert(kenloUsuarios, { onConflict: 'id', ignoreDuplicates: false });
  if (error) throw new Error(`kenlo_usuarios: ${error.message} — rodou o supabase/schema.sql atualizado?`);
}

// ---- 2. Contatos (clientes, proprietários e leads) ---------------------------
const donos = new Set(imoveis.map((i) => id(i['id cliente'])).filter(Boolean));
const compradores = new Set([
  ...propostas.map((p) => id(p['id cliente'])),
  ...fechamentos.flatMap((f) => texto(f['id clientes']).split(/[,;\s]+/).map(id)),
  ...visitas.map((v) => id(v['id cliente']))
].filter(Boolean));
const proprietariosCU = new Set(cliUsuarios.filter((c) => /propriet/i.test(c.tipo)).map((c) => id(c['id cliente'])));

const ultimoPerfil = new Map();
for (const p of perfis) {
  const c = id(p['id cliente']);
  const a = ultimoPerfil.get(c);
  if (!a || (quando(p['data cadastro']) ?? '') > (quando(a['data cadastro']) ?? '')) ultimoPerfil.set(c, p);
}
// Corretor do cliente: vínculo "Interessado"/"Proprietário" mais recente, senão o do perfil.
const corretorCliente = new Map();
for (const cu of [...cliUsuarios].sort((a, b) => ((quando(a['data atualizacao']) ?? '') > (quando(b['data atualizacao']) ?? '') ? 1 : -1))) {
  corretorCliente.set(id(cu['id cliente']), id(cu['id usuario']));
}
const ultimoAtendimento = new Map();
for (const a of atendimentos) {
  const c = id(a['id cliente']);
  const d = quando(a['data atendimento']) ?? quando(a['data cadastro']) ?? '';
  if (d > (ultimoAtendimento.get(c) ?? '')) ultimoAtendimento.set(c, d);
}
const seisMeses = new Date(Date.now() - 183 * 864e5).toISOString();

const limpaPrefixo = (v) => texto(v).replace(/^[^:]{0,20}:\s*/, '') || null;
const contatos = clientes
  .filter((c) => id(c['id cliente']))
  .map((c) => {
    const k = id(c['id cliente']);
    const tels = telefones(c.telefones);
    const cel = tels.find((t) => t.celular);
    const principal = cel ?? tels[0];
    const mails = emails(c.emails);
    const p = ultimoPerfil.get(k);
    const ehDono = donos.has(k) || proprietariosCU.has(k);
    const venda = p && sim(p.venda);
    const locacao = p && sim(p['locação']);
    const interesse = venda && locacao ? 'ambos' : locacao ? 'locacao' : venda ? 'compra' : ehDono ? 'venda_imovel' : 'compra';
    const valor = p ? (locacao && !venda ? num(p['valor locação']) : num(p['valor venda']) ?? num(p['valor locação'])) : null;
    const ultimo = ultimoAtendimento.get(k) ?? quando(c['data atualização']) ?? '';
    const enderecoCli = [texto(c['tipo logradouro']), texto(c.logradouro), texto(c['número'])].filter(Boolean).join(' ');
    return {
      kenlo_id: k,
      nome: texto(c.nome) || `Cliente Kenlo ${k}`,
      email: mails[0] ?? null,
      telefone: principal ? formatarTel(principal.numero) : null,
      whatsapp: cel ? `55${cel.numero}` : null,
      cpf_cnpj: ou(c.cpf) ?? ou(c.cnpj),
      data_nascimento: dia(c['data nascimento']),
      profissao: ou(c['profissão']),
      tipo: ehDono ? 'proprietario' : compradores.has(k) ? 'cliente' : 'lead',
      origem: origemDe(c['midia origem']),
      temperatura: !sim(c.ativo) || ultimo < seisMeses ? 'frio' : 'morno',
      interesse,
      tipo_imovel_interesse: p ? ou(p.tipo) : null,
      orcamento_min: null,
      orcamento_max: valor,
      quartos_min: p ? int(p.dormitorios) : null,
      bairros_interesse: p ? limpaPrefixo(p.bairros) : null,
      cidade: (p && limpaPrefixo(p.cidades)) || ou(c.cidade),
      observacoes: linhas(
        texto(c['observações']),
        texto(c.notas),
        !sim(c.ativo) && 'Cliente inativo no Kenlo.',
        tels.length > 1 && `Outros telefones: ${tels.filter((t) => t !== principal).map((t) => `${t.rotulo ? t.rotulo + ' ' : ''}${formatarTel(t.numero)}`).join(', ')}`,
        mails.length > 1 && `Outros e-mails: ${mails.slice(1).join(', ')}`,
        p && sim(p.financiamento) && `Busca com financiamento${num(p['valor entrada']) ? ` (entrada ${reais(num(p['valor entrada']))})` : ''}.`,
        p && num(p['condomínio']) && `Condomínio até ${reais(num(p['condomínio']))}.`,
        enderecoCli && `Endereço: ${enderecoCli}${texto(c.bairro) ? ` - ${texto(c.bairro)}` : ''}${texto(c.cep) ? `, CEP ${texto(c.cep)}` : ''}`,
        texto(c['midia origem']) && origemDe(c['midia origem']) === 'Kenlo' && `Mídia de origem no Kenlo: ${texto(c['midia origem'])}`,
        `Código no Kenlo: ${texto(c['referência']) || k}`
      ),
      kenlo_corretor_id: corretorCliente.get(k) ?? (p ? id(p['id usuario']) : null),
      created_at: quando(c['data cadastro']) ?? new Date().toISOString()
    };
  });

// Contatos que já existem no CRM (vindos do site/WhatsApp) com o mesmo e-mail ganham o kenlo_id
// (o cadastro que já estava no CRM é mantido; o histórico do Kenlo passa a aparecer nele).
let contatosAdotados = new Set();
if (!SIMULAR) {
  const { data: soltos } = await db.from('contatos').select('email').is('kenlo_id', null).not('email', 'is', null).limit(5000);
  const livres = new Set((soltos ?? []).map((r) => r.email.toLowerCase()));
  const pares = contatos.filter((c) => c.email && livres.has(c.email)).map((c) => [c.email, c.kenlo_id]);
  const vistos = new Set();
  contatosAdotados = await adotar('contatos', 'email', pares.filter(([e]) => !vistos.has(e) && vistos.add(e)));
  if (contatosAdotados.size) console.log(`  ${contatosAdotados.size} contato(s) já existentes no CRM ligados ao Kenlo.`);
}
console.log('Gravando contatos…');
await gravar('contatos', contatos); // contatos do CRM ligados ao Kenlo mantêm o cadastro que já tinham
const idContato = await mapa('contatos');

// ---- 3. Imóveis -------------------------------------------------------------
const fotosPor = new Map();
for (const f of fotos) {
  if (f.tipo === 'Banner' || !f['url grande']) continue;
  const k = id(f['id imovel']);
  if (!fotosPor.has(k)) fotosPor.set(k, []);
  fotosPor.get(k).push({ url: String(f['url grande']).replace(/^http:/, 'https:'), ordem: (int(f.ordem) ?? 0) + (sim(f.destaque) ? -1000 : 0) + (sim(f.site) ? 0 : 500) });
}
const captador = new Map();
for (const iu of imoveisUsuarios) if (iu['tipo comissao'] === 'Captador') captador.set(id(iu['id imovel']), id(iu['id usuario']));

// Código repetido no Kenlo (reaproveitado em cadastros cancelados): o ativo/mais recente fica com o código.
const prioridade = (i) => `${i.status === 'Ativo' ? 1 : 0}${quando(i['data atualizacao']) ?? ''}`;
const donoDoCodigo = new Map();
for (const i of imoveis) {
  const c = texto(i.referencia).toUpperCase();
  if (!c) continue;
  const a = donoDoCodigo.get(c);
  if (!a || prioridade(i) > prioridade(a)) donoDoCodigo.set(c, i);
}
const motivosRetirada = new Map();
for (const f of fechamentos) {
  const m = texto(f.motivo);
  if (!m) continue;
  const k = id(f['id imovel']);
  motivosRetirada.set(k, linhas(motivosRetirada.get(k), `Fechamento no Kenlo em ${dia(f['data fechamento']) ?? '?'}: ${m}${texto(f.descricao) ? ` — ${texto(f.descricao)}` : ''}`));
}

const listaImoveis = imoveis
  .filter((i) => id(i['id imovel']))
  .map((i) => {
    const k = id(i['id imovel']);
    const ref0 = texto(i.referencia).toUpperCase();
    const codigo = !ref0 ? `K${k}` : donoDoCodigo.get(ref0) === i ? ref0 : `${ref0}-K${k}`;
    const venda = num(i['valor venda']);
    const locacao = num(i['valor locacao']);
    const finalidade = venda && locacao ? 'venda_locacao' : locacao || (!venda && i.status === 'Locado') ? 'locacao' : 'venda';
    const quartos = int(i.dormitorios);
    const bairro = ou(i['bairro comercial']) ?? ou(i.bairro);
    const lat = Number(i.dl_latitude);
    const lng = Number(i.dl_longitude);
    const vagas = (int(i['garagens cobertas']) ?? 0) + (int(i['garagens descobertas']) ?? 0);
    return {
      kenlo_id: k,
      codigo,
      // Marca como "Importado do Kenlo" os anúncios que estavam ativos e publicados no site.
      origem: i.status === 'Ativo' && sim(i.site) ? 'kenlo' : 'manual',
      titulo: texto(i.titulo) || [texto(i.tipo) || 'Imóvel', bairro && `em ${bairro}`, quartos && `com ${quartos} quarto(s)`].filter(Boolean).join(' '),
      tipo: ou(i.tipo),
      finalidade,
      status: STATUS_IMOVEL[texto(i.status)] ?? 'inativo',
      valor_venda: venda,
      valor_locacao: locacao,
      condominio: num(i['valor condominio']),
      iptu: num(i['valor iptu']),
      area_util: num(i['area util construida']),
      area_total: num(i['area total']),
      quartos,
      suites: int(i.suites),
      banheiros: int(i.banheiros),
      vagas: vagas || null,
      endereco: [texto(i['tipo logradouro']), texto(i.logradouro)].filter(Boolean).join(' ') || null,
      numero: ou(i.numero),
      complemento: ou(i.complemento),
      bairro,
      cidade: ou(i.cidade),
      uf: ou(i.estado)?.slice(0, 2) ?? 'SP',
      cep: ou(i.cep),
      latitude: Number.isFinite(lat) && lat !== 0 ? lat : null,
      longitude: Number.isFinite(lng) && lng !== 0 ? lng : null,
      descricao: texto(i['descricao site']).replace(/([.!?:])(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/g, '$1\n\n') || null,
      caracteristicas: [
        ...Object.entries(CARACTERISTICAS).filter(([c]) => sim(i[c])).map(([, v]) => v),
        ...(sim(i['aceita financiamento']) ? ['Aceita financiamento'] : []),
        ...(sim(i['aceita permuta']) ? ['Aceita permuta'] : []),
        ...(sim(i.fgts) ? ['Aceita FGTS'] : [])
      ],
      fotos: (fotosPor.get(k) ?? []).sort((a, b) => a.ordem - b.ordem).map((f) => f.url),
      destaque: sim(i.destaque) || sim(i['super destaque']),
      proprietario_id: ref(idContato, id(i['id cliente'])),
      observacoes_internas: linhas(
        texto(i['descricao geral']),
        texto(i['motivo venda']) && `Motivo da venda: ${texto(i['motivo venda'])}`,
        texto(i['ponto referencia']) && `Ponto de referência: ${texto(i['ponto referencia'])}`,
        num(i['valor avaliado venda']) && `Avaliado (venda): ${reais(num(i['valor avaliado venda']))}`,
        num(i['valor avaliado locacao']) && `Avaliado (locação): ${reais(num(i['valor avaliado locacao']))}`,
        sim(i.exclusividade) && `Exclusividade${dia(i['data final exclusividade']) ? ` até ${dia(i['data final exclusividade'])}` : ''}.`,
        sim(i.placa) && 'Tem placa no imóvel.',
        texto(i.status) && !STATUS_IMOVEL[texto(i.status)] && `Status no Kenlo: ${texto(i.status)}`,
        sim(i.site) ? 'Publicado no site.' : 'Não publicado no site.',
        motivosRetirada.get(k),
        codigo !== ref0 && ref0 && `Código original no Kenlo: ${ref0} (repetido em outro cadastro).`
      ),
      kenlo_corretor_id: captador.get(k) ?? null,
      created_at: quando(i['data cadastro']) ?? new Date().toISOString()
    };
  });

// Imóveis que já estão no CRM (mesmo código, sem kenlo_id) são completados, não duplicados.
let imoveisAdotados = new Set();
if (!SIMULAR) {
  const { data: soltos } = await db.from('imoveis').select('codigo').is('kenlo_id', null).not('codigo', 'is', null).limit(10000);
  const livres = new Set((soltos ?? []).map((r) => r.codigo));
  imoveisAdotados = await adotar('imoveis', 'codigo', listaImoveis.filter((i) => livres.has(i.codigo)).map((i) => [i.codigo, i.kenlo_id]));
  if (imoveisAdotados.size) console.log(`  ${imoveisAdotados.size} imóvel(is) do feed ligados ao backup.`);
}
console.log('Gravando imóveis…');
// Os imóveis que já vieram do feed (ligados acima) são completados com endereço, proprietário, captador etc.
await gravar('imoveis', listaImoveis, 200, imoveisAdotados);
const idImovel = await mapa('imoveis');

// ---- 4. Negócios, propostas e contratos ------------------------------------
const etapas = new Map();
if (!SIMULAR) {
  const { data } = await db.from('etapas_funil').select('id,nome,ordem').order('ordem');
  for (const e of data ?? []) etapas.set(e.nome.toLowerCase(), e.id);
  const ultima = data?.at(-1)?.id ?? null;
  if (!etapas.has('fechamento')) etapas.set('fechamento', ultima);
}
const etapa = (nome) => (SIMULAR ? `etapa:${nome}` : (etapas.get(nome) ?? null));

const RETIRADA = /desist|terceiros|desatualizado|incorretamente/i;
const fechReais = fechamentos.filter(
  (f) => !RETIRADA.test(texto(f.motivo)) && (sim(f.venda) || sim(f['contrato assinado']) || num(f['valor fechamento']))
);
const chave = (imovel, cliente) => `${imovel}|${cliente}`;
const fechPorPar = new Map();
for (const f of fechReais) {
  for (const c of texto(f['id clientes']).split(/[,;\s]+/).map(id).filter(Boolean)) fechPorPar.set(chave(id(f['id imovel']), c), f);
}
const nomeCliente = new Map(contatos.map((c) => [c.kenlo_id, c.nome]));
const codigoImovel = new Map(listaImoveis.map((i) => [i.kenlo_id, i.codigo]));
const tituloNegocio = (tipo, imovel, cliente) =>
  `${tipo === 'locacao' ? 'Locação' : 'Venda'} ${codigoImovel.get(imovel) ?? ''}${cliente && nomeCliente.get(cliente) ? ` — ${nomeCliente.get(cliente)}` : ''}`.replace(/\s+/g, ' ').trim();

const negocios = [];
const linhasPropostas = [];
const usadosFech = new Map(); // fechamento -> negócio da proposta
const STATUS_PROPOSTA = { 'Aprovada pelo proprietário': 'aceita', Recusada: 'recusada', Cancelada: 'recusada', Vencida: 'recusada' };
for (const p of propostas) {
  const k = id(p['id proposta']);
  if (!k) continue;
  const imovel = id(p['id imovel']);
  const cliente = id(p['id cliente']);
  const tipo = /loca/i.test(p.pretensao) ? 'locacao' : 'venda';
  const fech = fechPorPar.get(chave(imovel, cliente));
  if (fech && !usadosFech.has(fech)) usadosFech.set(fech, `proposta:${k}`);
  const st = texto(p.status);
  const status = fech ? 'ganho' : /aprovada/i.test(st) ? 'aberto' : 'perdido';
  negocios.push({
    kenlo_id: `proposta:${k}`,
    titulo: tituloNegocio(tipo, imovel, cliente),
    contato_id: ref(idContato, cliente),
    imovel_id: ref(idImovel, imovel),
    etapa_id: etapa(status === 'ganho' ? 'fechamento' : status === 'aberto' ? 'negociação' : 'proposta'),
    tipo,
    valor: num(fech?.['valor fechamento']) ?? num(p['valor proposta']),
    status,
    motivo_perda: status === 'perdido' ? `Proposta ${st.toLowerCase()} (Kenlo)` : null,
    previsao_fechamento: status === 'aberto' ? dia(p['data expiracao']) : null,
    fechado_em: fech ? quando(fech['data fechamento']) : status === 'perdido' ? quando(p['data atualizacao']) : null,
    observacoes: linhas(texto(p.condicoes), `Proposta importada do Kenlo (${st || 'sem status'}).`),
    kenlo_corretor_id: id(String(p['id usuarios responsaveis']).split(/[,;\s]+/)[0]) ?? id(p['id usuario cadastro']),
    created_at: quando(p['data cadastro']) ?? new Date().toISOString()
  });
  linhasPropostas.push({
    kenlo_id: k,
    negocio_kenlo: `proposta:${k}`,
    imovel_id: ref(idImovel, imovel),
    contato_id: ref(idContato, cliente),
    valor: num(p['valor proposta']) ?? 0,
    forma_pagamento: ou(p.finalidade),
    condicoes: linhas(texto(p.condicoes), int(p['meses prazo']) && `Prazo: ${int(p['meses prazo'])} meses`),
    validade: dia(p['data expiracao']),
    status: STATUS_PROPOSTA[st] ?? 'enviada',
    kenlo_corretor_id: id(p['id usuario cadastro']),
    created_at: quando(p['data cadastro']) ?? new Date().toISOString()
  });
}
const linhasContratos = [];
for (const f of fechReais) {
  const k = id(f['id fechamento']);
  if (!k) continue;
  const imovel = id(f['id imovel']);
  const cliente = texto(f['id clientes']).split(/[,;\s]+/).map(id).find(Boolean) ?? null;
  const tipo = sim(f.venda) || !texto(f['tipo locacao']) ? 'venda' : 'locacao';
  const negocioKenlo = usadosFech.get(f) ?? `fechamento:${k}`;
  if (!usadosFech.has(f)) {
    negocios.push({
      kenlo_id: `fechamento:${k}`,
      titulo: tituloNegocio(tipo, imovel, cliente),
      contato_id: ref(idContato, cliente),
      imovel_id: ref(idImovel, imovel),
      etapa_id: etapa('fechamento'),
      tipo,
      valor: num(f['valor fechamento']),
      status: 'ganho',
      motivo_perda: null,
      previsao_fechamento: null,
      fechado_em: quando(f['data fechamento']),
      observacoes: 'Fechamento importado do Kenlo.',
      kenlo_corretor_id: id(f['id usuario cadastro']),
      created_at: quando(f['data cadastro']) ?? quando(f['data fechamento']) ?? new Date().toISOString()
    });
  }
  const assinatura = dia(f['data fechamento']);
  const meses = int(f['prazo meses']);
  let fim = null;
  if (tipo === 'locacao' && assinatura && meses) {
    const d = new Date(`${assinatura}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + meses);
    fim = d.toISOString().slice(0, 10);
  }
  const dono = listaImoveis.find((i) => i.kenlo_id === imovel)?.proprietario_id ?? null;
  linhasContratos.push({
    kenlo_id: k,
    negocio_kenlo: negocioKenlo,
    numero: `KENLO-${k}`,
    tipo,
    imovel_id: ref(idImovel, imovel),
    cliente_id: ref(idContato, cliente),
    proprietario_id: dono,
    valor: num(f['valor fechamento']) ?? 0,
    comissao_percentual: num(f['porcentagem comissao']),
    valor_comissao: num(f['valor comissao']),
    data_assinatura: assinatura,
    inicio_vigencia: tipo === 'locacao' ? assinatura : null,
    fim_vigencia: fim,
    status: tipo === 'locacao' ? (fim && fim < new Date().toISOString().slice(0, 10) ? 'encerrado' : 'vigente') : 'assinado',
    observacoes: linhas(
      texto(f.descricao),
      sim(f.financiado) && `Financiado${texto(f.banco) ? ` (${texto(f.banco)})` : ''}${num(f['valor financiado']) ? `: ${reais(num(f['valor financiado']))}` : ''}.`,
      sim(f['usou fgts']) && 'Usou FGTS.',
      sim(f['em parceria']) && 'Negócio em parceria.',
      texto(f['tipo locacao']) && `Locação ${texto(f['tipo locacao']).toLowerCase()}.`,
      !sim(f['contrato assinado']) && 'Contrato não marcado como assinado no Kenlo.'
    ),
    kenlo_corretor_id: id(f['id usuario cadastro']),
    created_at: quando(f['data cadastro']) ?? new Date().toISOString()
  });
}
console.log('Gravando negócios, propostas e contratos…');
await gravar('negocios', negocios);
const idNegocio = await mapa('negocios');
const semAux = (r) => {
  const { negocio_kenlo, ...resto } = r;
  return { ...resto, negocio_id: ref(idNegocio, negocio_kenlo) };
};
await gravar('propostas', linhasPropostas.map(semAux));
await gravar('contratos', linhasContratos.map(semAux));

// ---- 5. Visitas (agenda) -----------------------------------------------------
const agora = new Date().toISOString();
const atividades = visitas
  .filter((v) => id(v['id visita']))
  .map((v) => {
    const inicio = quando(v['data inicio']) ?? quando(v['data cadastro']) ?? agora;
    const fim = quando(v['data fim']);
    const dur = fim ? Math.round((new Date(fim) - new Date(inicio)) / 60000) : 0;
    const imovel = id(v['id imovel']);
    const notas = ['conservacao', 'localizacao', 'valor'].map((n) => (int(v[`nota ${n}`]) ? `${n === 'conservacao' ? 'conservação' : n === 'localizacao' ? 'localização' : 'valor'} ${int(v[`nota ${n}`])}` : null)).filter(Boolean);
    return {
      kenlo_id: `visita:${id(v['id visita'])}`,
      tipo: 'visita',
      titulo: `Visita ${codigoImovel.get(imovel) ?? ''}${nomeCliente.get(id(v['id cliente'])) ? ` — ${nomeCliente.get(id(v['id cliente']))}` : ''}`.replace(/\s+/g, ' ').trim(),
      descricao: linhas(
        texto(v.parecer) && `Parecer: ${texto(v.parecer)}`,
        texto(v.observacoes),
        notas.length && `Notas: ${notas.join(', ')}`,
        sim(v.virtual) && 'Visita virtual.'
      ),
      data_hora: inicio,
      duracao_min: dur > 0 && dur < 600 ? dur : 60,
      concluida: sim(v['imovel visitado']) || sim(v['roteiro concluido']) || !!texto(v.parecer) || inicio < agora,
      contato_id: ref(idContato, id(v['id cliente'])),
      imovel_id: ref(idImovel, imovel),
      kenlo_corretor_id: id(v['id usuario']),
      created_at: quando(v['data cadastro']) ?? inicio
    };
  });
console.log('Gravando visitas…');
await gravar('atividades', atividades);

// ---- 6. Atendimentos (linha do tempo do contato) ---------------------------
const interacoes = atendimentos
  .filter((a) => id(a['id atendimento']) && idContatoOk(id(a['id cliente'])))
  .map((a) => {
    const st = texto(a.status);
    return {
      kenlo_id: `atendimento:${id(a['id atendimento'])}`,
      contato_id: ref(idContato, id(a['id cliente'])),
      tipo: 'kenlo',
      texto: texto(a.comentario) || `Atendimento registrado no Kenlo${st ? ` (${st.toLowerCase()})` : ''}.`,
      kenlo_corretor_id: id(a['id usuario']) ?? id(a['id usuario cadastro']),
      created_at: quando(a['data atendimento']) ?? quando(a['data cadastro']) ?? agora
    };
  });
function idContatoOk(k) {
  return k && (SIMULAR ? nomeCliente.has(k) : idContato.has(k));
}
console.log('Gravando atendimentos (pode levar alguns minutos)…');
await gravar('interacoes', interacoes, 1000);

// ---- 7. Liga os corretores do Kenlo aos usuários do CRM ----------------------
if (!SIMULAR) {
  const { data, error } = await db.rpc('vincular_corretores_kenlo');
  if (error) console.error(`  vincular_corretores_kenlo: ${error.message}`);
  else console.log(`  ${data} corretor(es) do Kenlo ligados a usuários do CRM.`);
  await db.from('importacoes').insert({
    origem: 'kenlo',
    formato: 'backup-xlsx',
    total: Object.values(resumo).reduce((s, r) => s + r.lidos, 0),
    erros: Object.values(resumo).reduce((s, r) => s + (r.erros ?? 0), 0),
    mensagem: Object.entries(resumo).map(([t, r]) => `${t}: ${r.lidos}`).join(', ')
  });
}

// ---------------------------------------------------------------------------
console.log(`\n${SIMULAR ? 'SIMULAÇÃO (nada foi gravado)' : 'Importação concluída'}:`);
for (const [t, r] of Object.entries(resumo)) console.log(`  ${t.padEnd(15)} ${String(r.lidos).padStart(7)}${r.erros ? `  (${r.erros} com erro)` : ''}`);
if (SIMULAR) {
  const contar = (lista, campo) => Object.entries(lista.reduce((m, x) => ((m[x[campo]] = (m[x[campo]] ?? 0) + 1), m), {})).map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`\n  contatos por tipo:       ${contar(contatos, 'tipo')}`);
  console.log(`  contatos por origem:     ${contar(contatos, 'origem')}`);
  console.log(`  contatos por interesse:  ${contar(contatos, 'interesse')}`);
  console.log(`  contatos por temperatura:${contar(contatos, 'temperatura')}`);
  console.log(`  contatos com telefone ${contatos.filter((c) => c.telefone).length}, com WhatsApp ${contatos.filter((c) => c.whatsapp).length}, com e-mail ${contatos.filter((c) => c.email).length}`);
  console.log(`  imóveis por status:      ${contar(listaImoveis, 'status')}`);
  console.log(`  imóveis por origem:      ${contar(listaImoveis, 'origem')}`);
  console.log(`  imóveis com fotos ${listaImoveis.filter((i) => i.fotos.length).length}, com proprietário ${imoveis.filter((i) => nomeCliente.has(id(i['id cliente']))).length}, com captador ${listaImoveis.filter((i) => i.kenlo_corretor_id).length}`);
  console.log(`  negócios por status:     ${contar(negocios, 'status')}`);
  console.log(`  contratos por tipo:      ${contar(linhasContratos, 'tipo')} | status: ${contar(linhasContratos, 'status')}`);
  console.log(`  negócios ligados a contato ${negocios.filter((n) => nomeCliente.has(String(n.contato_id).slice(4))).length}/${negocios.length}, visitas com contato ${atividades.filter((a) => nomeCliente.has(String(a.contato_id).slice(4))).length}/${atividades.length}, atendimentos com contato ${interacoes.length}/${atendimentos.length}`);
  console.log(`  códigos únicos de imóvel: ${new Set(listaImoveis.map((i) => i.codigo)).size}/${listaImoveis.length}`);
}
