# Arquitetura — Rastreador de Preços: Coletor

Visão das partes do sistema e de como se conectam. Cada parte aqui ganha uma linha em [TESTING.md](TESTING.md). Decisões difíceis de reverter viram ADR em [adr/](adr/).

Status: aprovada em 2026-12-01

## 1. Contexto
- O que o sistema faz: coletor agendado em Node/TypeScript rodando 1 vez por dia no GitHub Actions (12:00 UTC / 09:00 BRT, mais `workflow_dispatch`). Lê os produtos cadastrados no Supabase, extrai preço, título e disponibilidade na Kabum (Playwright na página do produto), grava o histórico no Supabase e envia alertas por ntfy na primeira queda abaixo do alvo (ou se cair abaixo do último preço alertado) e quando um extrator falha.
- Quem usa e quem integra: Lucas (recebe alertas no celular via ntfy e acompanha os gráficos no app SwiftUI do repo irmão `rastreador-precos`); integrações externas com Kabum, Supabase e ntfy.
- Restrições: meta da semana 1 com primeiro alerta real e Definição de Pronto com 5 produtos reais monitorados por 3 dias seguidos; custo zero (GitHub Actions gratuito até 2.000 min/mês, Supabase gratuito, ntfy gratuito); respeitar `robots.txt` e termos de uso (Kabum apenas página do produto cadastrado, nunca `/busca/*?`; não contornar bloqueios da Cloudflare); primeira onda restrita à Kabum (Mercado Livre adiado por falta de permissão na conta para criar app de desenvolvedor; Pichau, Terabyte e Amazon BR fora da primeira onda).

## 2. Partes do sistema

Inventário. Marcar `-` quando a parte não existe.

| Parte | Responsabilidade | Tecnologia | Dono / pasta | Depende de | Dado sensível? |
|---|---|---|---|---|---|
| Interface (web / mobile / nativo) | - (app SwiftUI fica no repo irmão `rastreador-precos`) | - | - | - | Não |
| API / backend | - (sem API própria; contrato consumido pelo app é o PostgREST do Supabase, incluindo a view `products_with_last_price`, ver [API.md](API.md)) | Supabase PostgREST | `supabase/` | Persistência | Sim (chaves) |
| Domínio / regras de negócio | Interface comum de extrator (`url -> priceCents, title, available`), regra de disparo de alerta (primeira vez que `priceCents <= targetPriceCents` ou queda abaixo do último preço alertado), roteamento por loja, isolamento de falhas por produto | TypeScript | `src/domain/` | - | Não |
| Persistência (banco, cache, arquivos) | Leitura de produtos ativos e gravação de `price_history`, `collection_errors` e `last_alerted_at` / `last_alerted_price_cents` no Supabase | PostgreSQL (Supabase), `@supabase/supabase-js` | `src/storage/`, `supabase/migrations/` | - | Sim (`SUPABASE_SERVICE_ROLE_KEY`) |
| Autenticação e permissões | Supabase Auth (conta única do Lucas) com RLS por `auth.uid()` (`user_id` em `products`) para o app; coletor usa `service_role` via secret | Supabase Auth, Supabase RLS, GitHub Secrets | `supabase/migrations/`, `src/config/` | Persistência | Sim (tokens e chaves) |
| Integrações externas | Extrator Kabum (Playwright na página do produto) atrás da interface comum de extrator; cliente de alertas ntfy (Mercado Livre adiado fora do MVP) | Playwright (Chromium), `fetch` nativo do Node | `src/extractors/`, `src/notifications/` | Domínio | Sim (tópico/token ntfy) |
| Jobs, filas, agendamentos | Workflow agendado 1 vez por dia no GitHub Actions (`schedule` 12:00 UTC / 09:00 BRT + `workflow_dispatch`) que executa a rodada de coleta | GitHub Actions, Node.js | `.github/workflows/collect.yml`, `src/run.ts` | Domínio, Persistência, Integrações externas | Sim (secrets do Actions) |
| CLI / automações | Ponto de entrada para rodar a coleta localmente ou no CI (`yarn collect`) | Node.js, TypeScript | `src/run.ts` | Domínio, Persistência, Integrações externas | Sim (`.env` local) |
| Dados / ETL / ML | - | - | - | - | Não |
| Infra, deploy e observabilidade | CI de testes/lint em PRs, hooks de segredos, logs JSON no GitHub Actions e avisos de falha via ntfy | GitHub Actions, `lefthook`, `gitleaks` | `.github/workflows/` | - | Não (segredos mascarados) |

## 3. Diagrama

```mermaid
flowchart LR
  GHA["GitHub Actions (cron 12:00 UTC / 09:00 BRT)"] --> RUN["Orquestrador (src/run.ts)"]
  RUN --> DOM["Domínio (regras e interface comum)"]
  RUN --> DB[("Supabase PostgreSQL")]
  DOM --> EXT_K["Extrator Kabum (Playwright)"]
  EXT_K --> KABUM["Kabum (página do produto)"]
  RUN --> NTFY["Cliente ntfy"]
  NTFY --> CEL["Celular (alertas e falhas)"]
  APP["App SwiftUI (repo rastreador-precos)"] --> DB
```

