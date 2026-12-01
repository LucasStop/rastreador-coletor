# Decisões

- 2026-11-30: Scraping próprio com Playwright rodando fora do Mac, num workflow agendado do GitHub Actions (plano B: VM da Oracle; plano C: Nitro via Tailscale).
- 2026-11-30: A Amazon BR pode usar o provedor da Alexandria; o Firecrawl na nuvem fica só como reserva para páginas que bloquearem o scraper, com teto de 300 créditos por mês.
- 2026-11-30: Lojas em ondas: Kabum, Pichau e Terabyte primeiro (hardware), depois Amazon e Mercado Livre, por último Shopee, Shein e TikTok Shop; avaliar na semana 1 se Kabum, Pichau e Terabyte respondem a partir dos IPs do GitHub.
- 2026-11-30: Respeitar robots.txt e termos de uso de cada loja; testes dos extratores usam HTML salvo (fixtures), sem acessar a loja.
- 2026-11-30: Alertas por ntfy (gratuito) e gravação de preços no Supabase (gratuito); o app SwiftUI fica no repositório irmão `rastreador-precos`.
- 2026-12-01: Probe das lojas (workflow `probe`, run do PR #3, e o mesmo teste no Mac com IP residencial), uma requisição por URL, home e busca:
  - Kabum: 200 via curl e via Chromium headless, nos IPs do GitHub e no Mac; busca com preços na página (140 no headless). Coleta pelo GitHub Actions confirmada. O `robots.txt` bloqueia `/busca/*?`, então o coletor lê só a página do produto cadastrado, nunca a busca.
  - Pichau e Terabyte: 403 com desafio da Cloudflare (`challenge-platform`, "Just a moment") no curl e no Chromium headless, tanto no GitHub quanto no IP residencial. O bloqueio não depende do IP, então os planos B (VM Oracle) e C (Nitro) não resolvem. Não contornar o desafio. Decisão pendente com o Lucas: tirar as duas da primeira onda ou buscar fonte permitida.
- 2026-12-01: Primeira onda de lojas: Kabum (página do produto, coletada direto pelo GitHub Actions) e Mercado Livre (API oficial com token de um app de desenvolvedor gratuito criado pelo Lucas; `api.mercadolibre.com` devolve 403 sem token). Pichau e Terabyte saem da primeira onda (bloqueio da Cloudflare em qualquer IP). Amazon BR fica para avaliar depois: o provedor da Alexandria cobre só a amazon.com dos EUA, a PA-API exige conta de afiliado com vendas e os termos proíbem robôs.
- 2026-12-01: Mercado Livre adiado: conta sem permissão para criar aplicação de desenvolvedor; primeira onda só com Kabum.
