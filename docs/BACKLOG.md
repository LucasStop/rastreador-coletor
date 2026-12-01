# Backlog — Rastreador de Preços: Coletor

Fonte das issues iniciais. `~/.claude/templates/criar-issues.sh` lê este arquivo e cria uma issue por bloco `## `. Depois de criadas, a issue no GitHub é a fonte; este arquivo vira histórico.

Formato do bloco: `## título`, linhas de metadado (`id:` nome curto, `labels: a, b`, `pai: id` vira sub-issue do pai, `depende: id1, id2` vira "bloqueada por"), corpo em Markdown. Id que não existe (bloco removido no perfil) é ignorado. Uma issue por história do [PRD](PRD.md) (título `US-01: ...`, critério de aceite copiado) mais as de fundação abaixo. Issue grande demais para um PR vira duas.

Status: rascunho. Aprovado em AAAA-MM-DD <!-- trocar a data quando o Lucas aprovar a lista -->

## epic: Fundação
id: fundacao
labels: epic

Base do projeto antes de qualquer feature: esteira, estratégia de testes, arquitetura, contratos, migrações iniciais e interface comum de extratores. Sub-issues abaixo.

## epic: MVP
id: mvp
labels: epic
depende: fundacao

Histórias do PRD para a primeira onda (Kabum), coleta diária no GitHub Actions (12:00 UTC / 09:00 BRT), gravação no Supabase e alertas via ntfy. Cada sub-issue é uma história com critério de aceite.

## chore(ci): esteira de CI e lefthook rodando
id: ci
labels: fundacao
pai: fundacao

Configurar projeto Node/TypeScript com `yarn`, `yarn lint`, `yarn typecheck`, `yarn test`, `lefthook install` com `gitleaks`, ligar o CI no GitHub e marcar como obrigatório no ruleset. Ver `~/.claude/templates/esteira/README.md`.

Aceite: PR de teste passa no CI com `yarn`; commit com segredo é barrado pelo hook.

## docs(testing): estratégia de testes aprovada
id: testing
labels: fundacao
pai: fundacao

Revisar `docs/TESTING.md` (matriz do perfil), ajustar por risco e registrar `aprovada em AAAA-MM-DD`.

Aceite: `docs/TESTING.md` sem marcador de pendência e com aprovação datada.

## docs(architecture): arquitetura e partes aprovadas
id: architecture
labels: fundacao
pai: fundacao

Fechar `docs/ARCHITECTURE.md` (partes, fluxos, riscos) e registrar `aprovada em AAAA-MM-DD`.

Aceite: `docs/ARCHITECTURE.md` sem marcador de pendência e com aprovação datada.

## docs(api): contrato da API e modelo de dados aprovados
id: api
labels: fundacao
pai: fundacao
depende: architecture

Fechar `docs/API.md` e `docs/DATA.md` (tabelas, RLS, contrato PostgREST) e registrar aprovação.

Aceite: os dois docs sem marcador de pendência e com aprovação datada.

## feat(data): migrações iniciais do Supabase e interface comum de extrator
id: setup
labels: fundacao
pai: fundacao
depende: ci, testing, architecture, api

Criar as migrações reversíveis (`up`/`down`) das tabelas `products` (com `user_id`, `last_alerted_at` e `last_alerted_price_cents`), `price_history` e `collection_errors`, a view `products_with_last_price` e políticas RLS por `auth.uid()` em `supabase/migrations/`, `.env.example` e a interface comum `PriceExtractor` (`url -> { priceCents, title, available }`) em `src/domain/`.

Aceite: migrações aplicam e revertem sem erro no Supabase CLI local (Docker), `.env.example` lista todos os segredos necessários e os tipos de domínio passam em `yarn typecheck`.

## US-01: Extrair preço de produto na Kabum pela página do produto
id: us-01
labels: feature
pai: mvp
depende: setup

Como dono do rastreador, quero extrair preço, título e disponibilidade da página de produto da Kabum usando Playwright (nunca a busca, respeitando `robots.txt`), para acompanhar produtos de hardware sem acessar manualmente o site.

Implementar `KabumExtractor` atrás da interface comum `PriceExtractor` e salvar fixtures HTML sanitizadas em `tests/fixtures/kabum/` (produto disponível, indisponível e página com seletor quebrado).

