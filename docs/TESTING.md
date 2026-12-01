# Estratégia de testes — Rastreador de Preços: Coletor

Decisão de quais testes valem para cada parte do projeto. Catálogo de tipos e matriz default: `~/.claude/TESTES.md`. Partes definidas em [ARCHITECTURE.md](ARCHITECTURE.md). Estratégia aprovada pelo Lucas antes da implementação.

Status: <PREENCHER: rascunho | aprovada em AAAA-MM-DD>

## 1. Formato da suíte
- Formato: Pirâmide
- Por quê: Sem UI própria: o risco mora em regra de negócio, contrato da API e dados. Muito unitário e integração, contrato nas bordas, E2E só de smoke.

## 2. Testes por parte

Preencher uma linha por parte listada em ARCHITECTURE.md. Tipos: estático, unitário, componente, integração, API, contrato, E2E, aceitação, visual, desempenho, segurança, acessibilidade, migração.

| Parte | Risco principal | Tipos aplicados | Ferramenta | Roda em | Fora de escopo e motivo |
|---|---|---|---|---|---|
| Domínio / regras de negócio | Cálculo ou regra errada | estático, unitário, aceitação | <PREENCHER: ferramenta de teste unitário> | local, PR | Mutação só no núcleo crítico (custo) |
| API / endpoints | Contrato quebrado, status ou erro errado | API, integração, contrato, segurança | <PREENCHER: teste de endpoint ou N/A>; <PREENCHER: teste de contrato ou N/A> | PR | Carga só se houver SLA |
| Persistência / migrations | Perda de dado, migração irreversível | integração, migração | <PREENCHER: teste de integração>; <PREENCHER: teste de migração ou N/A> | PR | |
| Autenticação e permissões | Acesso indevido a dado de outro usuário | unitário, API por papel, segurança | <PREENCHER: teste de endpoint ou N/A>; <PREENCHER: auditoria de dependência + gitleaks> | PR | |
| Integrações externas | Indisponibilidade ou mudança de contrato do terceiro | integração com fake, contrato, resiliência | <PREENCHER: teste de integração> | PR | Chamada real ao terceiro nunca roda no PR |
| Jobs, filas, agendamentos | Execução duplicada ou perdida | unitário, integração | <PREENCHER: teste de integração> | PR | |
| Infra / deploy | Deploy quebrado | estático, smoke pós-deploy | health check | deploy | |

"Roda em": local (pré-commit ou sob demanda), PR (CI bloqueante), deploy (smoke pós-deploy), nightly (agendado).

## 3. Testes do projeto inteiro
- Estático: <PREENCHER: lint, typecheck, formatação> + gitleaks, no `lefthook.yml` e no CI.
- Smoke: <PREENCHER: o que checa e quando roda (primeiro job do CI e depois do deploy)>.
- Regressão: a suíte completa roda em todo PR. Bug corrigido entra com teste que falha antes da correção, no mesmo PR.
- Aceitação: cada história do `PRD.md` tem ao menos um teste (ou checagem manual descrita) ligado ao critério de aceite. Mapa em [Rastreabilidade](#5-rastreabilidade).
- Exploratório: <PREENCHER: antes de cada release, charter de 30-60 min>.
- Não funcionais: desempenho (<PREENCHER: desempenho ou N/A>; meta <PREENCHER>), segurança (<PREENCHER: auditoria de dependência + gitleaks>), acessibilidade (<PREENCHER: acessibilidade ou N/A>), compatibilidade (matriz <PREENCHER>).

## 4. Regras
- Cada teste no nível mais baixo que pega o defeito; sem repetir caso de borda entre níveis.
- Teste de regra de negócio nasce antes ou junto do código (TDD, `/tdd`).
- Dependência externa nunca é real nos testes automatizados de PR: usar fake, stub ou servidor de teste. Produção nunca.
- Dados de teste: <PREENCHER: fixtures | factories | seed>, sem dado pessoal real.
- Flaky: corrigir ou quarentenar com issue em até <PREENCHER: 1 semana>; nunca reexecutar até passar.
- Cobertura: gate de <PREENCHER: %> sobre <PREENCHER: domínio/regra de negócio>. Cobertura é alarme, não meta.

## 5. Rastreabilidade

| História (PRD) | Critério de aceite | Teste(s) | Nível |
|---|---|---|---|
| US-01 | <PREENCHER> | <caminho do teste> | <unitário/E2E/manual> |

## 6. Comandos

```bash
<PREENCHER: testes>    # unitário + componente + integração
N/A (sem UI; smoke pós-deploy)     # E2E
<PREENCHER: lint e typecheck>    # estático
```

## 7. Pronto (Definition of Done) para PR
- [ ] Testes novos ou alterados cobrem a mudança no nível certo
- [ ] Suíte completa verde no CI
- [ ] Bug corrigido tem teste de regressão
- [ ] Este arquivo atualizado se a estratégia mudou
