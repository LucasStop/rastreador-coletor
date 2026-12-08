# Estratégia de testes — Rastreador de Preços: Coletor

Decisão de quais testes valem para cada parte do projeto. Catálogo de tipos e matriz default: `~/.claude/TESTES.md`. Partes definidas em [ARCHITECTURE.md](ARCHITECTURE.md). Estratégia aprovada pelo Lucas antes da implementação.

Status: aprovada em 2026-12-01

## 1. Formato da suíte
- Formato: Pirâmide
- Por quê: Sem UI própria: o risco mora no extrator da Kabum (HTML salvo), nas regras de alerta e isolamento de falhas e no contrato de dados compartilhado com o app SwiftUI (`rastreador-precos`). Muito teste unitário com fixtures salvas usando `node:test` nativo (sem Vitest) e integração com fakes; smoke controlado no GitHub Actions e verificação manual no aparelho físico para a entrega do alerta ntfy. (Observação: qualquer tarefa iOS no repo irmão `rastreador-precos` exige teste em aparelho físico antes de fechar.)

## 2. Testes por parte

Preencher uma linha por parte listada em ARCHITECTURE.md. Tipos: estático, unitário, componente, integração, API, contrato, E2E, aceitação, visual, desempenho, segurança, acessibilidade, migração.

| Parte | Risco principal | Tipos aplicados | Ferramenta | Roda em | Fora de escopo e motivo |
|---|---|---|---|---|---|
| Domínio / regras de negócio | Conversão de preço errada, comparação de alvo ou regra de re-alerta errada, roteamento errado de loja | estático, unitário, aceitação — rápidos e determinísticos, pegam erro de regra sem I/O | `node:test` (`yarn test:unit`) | local, PR | Mutação só se o domínio crescer (custo/YAGNI) |
| API / contrato Supabase | Schema, view `products_with_last_price` ou payload divergente quebra o app SwiftUI (`rastreador-precos`) | contrato, integração — valida formato dos registros lidos/gravados contra [API.md](API.md) e [DATA.md](DATA.md) | `node:test` (`yarn test:integration`) | PR | Carga (uso pessoal, 1 rodada/dia) |
| Persistência / migrations | Perda de dado, constraint quebrada ou migração irreversível | integração, migração — garante `up`/`down` e restrições no PostgreSQL | `node:test` + Supabase CLI local com Docker (`yarn test:integration`; `supabase db reset` + script `down`/`up`) | local, PR | Failover multi-região (plano gratuito) |
| Autenticação e permissões | Vazamento de segredo no repo/log ou acesso indevido por RLS (`auth.uid()`) | estático, segurança, unitário — impede commit de segredo e valida mascaramento de logs | `gitleaks`, `yarn audit`, `node:test` (`yarn test:unit`) | local, PR | Pentest externo (uso pessoal) |
| Integrações externas (Kabum, ntfy) | Mudança de HTML na Kabum ou erro no payload do ntfy | unitário/contrato com fixtures (HTML salvo da Kabum) e integração com fake HTTP — garante estabilidade sem bater na loja real no CI | `node:test` + parser/Playwright em fixture (`yarn test:extractors`) | local, PR | Chamada real às lojas ou ao ntfy nunca roda no PR (flakiness, bloqueio e termos de uso); Mercado Livre adiado fora do MVP |
| Jobs, filas, agendamentos (Orquestrador e GitHub Actions) | Erro em 1 produto derrubar a rodada inteira ou deixar de registrar/avisar falha | integração com fakes (orquestrador) + smoke manual (workflow) — comprova isolamento de falhas e execução agendada (12:00 UTC / 09:00 BRT) | `node:test` (`yarn test:integration`) + `workflow_dispatch` | PR, deploy | Concorrência distribuída (sem fila) |
| Infra / deploy e alerta real | Workflow falhar em produção ou alerta não chegar no celular | estático (lint/typecheck), smoke pós-deploy (`workflow_dispatch`) e manual em aparelho físico (receber alerta ntfy no iPhone) | GitHub Actions (`workflow_dispatch`) + iPhone físico com ntfy | deploy, manual | E2E/UI web (não há UI própria; telas iOS ficam no repo irmão `rastreador-precos`, onde iOS exige teste em aparelho físico antes de fechar tarefa) |

"Roda em": local (pré-commit ou sob demanda), PR (CI bloqueante), deploy (smoke pós-deploy), nightly (agendado).

