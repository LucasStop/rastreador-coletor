# Dados — Rastreador de Preços: Coletor

Modelo de dados, migrações e ciclo de vida da informação. Ligado a [ARCHITECTURE.md](ARCHITECTURE.md) (parte Persistência) e a [TESTING.md](TESTING.md) (testes de integração e migração).

Status: <PREENCHER: rascunho | aprovada em AAAA-MM-DD>

## 1. Armazenamento
- Banco: <PREENCHER: PostgreSQL | MySQL | SQLite | outro> · Cache/fila: <PREENCHER ou N/A> · Arquivos: <PREENCHER ou N/A>
- Ambientes: local <PREENCHER>, teste <PREENCHER: banco isolado por execução>, produção <PREENCHER>.

## 2. Entidades

| Entidade | Responsabilidade | Chave | Relações | Dado pessoal? |
|---|---|---|---|---|
| <PREENCHER: ex.: users> | | | | |

Diagrama (opcional):

```mermaid
erDiagram
  USERS ||--o{ ORDERS : faz
```

## 3. Regras de integridade
- Restrições no banco (chaves, únicas, not null, checks) antes de validação só na aplicação.
- Exclusão: <PREENCHER: soft delete | cascata | restrita>, por entidade quando diferir.
- Concorrência: <PREENCHER: transação, lock otimista, versão>.

## 4. Migrações
- Ferramenta: <PREENCHER>. Toda migração é reversível (`down`) e testada subindo e descendo (ver TESTING.md).
- Mudança destrutiva em duas etapas: acrescentar e migrar dados, só depois remover.
- Migração em produção: <PREENCHER: janela, ordem com o deploy, rollback>.

## 5. Dados pessoais e LGPD
- Dados pessoais coletados e base legal: <PREENCHER>
- Retenção e exclusão: <PREENCHER>. Mascaramento em logs e em ambientes de teste: nunca dado real fora de produção.

## 6. Backup e recuperação
- Frequência e retenção: <PREENCHER>. RPO/RTO alvo: <PREENCHER>.
- Restauração testada em: <PREENCHER: data e ambiente>.

## 7. Dados de teste
- Fixtures/factories/seed: <PREENCHER>. Sem dado pessoal real.
