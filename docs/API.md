# API — Rastreador de Preços: Coletor

Contrato e convenções da API. Este repositório não expõe API HTTP própria: o contrato consumido pelo app SwiftUI (`rastreador-precos`) é a API REST auto-gerada do Supabase (PostgREST) sobre as tabelas definidas em [DATA.md](DATA.md). A fonte do contrato é o schema SQL em `supabase/migrations/` (e o OpenAPI gerado pelo próprio Supabase em `/rest/v1/`); este arquivo documenta as decisões que o schema não diz. Mudança de contrato atualiza a migração, este arquivo e os testes de contrato no mesmo PR (ver [TESTING.md](TESTING.md)).

Status: aprovada em 2026-12-01

## 1. Visão
- Consumidores: app SwiftUI nativo para iPhone e Mac (repo irmão `rastreador-precos`) e o próprio coletor (Node/TypeScript no GitHub Actions).
- Base URL e ambientes: produção `https://<project-ref>.supabase.co/rest/v1`; local/dev `http://127.0.0.1:55321/rest/v1` (Supabase CLI local via Docker; bloco `5532x` para não colidir com outros projetos locais).
- Estilo: REST (PostgREST do Supabase) · Formato: JSON, UTF-8

## 2. Convenções
- Recursos no plural e em minúsculas correspondentes às tabelas e views: `/products`, `/products_with_last_price`, `/price_history`, `/collection_errors`. Verbos HTTP com a semântica padrão do PostgREST (`GET` sem efeito colateral, `POST` para criação, `PATCH` para atualização parcial, `DELETE` idempotente).
- Datas em ISO 8601 UTC (`timestamptz`); dinheiro como inteiro em centavos (`price_cents`, `target_price_cents`) mais código da moeda (`currency`, padrão `BRL`); ids em UUID.
- Campos em `snake_case`, iguais no PostgreSQL e nas respostas JSON do PostgREST.
- Paginação: offset via `limit` e `offset` (ou cabeçalho `Range` do PostgREST), com limite máximo; filtros e ordenação por query string (`select`, `order`, `eq`).
- Idempotência: unicidade garantida por `UNIQUE (url)` em `products`; `price_history` e `collection_errors` são append-only (1 registro por coleta).

## 3. Erros
O PostgREST do Supabase devolve JSON padronizado (`code`, `message`, `details`, `hint`) com os códigos HTTP abaixo. O coletor e o app tratam esses códigos sem expor segredos, SQL interno ou stack trace ao usuário.

| Status | Quando |
|---|---|
| 400 | Requisição malformada (filtro ou sintaxe PostgREST inválida) |
| 401 | Sem credencial (`apikey`/JWT) ou credencial inválida |
| 403 | Autenticado sem permissão (bloqueado por política RLS) |
| 404 | Recurso inexistente (ou ocultado por RLS) |
| 409 | Conflito de estado (ex.: URL de produto duplicada) |
| 422 | Validação de regra de negócio (ex.: `store` inválida ou `target_price_cents <= 0`) |
| 429 | Limite de taxa |
| 5xx | Falha do provedor Supabase, registrada em log com contexto da rodada |

## 4. Autenticação e autorização
- Mecanismo: cabeçalho `apikey` + `Authorization: Bearer <token>` do Supabase.
  - Coletor (GitHub Actions): usa `SUPABASE_SERVICE_ROLE_KEY` via secret do GitHub Actions (bypassa RLS; nunca vai para o app nem para o repo).
  - App SwiftUI (`rastreador-precos`): usa chave `anon` + JWT do Supabase Auth (uma única conta, do Lucas), com RLS por `auth.uid()` na coluna `user_id` de `products`.
- Papéis e escopos:
  - `service_role` (coletor): lê `products` ativos, atualiza `title`, `last_alerted_at`, `last_alerted_price_cents` e `updated_at` em `products`, insere em `price_history` e `collection_errors`.
  - `authenticated` (app SwiftUI): CRUD em `products` (escopo `user_id = auth.uid()`), leitura em `products_with_last_price`, `price_history` e `collection_errors`.

## 5. Versionamento e compatibilidade
- Estratégia: evolução aditiva do schema SQL (sem prefixo de versão próprio, pois a interface é PostgREST). Mudança que quebra o app SwiftUI exige duas etapas (ver [DATA.md](DATA.md)) ou atualização coordenada com o repo `rastreador-precos`.
- Compatível: coluna opcional nova, tabela nova, view ou RPC nova. Quebra: remover/renomear coluna ou tabela, mudar tipo, apertar validação.
- Depreciação: manter coluna antiga durante a transição até o app SwiftUI deixar de consumi-la.

## 6. Limites e desempenho
- Rate limit: limites do plano gratuito do Supabase (uso pessoal, ~5 a dezenas de produtos e 1 rodada diária). Tamanho máximo de corpo: padrão PostgREST.

## 7. Endpoints

| Método e rota | Papel | Descrição | Teste |
|---|---|---|---|
| `GET /products_with_last_price?active=eq.true&order=created_at.desc` | `authenticated` | Lista produtos ativos junto com o último preço coletado (view para o app) | `tests/integration/supabase-repository.test.ts` |
| `GET /products?active=eq.true&order=created_at.desc` | `authenticated`, `service_role` | Lista produtos monitorados ativos | `tests/integration/supabase-repository.test.ts` |
| `POST /products` | `authenticated` | Cadastra produto (`user_id`, `url`, `store`, `target_price_cents`) | `tests/integration/supabase-repository.test.ts` |
| `PATCH /products?id=eq.{id}` | `authenticated`, `service_role` | Atualiza `target_price_cents`, `active`, `title`, `last_alerted_at` ou `last_alerted_price_cents` | `tests/integration/supabase-repository.test.ts` |
| `DELETE /products?id=eq.{id}` | `authenticated` | Remove produto e histórico em cascata | `tests/integration/supabase-repository.test.ts` |
| `GET /price_history?product_id=eq.{id}&order=collected_at.desc&limit=365` | `authenticated` | Lê histórico recente de preços para o gráfico no app (ordenado crescente no cliente) | `tests/integration/supabase-repository.test.ts` |
| `POST /price_history` | `service_role` | Grava coleta diária (`price_cents`, `currency`, `available`) | `tests/integration/supabase-repository.test.ts` |
| `POST /collection_errors` | `service_role` | Registra falha de extração sem interromper a rodada | `tests/integration/supabase-repository.test.ts` |
| `GET /collection_errors?product_id=eq.{id}&order=occurred_at.desc&limit=10` | `authenticated` | Consulta últimas falhas de coleta de um produto | `tests/integration/supabase-repository.test.ts` |

## 8. Histórico de mudanças do contrato
- 2026-12-01: rascunho inicial do contrato PostgREST (Supabase) para a primeira onda (Kabum), com Supabase Auth + RLS por `auth.uid()` e view `products_with_last_price`.
