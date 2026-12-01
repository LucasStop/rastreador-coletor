# Decisões

- 2026-11-30: Scraping próprio com Playwright rodando fora do Mac, num workflow agendado do GitHub Actions (plano B: VM da Oracle; plano C: Nitro via Tailscale).
- 2026-11-30: A Amazon BR pode usar o provedor da Alexandria; o Firecrawl na nuvem fica só como reserva para páginas que bloquearem o scraper, com teto de 300 créditos por mês.
- 2026-11-30: Lojas em ondas: Kabum, Pichau e Terabyte primeiro (hardware), depois Amazon e Mercado Livre, por último Shopee, Shein e TikTok Shop; avaliar na semana 1 se Kabum, Pichau e Terabyte respondem a partir dos IPs do GitHub.
- 2026-11-30: Respeitar robots.txt e termos de uso de cada loja; testes dos extratores usam HTML salvo (fixtures), sem acessar a loja.
- 2026-11-30: Alertas por ntfy (gratuito) e gravação de preços no Supabase (gratuito); o app SwiftUI fica no repositório irmão `rastreador-precos`.