## 3. Testes do projeto inteiro
- Estático: `yarn lint` (ESLint), `yarn typecheck` (`tsc --noEmit`) + `gitleaks`, no `lefthook.yml` e no CI.
- Smoke: disparo manual do workflow (`workflow_dispatch`) após merge na `main` verificando coleta, gravação no Supabase e entrega de notificação no ntfy.
- Regressão: a suíte completa roda em todo PR. Bug corrigido (inclusive seletor quebrado de loja) entra com fixture e teste que falha antes da correção, no mesmo PR.
- Aceitação: cada história do `PRD.md` tem ao menos um teste (ou checagem manual descrita) ligado ao critério de aceite. Mapa em [Rastreabilidade](#5-rastreabilidade).
- Exploratório: antes de fechar a semana 1, monitorar 5 produtos reais na Kabum por 3 dias seguidos e conferir a chegada do primeiro alerta real no iPhone físico via ntfy.
- Não funcionais: desempenho (meta: rodada de 5-20 produtos em < 5 min no GitHub Actions, medido no log do workflow), segurança (`yarn audit` + `gitleaks`), acessibilidade (`N/A` — sem UI própria), compatibilidade (Node.js LTS 22 no runner `ubuntu-latest` do GitHub Actions).

## 4. Regras
- Cada teste no nível mais baixo que pega o defeito; sem repetir caso de borda entre níveis.
- Teste de regra de negócio nasce antes ou junto do código (TDD, `/tdd`).
- Dependência externa nunca é real nos testes automatizados de PR: usar fixture salva (HTML da Kabum), fake ou stub. Produção nunca.
- Dados de teste: fixtures (HTML reais sanitizados) e factories em `tests/fixtures/`, sem dado pessoal real e sem credenciais.
- Flaky: corrigir ou quarentenar com issue em até 1 semana; nunca reexecutar até passar.
- Cobertura: sem gate numérico de cobertura no MVP.
- Aparelho físico iOS: para o app irmão `rastreador-precos`, nenhuma tarefa iOS fecha sem teste em aparelho físico; neste repo, o alerta real do ntfy também é verificado no iPhone físico.

## 5. Rastreabilidade

| História (PRD) | Critério de aceite | Teste(s) | Nível |
|---|---|---|---|
| US-01 (Extrator Kabum) | Dado HTML salvo de página de produto da Kabum, retorna preço em centavos, título e disponibilidade (ou erro tipado se seletor quebrar), sem acessar a rede | `tests/extractors/kabum.test.ts` | unitário / contrato (fixture) |
| US-02 (Extrator Mercado Livre — bloqueada, fora do MVP) | Dado JSON salvo da API oficial do ML, retorna preço em centavos, título e disponibilidade (ou erro tipado em 401/403/404), sem acessar a rede | `tests/extractors/mercadolivre.test.ts` (quando desbloqueada) | unitário / contrato (fixture) |
| US-03 (Orquestrador e Supabase) | Dado produtos ativos em que 1 extrator falha, grava preços válidos em `price_history`, registra erro em `collection_errors` e conclui a rodada | `tests/integration/collector.test.ts`, `tests/integration/supabase-repository.test.ts` | integração (fakes) |
| US-04 (Alertas ntfy) | Dado produto disponível que cruza o alvo pela primeira vez (ou cai abaixo do último preço alertado) e produto com erro, dispara alerta de preço, atualiza `last_alerted_at` e envia aviso de falha via ntfy sem expor segredos | `tests/unit/alerts.test.ts`, `tests/integration/ntfy.test.ts` | unitário + integração (fake HTTP) |
| US-05 (Workflow diário e alerta real) | Dado 5 produtos reais da Kabum por 3 dias no GitHub Actions (12:00 UTC / 09:00 BRT), grava histórico diário e entrega primeiro alerta real no celular via ntfy | `.github/workflows/collect.yml` + verificação no iPhone físico | smoke / manual em aparelho |

## Validação da semana 1 (US-05)

- Cron diário: execuções `schedule` com sucesso e 5/5 produtos em 2026-12-03, 04 e 05 (e seguintes). O GitHub entrega o cron de 12:00 UTC com horas de atraso.
- Alerta no iPhone: entregue em 2026-12-02 e conferido pelo Lucas. Foi forçado: `workflow_dispatch` com o alvo do produto elevado acima do preço atual, depois restaurado. Produto, preço e entrega via ntfy reais. Nenhum alerta espontâneo até 2026-12-08, porque nenhum preço chegou ao alvo.

## 6. Comandos

```bash
yarn test                        # node:test: unitário + extratores (fixtures) + integração
N/A (sem UI; smoke via workflow_dispatch)  # E2E
yarn lint && yarn typecheck      # estático
```

## 7. Pronto (Definition of Done) para PR
- [ ] Testes novos ou alterados cobrem a mudança no nível certo
- [ ] Suíte completa verde no CI
- [ ] Bug corrigido tem teste de regressão
- [ ] Este arquivo atualizado se a estratégia mudou
