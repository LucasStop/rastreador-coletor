# Rastreador de Preços: Coletor

Contexto do projeto para a CLI de IA. Regras globais em `~/.claude/CLAUDE.md` valem; aqui só o específico do repo. `CLAUDE.md` e `GEMINI.md` são symlinks para este arquivo.

## O que é
Coletor em Node/TypeScript + Playwright no GitHub Actions que grava preços no Supabase e envia alertas via ntfy para o app do repo irmão `rastreador-precos`.
Perfil: back · Stack: <PREENCHER: stack> (ver `.projeto.yml`)

## Documentação (ler antes de mexer)
- [docs/PRD.md](docs/PRD.md): problema, histórias e critérios de aceite
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): partes do sistema e decisões (ADR em docs/adr/)
- [docs/TESTING.md](docs/TESTING.md): quais testes valem para cada parte e como rodar
- [DESIGN.md](DESIGN.md): design system
- [docs/API.md](docs/API.md): contrato da API (OpenAPI), convenções de erro e versionamento
- [docs/DATA.md](docs/DATA.md): entidades, migrações, retenção e backup

## Regras de fluxo
- Mudança de comportamento atualiza PRD/ARCHITECTURE/TESTING no mesmo PR.
- Teste no nível certo conforme `docs/TESTING.md`; bug corrigido ganha teste de regressão.
- Estratégia de testes e arquitetura precisam de "aprovado em AAAA-MM-DD" (Lucas) antes da implementação.
- Perfil back: contrato primeiro. Mudança de endpoint atualiza o OpenAPI e `docs/API.md` antes (ou junto) do código; consumidor não pode quebrar sem versão nova.
- Migração é reversível e testada subindo e descendo; mudança destrutiva em duas etapas (`docs/DATA.md`).
- Sem UI própria: não há `design/`. O `DESIGN.md` cobre convenções de API, mensagens e documentação.

## Comandos
- Instalar: `<PREENCHER: instalar dependências>`
- Dev: `<PREENCHER: subir em dev>` (painel na porta 3000, site na 3001)
- Build: `<PREENCHER: build>`
- Testes: `<PREENCHER: testes>` · E2E: `N/A (sem UI; smoke pós-deploy)`
- Lint/typecheck: `<PREENCHER: lint e typecheck>`

## Convenções
- Stack não padronizada: preencher aqui estrutura de pastas e padrões. Para Laravel, Next.js ou Swift usar `--stack` no `novo-projeto.sh`.
- <PREENCHER: convenções específicas deste projeto>

## Notas do projeto
- Brief do projeto: [docs/brief.md](docs/brief.md).
- Decisões registradas: [docs/decisoes.md](docs/decisoes.md).
- Este repositório é apenas o coletor; o app SwiftUI fica no repo irmão `rastreador-precos`.
- Testes dos extratores devem usar HTML salvo (fixtures), sem acessar a loja.
- Segredos do Supabase e configuração do ntfy nunca devem ser commitados ou expostos em log.
