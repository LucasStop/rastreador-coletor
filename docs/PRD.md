# PRD — Rastreador de Preços: Coletor

Coletor em Node/TypeScript com Playwright no GitHub Actions que extrai preços, grava no Supabase e envia alertas por ntfy.

## Problem Statement
Coletar preços diariamente em várias lojas sem depender do Mac ligado exige um coletor agendado na nuvem que registre falhas e avise quedas abaixo do preço-alvo.

## Solution
Workflow diário no GitHub Actions em Node/TypeScript + Playwright que extrai preços das lojas em ondas, grava no Supabase para leitura pelo repo irmão `rastreador-precos` e envia alertas via ntfy.

## User Stories
Cada história tem critério de aceite, que vira teste (ver [TESTING.md](TESTING.md), seção Rastreabilidade).

| ID | História | Critério de aceite (dado / quando / então) |
|---|---|---|
| US-01 | Como <papel>, quero <ação>, para <benefício> | Dado <contexto>, quando <ação>, então <resultado> |

## Implementation Decisions
- Plataforma e stack: Node.js, TypeScript, Playwright, GitHub Actions, Supabase, ntfy
- Partes do sistema: ver [ARCHITECTURE.md](ARCHITECTURE.md).
- Decisões técnicas e de produto: ver [decisoes.md](decisoes.md).


## Testing Decisions
- Estratégia e matriz por parte: [TESTING.md](TESTING.md).
- <PREENCHER: o que torna um bom teste aqui, módulos que merecem teste mais pesado>

## Out of Scope
- App SwiftUI (fica no repo irmão `rastreador-precos`), comparar lojas do mesmo produto, detectar falsa promoção, Firecrawl no MVP (apenas reserva).

## Further Notes
- Marco: Semana 1 — rastreador com primeiro alerta real e teste de resposta de Kabum, Pichau e Terabyte a partir dos IPs do GitHub. Pronto quando: 5 produtos reais monitorados por 3 dias seguidos, erro registrado e avisado quando extrator quebra, testes com HTML salvo (fixtures).