Aceite: Dado uma URL de página de produto da Kabum e suas fixtures HTML salvas, quando o extrator executa sem acesso à rede, então retorna preço em centavos, título e disponibilidade corretos, e lança erro tipado quando o preço não puder ser extraído.

## US-03: Coletar preços cadastrados no Supabase com isolamento de falhas
id: us-03
labels: feature
pai: mvp
depende: us-01

Como dono do rastreador, quero que o orquestrador leia os produtos ativos do Supabase, execute o extrator da loja correspondente e grave os preços em `price_history`, sem que uma loja fora do ar ou extrator quebrado derrube a rodada inteira.

Implementar repositório Supabase em `src/storage/` e orquestrador em `src/run.ts` (`yarn collect`), atualizando `title`/`updated_at` em `products` e registrando falhas em `collection_errors`.

Aceite: Dado uma lista de produtos ativos no Supabase em que um extrator falha e os demais funcionam, quando a rodada de coleta executa com dependências simuladas, então os preços válidos são gravados em `price_history`, a falha é registrada em `collection_errors` e a rodada termina sem interrupção.

## US-04: Enviar alerta por ntfy na queda de preço e em falhas de extração
id: us-04
labels: feature
pai: mvp
depende: us-03

Como dono do rastreador, quero receber notificação no celular via ntfy na primeira vez que o preço de um produto disponível cair igual ou abaixo do alvo (ou novamente apenas se cair abaixo do último preço alertado) e quando algum extrator falhar na rodada, para agir rápido numa promoção sem receber alertas repetidos.

Implementar regra de comparação de preço-alvo e controle por `last_alerted_at` / último preço alertado em `src/domain/` e cliente `ntfy` em `src/notifications/`, integrados ao final da rodada em `src/run.ts`. Testes com servidor/fetch simulado usando `node:test`, sem enviar notificações reais no CI.

Aceite: Dado um produto disponível cujo preço extraído ficou igual ou abaixo do preço-alvo na primeira vez (ou abaixo do último preço alertado) e outro produto cujo extrator falhou, quando o processamento pós-coleta executa com ntfy simulado, então dispara o alerta de preço com link, atualiza `last_alerted_at` e o último preço alertado, e envia o aviso de falha sem expor segredos nos logs.

## US-05: Agendar coleta diária no GitHub Actions e validar primeiro alerta real
id: us-05
labels: feature
pai: mvp
depende: us-04

Como dono do rastreador, quero um workflow diário no GitHub Actions executando o coletor automaticamente na nuvem com os segredos configurados, para monitorar 5 produtos reais sem depender do Mac ligado e receber o primeiro alerta real.

Criar `.github/workflows/collect.yml` com `schedule` diário às 12:00 UTC (09:00 BRT) e `workflow_dispatch`, configurar secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NTFY_TOPIC`) e validar a Definição de Pronto da semana 1 (5 produtos reais da Kabum por 3 dias seguidos e primeiro alerta real no iPhone).

Aceite: Dado o workflow configurado no GitHub Actions (cron 12:00 UTC / 09:00 BRT e `workflow_dispatch`) e 5 produtos reais cadastrados na Kabum, quando o workflow roda diariamente por 3 dias seguidos, então grava o histórico no Supabase, registra/avisa qualquer falha e entrega o primeiro alerta real no celular via ntfy.

## US-02: Extrair preço de produto no Mercado Livre pela API oficial
id: us-02
labels: bloqueada

Bloqueada fora do MVP: a conta do Lucas no Mercado Livre não tem permissão para criar aplicação de desenvolvedor ("No tenés permiso para crear aplicaciones"). Pedido já enviado ao suporte. Quando liberado, definir também a estratégia de renovação do token OAuth no GitHub Actions antes da implementação.

Como dono do rastreador, quero extrair preço, título e disponibilidade de produtos do Mercado Livre pela API oficial autenticada com token de app de desenvolvedor, para monitorar itens sem scraping bloqueado.

Implementar `MercadoLivreExtractor` atrás da interface comum `PriceExtractor`, resolvendo o item ID pela URL do produto e lendo o token via variável de ambiente. Salvar fixtures JSON em `tests/fixtures/mercadolivre/` (item ativo, pausado/indisponível e erro 401/403/404).

Aceite: Dado uma URL de produto do Mercado Livre e as fixtures JSON salvas da API oficial, quando o extrator executa com cliente HTTP simulado, então retorna preço em centavos, título e disponibilidade corretos, e lança erro tipado em caso de falha de autenticação ou resposta inválida.
