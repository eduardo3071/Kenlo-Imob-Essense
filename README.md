# CRM Essense Imóveis

CRM de gestão de vendas e locação da **Essense Negócios Imobiliários**, com a identidade visual da marca (logo, fonte PGF Now e cores oficiais), integrado ao **Kenlo Imob** pelo feed XML de imóveis.

Feito em Next.js 16 + Supabase, pronto para publicar no Vercel.

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| **Painel** | Leads do mês, negócios em andamento, vendas do mês, imóveis disponíveis, meta do corretor, funil resumido, agenda do dia e leads recentes |
| **Leads e clientes** | Cadastro de leads, clientes e proprietários; filtros (tipo, temperatura, origem, corretor); ficha com histórico, WhatsApp/ligação/e-mail em um clique, perfil de interesse e **imóveis compatíveis** |
| **Funil de vendas** | Quadro kanban com **arrastar e soltar**, valor por etapa, previsão ponderada, dias parados; negócio com etapas, propostas, atividades, histórico, ganho/perdido com motivo |
| **Imóveis** | Carteira em grade ou lista, filtros, galeria de fotos, upload de fotos, compartilhar por WhatsApp, mapa, status, proprietário e captador |
| **Agenda** | Semana da equipe ou do corretor, visitas/ligações/reuniões/tarefas, atividades atrasadas |
| **Propostas** | Propostas e contrapropostas, desconto sobre o pedido, aceite atualiza o valor do negócio |
| **Contratos** | Compra e venda, locação e administração; numeração automática; comissões (a receber/recebidas); locações vencendo; **documento pronto para imprimir/PDF** com a marca |
| **Relatórios** | Ranking de corretores, leads por origem, funil de conversão, vendas por mês, motivos de perda |
| **Equipe** (admin) | Criar usuários, cargos (admin, gerente, corretor), CRECI, metas, ativar/desativar |
| **Configurações** (admin) | Integração Kenlo (URL do feed, sincronizar agora, importar arquivo XML, histórico), etapas do funil personalizáveis, API de captação de leads |
| **Busca global** | Leads, negócios e imóveis por nome, telefone, código, bairro… |
| **API de leads** | `POST /api/leads` recebe leads do site, pedidos do WhatsApp e o status do Portal da Equipe (ver [Sincronização](#sincronização-com-o-site-o-whatsapp-e-o-portal)) |

## Como colocar no ar

### 1. Banco de dados (Supabase)

1. No painel do Supabase, abra **SQL Editor → New query**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
2. Em **Authentication → Users → Add user**, crie o seu usuário (e-mail e senha). **O primeiro usuário vira administrador.**
3. Em **Project Settings → API Keys**, copie a *Project URL*, a **Publishable key** (`sb_publishable_…`) e a **Secret key** (`sb_secret_…`).

### 2. Rodar no computador (opcional)

Copie `.env.example` para `.env.local`, preencha as chaves e rode:

```powershell
npm install
npm run dev
```

Abra http://localhost:3000.

### 3. Publicar no Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório `eduardo3071/Kenlo-Imob-Essense`.
2. Em **Environment Variables**, cadastre as variáveis do `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` ← Publishable key
   - `SUPABASE_SECRET_KEY` ← Secret key (fica só no servidor)
   - Os nomes antigos `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` também funcionam, caso já tenham sido cadastrados assim.
   - `KENLO_FEED_URL` (opcional, pode ser salva na tela Configurações)
   - `CRON_SECRET` e `LEADS_API_TOKEN` (textos aleatórios longos)
3. Clique em **Deploy**.
4. No Supabase, em **Authentication → URL Configuration**, coloque o endereço do Vercel em *Site URL*, para que os links de recuperação de senha funcionem.

### 4. Conectar o Kenlo

No Kenlo Imob, pegue a URL do XML de integração com portais (formato VRSync / Viva Real–ZAP ou XML de carga). No CRM, abra **Configurações → Integração Kenlo**, salve a URL e clique em **Sincronizar agora**. Depois disso o Vercel sincroniza todo dia às 6h (horário de Brasília), conforme o `vercel.json`.

- Imóveis novos entram como *Disponível*.
- Nos imóveis existentes, preço, descrição e fotos são atualizados, mas o status do CRM (reservado, vendido…) é mantido.
- Imóveis que saíram do feed viram *Inativo*.

### 5. Importar o backup completo do Kenlo (clientes, imóveis e histórico)

O backup que o Kenlo entrega (pasta `Backup-Essense` com as planilhas `.xlsx`) pode ser importado de uma vez para o CRM:

| Do Kenlo | Vai para |
| --- | --- |
| Clientes + Perfis de busca | **Contatos** (proprietário, cliente ou lead; telefone, WhatsApp, e-mail, origem, interesse, faixa de valor, bairros) |
| Imóveis + Fotos + Captador | **Imóveis** de todos os status (ativos, vendidos, locados e retirados como *Inativo*), com endereço, proprietário e **anotações internas** |
| Propostas e Fechamentos | **Negócios** (ganhos/perdidos), **Propostas** e **Contratos** com comissão |
| Visitas | **Agenda** (visitas com parecer do cliente) |
| Atendimentos | **Linha do tempo** de cada contato |
| Usuários | Corretor responsável de cada registro |

Como fazer (no seu computador, com o `.env.local` preenchido):

1. Rode o [`supabase/schema.sql`](supabase/schema.sql) atualizado no **SQL Editor** do Supabase (pode rodar de novo, não apaga nada).
2. Confira sem gravar nada:

```powershell
npm run importar:kenlo -- "C:\caminho\Backup-Essense" --simular
```

3. Importe de verdade:

```powershell
npm run importar:kenlo -- "C:\caminho\Backup-Essense"
```

- Pode rodar de novo quando quiser: nada é duplicado (cada registro guarda o id do Kenlo). Registros já importados não são alterados, a não ser com `--atualizar`.
- Imóveis que o feed XML já tinha trazido (mesmo código) são completados, não duplicados. Só os anúncios ativos e publicados no site ficam marcados como *Kenlo* e seguem sincronizados pelo feed.
- Cada corretor do Kenlo é ligado ao usuário do CRM com o **mesmo e-mail ou o mesmo nome**. Quem ainda não tem acesso ao CRM é ligado sozinho no momento em que o usuário dele for criado.
- **LGPD:** o backup tem CPF, telefones e endereços de clientes. Não coloque a pasta dentro do projeto, não envie para o GitHub (o `.gitignore` já bloqueia `.xlsx`/`.zip`) e apague as cópias depois de importar.

## Sincronização com o site, o WhatsApp e o Portal

Tudo entra pelo `POST /api/leads` (token `LEADS_API_TOKEN` no cabeçalho `Authorization: Bearer …`). A lógica está em [`src/lib/integracoes.ts`](src/lib/integracoes.ts).

| De onde | Como chega | O que vira no CRM |
| --- | --- | --- |
| **Site** (formulários) | Na hora, pelo próprio site (`CRM_LEADS_URL` + `LEADS_API_TOKEN` na Vercel do site) | Contato (lead quente), histórico e negócio no funil; se citou um imóvel, liga o imóvel e o corretor dele |
| **WhatsApp: pedidos** do assistente | n8n, dentro do *Assistente de Locação Essense (WhatsApp)*, 1 vez por dia às 20h | Contato, histórico (tipo WhatsApp) e **tarefa na agenda**; *Quer alugar*, *Vendas* e *Financiamento* abrem também um **negócio** no funil. Boleto, manutenção e rescisão marcam o contato como cliente |
| **WhatsApp: conversas** | mesmo workflow | Contato novo (sem negócio nem tarefa), para ninguém ficar de fora |
| **Portal da Equipe** (status/responsável dos pedidos) | mesmo workflow | Anotação no histórico; ao marcar *Concluído* a tarefa do CRM é concluída |

- **Sem duplicar:** cada item vem com `fonte` + `id_externo` (tabela `integracoes_recebidas`). O contato é reaproveitado se o telefone bater — ignorando máscara, `+55` e o 9º dígito (função `chave_telefone`) — ou o e-mail.
- Aceita um item ou um lote `{ "itens": [...] }` (até 200). Campos: `nome`, `telefone`, `email`, `cpf`, `mensagem`, `codigo_imovel`, `interesse`, `origem`, `fonte`, `id_externo`, `assunto`, `status`, `responsavel`, `observacao`, `criar_negocio`, `criar_tarefa`.
- O SQL dessa parte está no fim de [`supabase/schema.sql`](supabase/schema.sql) (já aplicado no banco do CRM em 17/12/2026).

## Estrutura

```
src/app/(crm)/      telas do CRM (painel, contatos, funil, imoveis, agenda, propostas, contratos, relatorios, equipe, configuracoes)
src/app/api/        API de leads e cron de sincronização do Kenlo
src/lib/kenlo.ts    leitor do feed XML do Kenlo (VRSync e Carga)
supabase/schema.sql tabelas, regras de segurança (RLS) e bucket de fotos
scripts/importar-backup-kenlo.mjs  importação do backup completo do Kenlo (planilhas .xlsx)
public/brand/       logos Essense      src/fonts/  fonte PGF Now
```
