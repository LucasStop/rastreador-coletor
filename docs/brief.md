# Rastreador de preços: brief

Objetivo: acompanhar o preço de produtos escolhidos e avisar quando cair abaixo do alvo.
Stack: app SwiftUI (iPhone e Mac) com SwiftData e Swift Charts; coletor em Node com TypeScript e Playwright, rodando no GitHub Actions, com dados no Supabase; alertas via ntfy.

## Escopo do MVP
- Cadastro de produto: URL e preço-alvo
- Workflow diário na nuvem (GitHub Actions) que extrai o preço de cada link e grava no banco
- Histórico por produto com gráfico
- Alerta no celular via ntfy ao cruzar o alvo
- Lojas em ondas: Kabum, Pichau e Terabyte primeiro; Amazon e Mercado Livre depois; Shopee, Shein e TikTok Shop por último, se o coletor aguentar

## Fora do escopo
Comparar lojas, detectar falsa promoção, Firecrawl.

## Definição de pronto
- 5 produtos reais monitorados por 3 dias seguidos
- Quando um extrator quebra, o erro é registrado e eu recebo aviso
- Testes dos extratores com HTML salvo (fixtures), sem acessar a loja
- Respeita robots.txt e termos de uso de cada loja

## Terminais
- Opus: modelo de dados e contrato dos extratores
- Sonnet: telas SwiftUI, gráfico e leitura dos dados do banco
- Haiku 1: extratores por loja com fixtures
- Haiku 2: workflow agendado, ntfy e tratamento de falhas
- AGY Flash: revisar prints do simulador

> Nota de arquitetura: este repositório contém a parte do coletor (Node/TypeScript + Playwright no GitHub Actions, gravação no Supabase e alertas por ntfy). O app SwiftUI fica no repositório irmão `rastreador-precos`.
