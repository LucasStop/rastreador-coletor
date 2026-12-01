# Dados — Rastreador de Preços: Coletor

Modelo de dados, migrações e ciclo de vida da informação. Ligado a [ARCHITECTURE.md](ARCHITECTURE.md) (parte Persistência) e a [TESTING.md](TESTING.md) (testes de integração e migração).

Status: rascunho | aprovada em AAAA-MM-DD

## 1. Armazenamento
- Banco: PostgreSQL (Supabase gratuito) · Cache/fila: N/A · Arquivos: N/A (fixtures HTML/JSON de teste versionadas no repositório)
- Ambientes: local `<PREENCHER: instância local via Supabase CLI (Docker) ou projeto Supabase de dev>`, teste banco isolado por execução ou cliente Supabase simulado (nunca produção), produção projeto Supabase gratuito compartilhado com o repo irmão `rastreador-precos`.

## 2. Entidades

| Entidade | Responsabilidade | Chave | Relações | Dado pessoal? |
|---|---|---|---|---|
| `products` | Produtos monitorados (URL da página do produto, loja `kabum` ou `mercadolivre`, preço-alvo em centavos, título e estado `active`) | `id` (UUID) | 1:N com `price_history` e `collection_errors` | Não |
| `price_history` | Histórico diário de preços extraídos (`price_cents`, `currency`, `available`, `collected_at`) | `id` (UUID) | N:1 com `products` (`product_id`) | Não |
| `collection_errors` | Registro de falhas por produto/extrator (`store`, `error_type`, `error_message`, `occurred_at`) sem derrubar a rodada | `id` (UUID) | N:1 com `products` (`product_id`) | Não |

Diagrama (opcional):

```mermaid
erDiagram
  PRODUCTS ||--o{ PRICE_HISTORY : registra
  PRODUCTS ||--o{ COLLECTION_ERRORS : falha_em
  PRODUCTS {
    uuid id PK
    text url UK
    text store
    int target_price_cents
    text title
    boolean active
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
  - `products.url` `UNIQUE NOT NULL`.
  - `products.store` `CHECK (store IN ('kabum', 'mercadolivre'))` (ampliado por migração nas próximas ondas).
  - `products.target_price_cents` `NOT NULL CHECK (target_price_cents > 0)`.
  - `price_history.price_cents` `NOT NULL CHECK (price_cents >= 0)` e `currency` padrão `'BRL'`.
  - Índice em `price_history (product_id, collected_at DESC)` para leitura rápida do gráfico no app SwiftUI.
- Exclusão: `ON DELETE CASCADE` em `price_history` e `collection_errors` quando um produto é excluído; para pausar sem perder histórico, usar `products.active = false`.
- Concorrência: baixa (1 rodada diária do coletor e 1 usuário no app SwiftUI). `price_history` e `collection_errors` são append-only; atualizações em `products` gravam `updated_at`.
- Política de acesso (RLS): Row Level Security habilitado em todas as tabelas. O coletor acessa com `service_role` (apenas no GitHub Actions, via secret). O app SwiftUI (`rastreador-precos`) acessa com chave `anon` sujeita às políticas RLS (`<PREENCHER: definir se o app usa Supabase Auth com conta única do Lucas ou outra política>`).

## 4. Migrações
- Ferramenta: Supabase CLI (`supabase/migrations/*.sql`). Toda migração é reversível (`down`) e testada subindo e descendo (ver [TESTING.md](TESTING.md)).
- Mudança destrutiva em duas etapas: acrescentar e migrar dados, só depois remover (essencial para não quebrar o app SwiftUI que lê o mesmo banco).
- Migração em produção: aplicada antes de ativar o código do coletor ou do app que depende do novo schema; rollback via script `down` correspondente.

## 5. Dados pessoais e LGPD
- Dados pessoais coletados e base legal: nenhum dado pessoal de terceiros; apenas URLs públicas de produtos e preços-alvo para uso pessoal do dono.
- Retenção e exclusão: histórico mantido enquanto o produto existir (dentro do limite gratuito de 500 MB do Supabase); excluir o produto remove seu histórico em cascata. Mascaramento em logs e em ambientes de teste: nunca logar chaves do Supabase, token do Mercado Livre ou tópico/token do ntfy; nunca usar credenciais reais em testes.

## 6. Backup e recuperação
- Frequência e retenção: `<PREENCHER: plano gratuito do Supabase não tem backup automático diário; definir se haverá dump semanal ou recriação manual no MVP>`. RPO/RTO alvo: `<PREENCHER>`.
- Restauração testada em: `<PREENCHER: data e ambiente>`.

## 7. Dados de teste
- Fixtures/factories/seed: fixtures estáticas de HTML salvo da Kabum e JSON salvo da API do Mercado Livre em `tests/fixtures/`, mais factories de `Product`, `PriceRecord` e `CollectionError` para testes. Sem dado pessoal real.

## Questões em aberto
- Política de acesso (RLS) no Supabase para o app SwiftUI (`rastreador-precos`): usar Supabase Auth (usuário único do Lucas) com chave `anon` ou outra estratégia?
- Política de re-notificação: guardar `last_alerted_at` em `products` para evitar alertas repetidos em dias seguidos ou avisar sempre que o preço estiver abaixo do alvo?
- Ambiente local de banco para testes de migração: usar Supabase CLI local (Docker) ou um projeto Supabase separado de desenvolvimento?
- Backup no plano gratuito do Supabase: configurar `pg_dump` periódico ou aceitar recriação manual no MVP?