## 4. Fluxos principais
- **Coleta diária de preços (US-01, US-03)**: o workflow agendado (12:00 UTC / 09:00 BRT, ou `workflow_dispatch`) dispara `src/run.ts`, que lê os produtos ativos em `products` no Supabase. Para cada produto, o orquestrador escolhe o extrator da loja via interface comum (`extract(url) -> { priceCents, title, available }`, com apenas o extrator Kabum no MVP), grava o resultado em `price_history` e atualiza `title` e `updated_at` em `products`.
- **Alerta de queda de preço (US-04)**: após extrair um preço válido com `available = true`, o domínio verifica se `priceCents <= product.targetPriceCents`. Dispara notificação pelo ntfy apenas na primeira vez que cruzar o alvo (gravando `last_alerted_at` e `last_alerted_price_cents` em `products`) ou novamente se o preço cair abaixo do último preço alertado.
- **Isolamento e aviso de falhas (US-03, US-04)**: se uma loja estiver fora do ar, retornar erro HTTP ou o seletor quebrar, o orquestrador captura a exceção, grava o erro em `collection_errors`, segue para o próximo produto e envia um aviso consolidado via ntfy ao final da rodada.

## 5. Dados
- Entidades principais e relações: `products`, `price_history`, `collection_errors` e a view `products_with_last_price` no Supabase; schema, restrições, RLS e diagrama em [DATA.md](DATA.md).
- Retenção, backup e migração: migrações SQL reversíveis em `supabase/migrations/` testadas com Supabase CLI local (Docker); sem backup no MVP (ver [DATA.md](DATA.md)).

## 6. Segurança e privacidade
- Autenticação / autorização: coletor autentica no Supabase com `SUPABASE_SERVICE_ROLE_KEY` (apenas em GitHub Secrets / `.env` local). O app SwiftUI autentica com Supabase Auth (conta única do Lucas) e chave `anon`, com RLS por `auth.uid()` usando `products.user_id` (ver [API.md](API.md)).
- Segredos: variáveis de ambiente, nunca no repositório. Lista em `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NTFY_URL`, `NTFY_TOPIC`).
- Dados pessoais e LGPD: sem dados pessoais de terceiros; apenas URLs públicas de produtos e preços-alvo do dono. Segredos nunca são impressos em logs nem commitados (`gitleaks` no hook e no CI).

## 7. Ambientes e deploy
- Ambientes: local (Node.js + Supabase CLI local via Docker + `.env` para desenvolvimento e testes offline), PR (CI no GitHub Actions rodando testes com fixtures sem acessar lojas), produção (workflow agendado no GitHub Actions gravando no Supabase de produção).
- Portas locais: painel `3000`, site `3001` (regra global; N/A neste repo sem servidor web local).
- Deploy: merge na `main` atualiza automaticamente o código executado pelo workflow agendado no GitHub Actions; rollback: `git revert` na `main` (e script `down` caso haja migração).

## 8. Qualidade e operação
- Estratégia de testes: [TESTING.md](TESTING.md).
- Observabilidade (logs, métricas, alertas): logs estruturados (JSON) por produto na saída do GitHub Actions (sem segredos); falhas persistidas em `collection_errors`; aviso de erro via ntfy no fim de qualquer rodada com falha.
- Requisitos não funcionais com meta: rodada completa em menos de 5 min no runner gratuito do GitHub Actions (para 5-20 produtos); isolamento de falha (erro em 1 produto não interrompe a rodada); respeito a `robots.txt` e termos de uso; 5 produtos reais monitorados por 3 dias seguidos.

## 9. Riscos e dívida conhecida
- Mudança de HTML na Kabum quebrar o seletor de preço -> impacto: coleta da Kabum falha -> mitigação: testes com fixtures HTML salvas, registro em `collection_errors` e aviso imediato por ntfy.
- Bloqueio futuro dos IPs do GitHub Actions pela Kabum -> impacto: coleta diária falha -> mitigação: planos B (VM da Oracle) e C (Nitro via Tailscale) registrados em [decisoes.md](decisoes.md); Firecrawl fica apenas como reserva fora do MVP.
- Pausa automática do projeto gratuito do Supabase por inatividade (7 dias) -> impacto: banco indisponível -> mitigação: o workflow diário mantém atividade constante no banco.
- Mercado Livre adiado por falta de permissão na conta para criar app de desenvolvedor -> impacto: primeira onda cobre só Kabum -> mitigação: interface comum de extrator mantida para plugging futuro assim que o suporte liberar.

## 10. Decisões (ADR)

| ADR | Decisão | Status |
|---|---|---|
| [0001](adr/0001-exemplo.md) | Coletor em Node/TypeScript + Playwright no GitHub Actions (planos B/C: VM Oracle e Nitro); ver [decisoes.md](decisoes.md) | proposta |
| — | Primeira onda restrita à Kabum (página do produto); Mercado Livre adiado (sem permissão de app de desenvolvedor); Pichau, Terabyte e Amazon BR fora da primeira onda; ver [decisoes.md](decisoes.md) | proposta |
| — | Persistência no Supabase gratuito compartilhado com `rastreador-precos` (Auth conta única + RLS por `auth.uid()`) e alertas via ntfy; ver [decisoes.md](decisoes.md) | proposta |
