// Abre cada URL de urls.txt num Chromium headless e imprime tabela Markdown.
// CI: chromium do Playwright. Mac: PROBE_CHANNEL=chrome usa o Chrome instalado.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const lines = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => l.split(' '));
const browser = await chromium.launch({ headless: true, channel: process.env.PROBE_CHANNEL || undefined });
const page = await browser.newPage({ locale: 'pt-BR' });
console.log('| loja | url | http | título | bloqueio | preços na página |');
console.log('|---|---|---|---|---|---|');
for (const [loja, url] of lines) {
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(5000);
    const title = (await page.title()).slice(0, 50) || '-';
    const text = await page.evaluate(() => document.body?.innerText ?? '');
    const html = await page.content();
    const block = /cf-chl|captcha|access denied|attention required|just a moment|challenge-platform|px-captcha/i.exec(html)?.[0] ?? 'não';
    const prices = (text.match(/R\$\s?\d/g) ?? []).length;
    console.log(`| ${loja} | ${url} | ${res?.status() ?? '-'} | ${title} | ${block} | ${prices} |`);
  } catch (e) {
    console.log(`| ${loja} | ${url} | erro | ${String(e.message).split('\n')[0].slice(0, 60)} | - | - |`);
  }
}
await browser.close();
