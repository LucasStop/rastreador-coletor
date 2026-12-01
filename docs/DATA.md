# Dados — Rastreador de Preços: Coletor

Modelo de dados, migrações e ciclo de vida da informação. Ligado a [ARCHITECTURE.md](ARCHITECTURE.md) (parte Persistência) e a [TESTING.md](TESTING.md) (testes de integração e migração).

Status: aprovada em 2026-12-01

## 1. Armazenamento
- Banco: PostgreSQL (Supabase gratuito) · Cache/fila: N/A · Arquivos: N/A (fixtures HTML de teste versionadas no repositório)
- Ambientes: local com Supabase CLI local (Docker), teste com banco local isolado ou cliente Supabase simulado (nunca produção), produção no projeto Supabase gratuito compartilhado com o repo irmão `rastreador-precos`.

## 2. Entidades

| Entidade | Responsabilidade | Chave | Relações | Dado pessoal? |
|---|---|---|---|---|
| `products` | Produtos monitorados (`user_id`, URL da página do produto, loja `kabum` na primeira onda, preço-alvo em centavos, título, `active`, `last_alerted_at` e `last_alerted_price_cents`) | `id` (UUID) | 1:N com `price_history` e `collection_errors`; N:1 com `auth.users` (`user_id`) | Não |
| `price_history` | Histórico diário de preços extraídos (`price_cents`, `currency`, `available`, `collected_at`) | `id` (UUID) | N:1 com `products` (`product_id`) | Não |
| `collection_errors` | Registro de falhas por produto/extrator (`store`, `error_type`, `error_message`, `occurred_at`) sem derrubar a rodada | `id` (UUID) | N:1 com `products` (`product_id`) | Não |
| `products_with_last_price` (view) | View de leitura para o app SwiftUI que devolve cada produto com o último registro de `price_history` (`last_price_cents`, `last_price_currency`, `last_price_available`, `last_collected_at`) | `id` (de `products`) | Consulta sobre `products` + `price_history` | Não |

Diagrama (opcional):

```mermaid
erDiagram
  PRODUCTS ||--o{ PRICE_HISTORY : registra
  PRODUCTS ||--o{ COLLECTION_ERRORS : falha_em
  PRODUCTS {
    uuid id PK
    uuid user_id FK
    text url UK
    text store
    int target_price_cents
    text title
    boolean active
    timestamptz last_alerted_at
    int last_alerted_price_cents
    timestamptz created_at
    timestamptz updated_at
  }
  PRICE_HISTORY {
    uuid id PK
    uuid product_id FK
    int price_cents
    text currency
    boolean available
    timestamptz collected_at
  }
  COLLECTION_ERRORS {
    uuid id PK
    uuid product_id FK
    text store
    text error_type
    text error_message
    timestamptz occurred_at
  }
```

## 3. Regras de integridade
- Restrições no banco (chaves, únicas, not null, checks) antes de validação só na aplicação:
  - `products.user_id` `NOT NULL REFERENCES auth.users(id)`.
  - `products.url` `UNIQUE NOT NULL`.
  - `products.store` `CHECK (store IN ('kabum'))` na primeira onda (ampliado por migração quando Mercado Livre e outras lojas entrarem).
  - `products.target_price_cents` `NOT NULL CHECK (target_price_cents > 0)`.
  - `products.last_alerted_at` (`timestamptz`, nullable) e `products.last_alerted_price_cents` (`int`, nullable, `CHECK (last_alerted_price_cents >= 0)`): controlam a regra de re-notificação (alerta só na primeira vez que cruzar o alvo; alerta de novo apenas se o preço cair abaixo do último preço alertado).
  - `price_history.price_cents` `NOT NULL CHECK (price_cents >= 0)` e `currency` padrão `'BRL'`.
  - Índice em `price_history (product_id, collected_at DESC)` para leitura rápida do gráfico e da view `products_with_last_price` no app SwiftUI.
- Exclusão: `ON DELETE CASCADE` em `price_history` e `collection_errors` quando um produto é excluído; para pausar sem perder histórico, usar `products.active = false`.
- Concorrência: baixa (1 rodada diária do coletor e 1 usuário no app SwiftUI). `price_history` e `collection_errors` são append-only; atualizações em `products` gravam `updated_at`.
- Política de acesso (RLS): Row Level Security habilitado em todas as tabelas (e `security_invoker = true` na view `products_with_last_price`). O coletor acessa com `service_role` (apenas no GitHub Actions, via secret). O app SwiftUI (`rastreador-precos`) acessa com Supabase Auth (uma única conta, do Lucas) e chave `anon`, com políticas RLS filtrando por `products.user_id = auth.uid()` (e via `product_id` em `price_history` e `collection_errors`).

## 4. Migrações
- Ferramenta: Supabase CLI local com Docker (`supabase/migrations/*.sql`). Toda migração é reversível (`down`) e testada subindo e descendo localmente (ver [TESTING.md](TESTING.md)).
- Mudança destrutiva em duas etapas: acrescentar e migrar dados, só depois remover (essencial para não quebrar o app SwiftUI que lê o mesmo banco).
- Migração em produção: aplicada antes de ativar o código do coletor ou do app que depende do novo schema; rollback via script `down` correspondente seguido de `supabase migration repair --status reverted <versao>` para alinhar `supabase_migrations.schema_migrations`.

## 5. Dados pessoais e LGPD
- Dados pessoais coletados e base legal: nenhum dado pessoal de terceiros; apenas URLs públicas de produtos, preços-alvo e a conta única de autenticação do dono.
- Retenção e exclusão: histórico mantido enquanto o produto existir (dentro do limite gratuito de 500 MB do Supabase); excluir o produto remove seu histórico em cascata. Mascaramento em logs e em ambientes de teste: nunca logar chaves do Supabase ou tópico/token do ntfy; nunca usar credenciais reais em testes.

## 6. Backup e recuperação
- Sem backup no MVP (plano gratuito do Supabase; em caso de perda, recriação manual pelas migrações e recadastro dos produtos).

## 7. Dados de teste
- Fixtures/factories/seed: fixtures estáticas de HTML salvo da Kabum em `tests/fixtures/`, mais factories de `Product`, `PriceRecord` e `CollectionError` para testes. Sem dado pessoal real.
