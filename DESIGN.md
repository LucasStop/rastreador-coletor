# Rastreador de Preços: Coletor — DESIGN.md

Design de um projeto sem UI própria: o que o "usuário" (desenvolvedor que consome a API, operador, quem lê um e-mail) vê e sente. Este arquivo é a fonte única das convenções de comunicação do projeto. Se surgir painel ou tela, o projeto passa a perfil monólito ou ganha um front com `DESIGN.md` completo, protótipos e `design/telas.md`.

Status do design system: <PREENCHER: rascunho | aprovado em AAAA-MM-DD>
Regras globais em `~/.claude/CLAUDE.md` valem. Contrato técnico em [docs/API.md](docs/API.md).

## 1. Brand
- Produto: <PREENCHER: o que é, em 1 linha>
- Quem consome: <PREENCHER: devs de front próprio, terceiros, operadores>
- Personalidade: <PREENCHER: 3-5 adjetivos, ex.: previsível, explícito, estável>
- Nome e identidade: <PREENCHER: nome do produto/API, nome de pacotes, logo para docs e README>

## 2. Princípios
- <PREENCHER: 3-5 princípios que desempatam decisões, ex.: "erro sempre acionável", "nunca quebrar consumidor sem versão", "default seguro">

## 3. Experiência do desenvolvedor (DX)
- Nomenclatura: recursos, campos e eventos com vocabulário do domínio, iguais em toda a API (ver docs/API.md, seção Convenções).
- Documentação: OpenAPI como fonte, com exemplo de requisição e resposta em todo endpoint; guia de início rápido que leva de zero a primeira chamada em minutos.
- Previsibilidade: paginação, filtros, datas e dinheiro com o mesmo formato em todos os recursos.
- Ambiente de teste: <PREENCHER: sandbox, dados de exemplo, chaves de teste>.

## 4. Mensagens e conteúdo
- Idioma: <PREENCHER: pt-BR para mensagens ao usuário final; inglês para códigos e identificadores>
- Erros de API: formato único (RFC 9457); `title` curto, `detail` diz a causa e o próximo passo; nunca expõe stack trace, SQL ou dado sensível.
- E-mails e notificações: <PREENCHER: tom, assunto, remetente, rodapé, links; ou N/A>
- Logs: estruturados (JSON), com id de correlação; nenhum dado pessoal ou segredo.
- Saída de CLI (se houver): <PREENCHER: formato, cores só com TTY, código de saída, `--json` para máquina; ou N/A>

## 5. Acessibilidade e inclusão
- Documentação legível por leitor de tela (títulos em ordem, texto alternativo em diagramas).
- E-mails com HTML semântico e versão em texto puro; contraste AA.

## 6. Regras (anti "AI slop")
- Sem exemplo inventado que não roda; todo exemplo da documentação é testado ou gerado do schema.
- Sem mensagem de erro genérica ("Algo deu errado") sem id de correlação e próximo passo.
- <PREENCHER: outras regras do projeto>

## Histórico
- AAAA-MM-DD: criação.
