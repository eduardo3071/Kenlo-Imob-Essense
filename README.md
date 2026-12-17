# CRM Essense Imóveis

CRM de gestão de vendas e locação da **Essense Negócios Imobiliários**, com a identidade visual da marca (logo, fonte PGF Now e cores oficiais), integrado ao **Kenlo Imob** pelo feed XML de imóveis.

Feito em duas partes, no mesmo repositório, publicadas no Vercel:

| Parte | Pasta | O que faz |
| --- | --- | --- |
| **API (backend)** | [`backend/`](backend) | **NestJS 11**. Todas as regras de negócio e todo o acesso ao banco (Supabase): contatos, funil, imóveis, agenda, propostas, contratos, equipe, relatórios, Kenlo e entrada de leads |
| **Telas (frontend)** | raiz (`src/`) | **Next.js 16**. Login (Supabase Auth) e as telas; cada página e cada formulário chama a API com o token do usuário logado |

O banco continua protegido pelo RLS: a API age **como o usuário logado** (token do Supabase Auth). A Secret key só é usada na API para a entrada de leads, o cron do Kenlo e a criação de usuários.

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
| **API de leads** | `POST /api/leads` (no endereço do CRM, repassado para a API) ou `POST /leads` (direto na API) recebe leads do site, pedidos do WhatsApp e o status do Portal da Equipe (ver [Sincronização](#sincronização-com-o-site-o-whatsapp-e-o-portal)) |

## Como colocar no ar

### 1. Banco de dados (Supabase)

1. No painel do Supabase, abra **SQL Editor → New query**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
2. Em **Authentication → Users → Add user**, crie o seu usuário (e-mail e senha). **O primeiro usuário vira administrador.**
3. Em **Project Settings → API Keys**, copie a *Project URL*, a **Publishable key** (`sb_publishable_…`) e a **Secret key** (`sb_secret_…`).

### 2. Rodar no computador (opcional)

São dois terminais. **API** (porta 4000):

```powershell
cd backend
copy .env.example .env   # preencha as chaves
npm install
npm run dev
```

**Telas** (porta 3000): copie `.env.example` para `.env.local`, preencha e rode na raiz:

```powershell
npm install
npm run dev
```

Abra http://localhost:3000.

### 3. Publicar no Vercel (dois projetos, mesmo repositório)

**a) API — projeto novo.** Em [vercel.com/new](https://vercel.com/new), importe de novo `eduardo3071/Kenlo-Imob-Essense` e, antes do Deploy:

- **Root Directory:** `backend` (Framework Preset: *Other*; o resto vem do [`backend/vercel.json`](backend/vercel.json)).
- **Environment Variables** (ver [`backend/.env.example`](backend/.env.example)):
  - `SUPABASE_URL` ← Project URL
  - `SUPABASE_PUBLISHABLE_KEY` ← Publishable key
  - `SUPABASE_SECRET_KEY` ← Secret key
  - `LEADS_API_TOKEN` ← o **mesmo** token já usado pelo site e pelo n8n
  - `CRON_SECRET` (texto aleatório longo) e `KENLO_FEED_URL` (opcional)
- Deploy. Ao abrir `https://SEU-PROJETO-API.vercel.app/leads` deve aparecer `"ok": true`; a raiz mostra a documentação (Swagger). A da Essense é https://essense-crm-api.vercel.app.

**b) Telas — projeto atual** (`essense-crm`). Em **Settings → Environment Variables**:

- Adicione `API_URL` = endereço da API do passo (a), sem barra no fim.
- Mantenha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (login).
- `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `LEADS_API_TOKEN` e `KENLO_FEED_URL` passam a ser usados só pela API; podem ser removidos daqui depois que a API estiver no ar.
- Redeploy.

No Supabase, em **Authentication → URL Configuration**, coloque o endereço das telas em *Site URL*, para que os links de recuperação de senha funcionem.

### 4. Conectar o Kenlo

No Kenlo Imob, pegue a URL do XML de integração com portais (formato VRSync / Viva Real–ZAP ou XML de carga). No CRM, abra **Configurações → Integração Kenlo**, salve a URL e clique em **Sincronizar agora**. Depois disso a API sincroniza todo dia às 6h (horário de Brasília), pelo Vercel Cron do [`backend/vercel.json`](backend/vercel.json).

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

Tudo entra pelo `POST /api/leads` (token `LEADS_API_TOKEN` no cabeçalho `Authorization: Bearer …`). O endereço do CRM continua o mesmo: as telas repassam para a API (`POST /leads`). A lógica está em [`backend/src/comum/integracoes.ts`](backend/src/comum/integracoes.ts).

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
backend/src/              API NestJS (um controller por módulo)
  comum/                  autenticação (token do Supabase), acesso ao Supabase, Kenlo (XML/CSV), integrações
  contatos/ negocios/ imoveis/ agenda/ propostas/ contratos/ equipe/ configuracoes/ painel/ leads/ geral/
backend/api/index.js      função da Vercel que serve a API
src/app/(crm)/            telas do CRM; actions.ts de cada tela chamam a API
src/lib/api.ts            cliente da API (envia o token do usuário logado)
supabase/schema.sql       tabelas, regras de segurança (RLS) e bucket de fotos
scripts/importar-backup-kenlo.mjs  importação do backup completo do Kenlo (planilhas .xlsx)
public/brand/             logos Essense      src/fonts/  fonte PGF Now
```

### Rotas da API

Documentação interativa (Swagger UI): https://essense-crm-api.vercel.app/ · especificação OpenAPI em `/openapi.json`. Para testar, use `POST /auth/login` com seu e-mail e senha do CRM, copie o `access_token` e clique em **Authorize**.

Todas pedem `Authorization: Bearer <token do Supabase Auth>`, menos `/leads` (token de leads) e `/kenlo/sync` (`CRON_SECRET`).

| Rota | |
| --- | --- |
| `POST /auth/login` | e-mail e senha → token (para o Swagger) |
| `GET/PATCH /me`, `GET /equipe`, `GET /opcoes`, `GET /busca?q=` | sessão, perfil, listas e busca global |
| `GET /painel`, `GET /relatorios?periodo=` | indicadores |
| `/contatos`, `/interacoes`, `/negocios`, `/imoveis` (+ `POST /imoveis/fotos`), `/atividades`, `/propostas`, `/contratos` | cadastro (GET lista, GET `:id`, POST, PATCH `:id`, DELETE `:id` e ações como `/negocios/:id/mover`) |
| `/equipe` (POST, PATCH `:id`, POST `:id/aprovar`), `/configuracoes`, `POST /kenlo/sincronizar` | só administradores e gerentes |
| `GET/POST /leads`, `GET /kenlo/sync` | integrações |
