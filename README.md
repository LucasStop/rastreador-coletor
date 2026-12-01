# Rastreador de Preços: Coletor

Coletor em Node/TypeScript com Playwright no GitHub Actions que extrai preços, grava no Supabase e envia alertas por ntfy.

## Documentação
| Documento | Para quê |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Problema, solução, histórias e critérios de aceite |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Partes do sistema, dados, segurança, deploy |
| [docs/TESTING.md](docs/TESTING.md) | Testes por parte, comandos e definição de pronto |
| [docs/adr/](docs/adr/) | Decisões de arquitetura |
| [DESIGN.md](DESIGN.md) | Design system (tokens, componentes, regras) |
| [docs/API.md](docs/API.md) | Contrato da API, convenções, erros e versionamento |
| [docs/DATA.md](docs/DATA.md) | Modelo de dados, migrações, retenção e backup |

Perfil: back · Stack: <PREENCHER: stack>

## Requisitos
- <PREENCHER: versões de runtime, ferramentas>

## Começando
```bash
<PREENCHER: instalar dependências>
cp .env.example .env   # preencher valores; nunca commitar .env
<PREENCHER: subir em dev>
```

## Testes
```bash
<PREENCHER: testes>
<PREENCHER: lint e typecheck>
```
Detalhes em [docs/TESTING.md](docs/TESTING.md).

## Contribuindo
- Trabalho começa numa issue; branch criada pela issue (`N-slug`).
- PR com `Closes #N`, título em Conventional Commits (`tipo(escopo): resumo`).

## Licença
Licença MIT. Veja [LICENSE](LICENSE).
