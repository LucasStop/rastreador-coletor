#!/usr/bin/env bash
# Uma requisição por URL de probe/urls.txt, sem navegador. Saída: tabela Markdown.
set -uo pipefail
UA='Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
cd "$(dirname "$0")"
echo "| loja | url | http | bytes | título | bloqueio | preço |"
echo "|---|---|---|---|---|---|---|"
while read -r loja url; do
  body=$(mktemp)
  code=$(curl -sL --compressed -m 30 -A "$UA" -H 'Accept-Language: pt-BR,pt;q=0.9' -o "$body" -w '%{http_code}' "$url" || echo erro)
  bytes=$(wc -c <"$body" | tr -d ' ')
  title=$(grep -o -i -m1 '<title[^>]*>[^<]*' "$body" | sed 's/<title[^>]*>//' | cut -c1-50)
  block=$(grep -o -i -m1 -E 'cf-chl|captcha|access denied|attention required|just a moment|challenge-platform|px-captcha' "$body" | head -1)
  price=$(grep -c -o -E 'R\$[[:space:]]?[0-9]' "$body" || true)
  echo "| $loja | $url | $code | $bytes | ${title:--} | ${block:-não} | $price |"
  rm -f "$body"
done < urls.txt
echo
echo "| loja | robots.txt | Disallow relevante |"
echo "|---|---|---|"
for host in www.kabum.com.br www.pichau.com.br www.terabyteshop.com.br; do
  r=$(curl -sL -m 20 -A "$UA" "https://$host/robots.txt")
  rules=$(printf '%s' "$r" | grep -i -E '^disallow:.*(busca|search|\?)' | tr -d '\r' | head -4 | paste -sd ' ' -)
  echo "| $host | $( [ -n "$r" ] && echo ok || echo vazio ) | ${rules:--} |"
done
