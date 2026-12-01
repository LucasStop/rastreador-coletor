# PRD — Rastreador de Preços: Coletor

Coletor em Node/TypeScript com Playwright no GitHub Actions que extrai preços, grava no Supabase e envia alertas por ntfy.

## Problem Statement
Coletar preços diariamente em várias lojas sem depender do Mac ligado exige um coletor agendado na nuvem que registre falhas e avise quedas abaixo do preço-alvo.

## Solution
Workflow diário no GitHub Actions em Node/TypeScript + Playwright que extrai preços das lojas em ondas, grava no Supabase para leitura pelo repo irmão `rastreador-precos` e envia alertas via ntfy.

## User Stories
Cada história tem critério de aceite, que vira teste (ver [TESTING.md](TESTING.md), seção Rastreabilidade). `US-02` (Mercado Livre) está bloqueada e fora do MVP até liberação da conta de desenvolvedor pelo suporte.

| ID | História | Critério de aceite (dado / quando / então) |
|---|---|---|
| US-01 | Extrair preço de produto na Kabum pela página do produto | Dado uma URL de página de produto da Kabum e suas fixtures HTML salvas, quando o extrator executa sem acesso à rede, então retorna preço em centavos, título e disponibilidade corretos, e lança erro tipado quando o preço não puder ser extraído. |
| US-02 | Extrair preço de produto no Mercado Livre pela API oficial | Dado uma URL de produto do Mercado Livre e as fixtures JSON salvas da API oficial, quando o extrator executa com cliente HTTP simulado, então retorna preço em centavos, título e disponibilidade corretos, e lança erro tipado em caso de falha de autenticação ou resposta inválida. |
| US-03 | Coletar preços cadastrados no Supabase com isolamento de falhas | Dado uma lista de produtos ativos no Supabase em que um extrator falha e os demais funcionam, quando a rodada de coleta executa com dependências simuladas, então os preços válidos são gravados em `price_history`, a falha é registrada em `collection_errors` e a rodada termina sem interrupção. |
| US-04 | Enviar alerta por ntfy na queda de preço e em falhas de extração | Dado um produto disponível cujo preço extraído ficou igual ou abaixo do preço-alvo na primeira vez (ou abaixo do último preço alertado) e outro produto cujo extrator falhou, quando o processamento pós-coleta executa com ntfy simulado, então dispara o alerta de preço com link, atualiza `last_alerted_at` e o último preço alertado, e envia o aviso de falha sem expor segredos nos logs. |
| US-05 | Agendar coleta diária no GitHub Actions e validar primeiro alerta real | Dado o workflow configurado no GitHub Actions (cron 12:00 UTC / 09:00 BRT e `workflow_dispatch`) e 5 produtos reais cadastrados na Kabum, quando o workflow roda diariamente por 3 dias seguidos, então grava o histórico no Supabase, registra/avisa qualquer falha e entrega o primeiro alerta real no celular via ntfy. |

## Implementation Decisions
- Plataforma e stack: Node.js, TypeScript, Playwright, GitHub Actions, Supabase, ntfy
- Partes do sistema: ver [ARCHITECTURE.md](ARCHITECTURE.md).
- Decisões técnicas e de produto: ver [decisoes.md](decisoes.md).


## Testing Decisions
- Estratégia e matriz por parte: [TESTING.md](TESTING.md).
- Testes com `node:test` nativo (sem Vitest e sem gate de cobertura), usando fixtures HTML salvas da Kabum e fakes para Supabase e ntfy, sem acessar lojas reais no CI. Migrações testadas localmente com Supabase CLI (Docker) subindo e descendo.

## Out of Scope
- App SwiftUI (fica no repo irmão `rastreador-precos`), Mercado Livre na primeira onda (bloqueado por permissão de conta de desenvolvedor), comparar lojas do mesmo produto, detectar falsa promoção, backup automático no MVP, Firecrawl no MVP (apenas reserva).

## Further Notes
- Marco: Semana 1 — rastreador com primeiro alerta real e teste de resposta de Kabum, Pichau e Terabyte a partir dos IPs do GitHub. Pronto quando: 5 produtos reais monitorados por 3 dias seguidos, erro registrado e avisado quando extrator quebra, testes com HTML salvo (fixtures).
