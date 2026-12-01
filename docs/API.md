# API — Rastreador de Preços: Coletor

Contrato e convenções da API. A fonte do contrato é o OpenAPI (`<PREENCHER: caminho, ex.: openapi.yaml>`); este arquivo documenta as decisões que o schema não diz. Mudança de contrato atualiza o OpenAPI, este arquivo e os testes de contrato no mesmo PR (ver [TESTING.md](TESTING.md)).

Status: <PREENCHER: rascunho | aprovada em AAAA-MM-DD>

## 1. Visão
- Consumidores: <PREENCHER: front próprio, apps móveis, terceiros, serviços internos>
- Base URL e ambientes: <PREENCHER>
- Estilo: <PREENCHER: REST | GraphQL | RPC> · Formato: JSON, UTF-8

## 2. Convenções
- Recursos no plural e em minúsculas: `/<recursos>/{id}`. Verbos HTTP com a semântica padrão (GET sem efeito colateral, PUT/DELETE idempotentes).
- Datas em ISO 8601 UTC; dinheiro como inteiro em centavos mais código da moeda; ids <PREENCHER: UUID | inteiro | ULID>.
- Campos em <PREENCHER: snake_case | camelCase>, iguais em todos os endpoints.
- Paginação: <PREENCHER: cursor | offset>, com limite máximo; filtros e ordenação por query string.
- Idempotência: `Idempotency-Key` em POST que cria recurso ou cobra dinheiro.

## 3. Erros
Formato único (RFC 9457, `application/problem+json`): `type`, `title`, `status`, `detail`, `instance`, mais `errors[]` para validação por campo. Mensagem diz a causa e o próximo passo; nunca devolve stack trace nem dado sensível.

| Status | Quando |
|---|---|
| 400 | Requisição malformada |
| 401 | Sem credencial ou credencial inválida |
| 403 | Autenticado sem permissão |
| 404 | Recurso inexistente (ou ocultado por permissão) |
| 409 | Conflito de estado |
| 422 | Validação de regra de negócio |
| 429 | Limite de taxa |
| 5xx | Falha nossa, sempre com id de correlação |

## 4. Autenticação e autorização
- Mecanismo: <PREENCHER: sessão/cookie | token Bearer/JWT | OAuth2 | chave de API>
- Papéis e escopos: <PREENCHER>. Cada endpoint declara o papel exigido no OpenAPI.

## 5. Versionamento e compatibilidade
- Estratégia: <PREENCHER: prefixo /v1 | header>. Mudança que quebra consumidor exige versão nova.
- Compatível: campo opcional novo, endpoint novo. Quebra: remover/renomear campo, mudar tipo, apertar validação.
- Depreciação: aviso por header `Deprecation`/`Sunset` e prazo mínimo de <PREENCHER>.

## 6. Limites e desempenho
- Rate limit: <PREENCHER>. Tamanho máximo de corpo: <PREENCHER>. Meta de latência (p95): <PREENCHER>.

## 7. Endpoints

| Método e rota | Papel | Descrição | Teste |
|---|---|---|---|
| `GET /<PREENCHER>` | <papel> | <resumo> | <caminho do teste de API> |

## 8. Histórico de mudanças do contrato
- AAAA-MM-DD: contrato inicial.
