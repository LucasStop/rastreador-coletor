import { chromium } from 'playwright';
import {
  ExtractionError,
  type ExtractionResult,
  type PriceExtractor,
} from '../domain/index.ts';

const KABUM_HOSTS = new Set(['www.kabum.com.br', 'kabum.com.br']);
const BLOCK_PATTERN =
  /cf-chl|captcha|access denied|attention required|just a moment|challenge-platform|px-captcha/i;
const UNAVAILABLE_PATTERN =
  /produto indispon[íi]vel|avise-me quando chegar|\besgotado\b/i;

export interface KabumExtractorOptions {
  fetchHtml?: (url: string) => Promise<string>;
  timeoutMs?: number;
  headless?: boolean;
  channel?: string;
}

export function validateKabumProductUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch (cause) {
    throw new ExtractionError('INVALID_URL', `Invalid URL: ${rawUrl}`, {
      store: 'kabum',
      url: rawUrl,
      cause,
    });
  }

  if (parsed.protocol !== 'https:' || !KABUM_HOSTS.has(parsed.hostname)) {
    throw new ExtractionError(
      'INVALID_URL',
      `URL must be an https kabum.com.br product URL: ${rawUrl}`,
      { store: 'kabum', url: rawUrl },
    );
  }

  if (!/^\/produto\/[^/]+/.test(parsed.pathname)) {
    throw new ExtractionError(
      'INVALID_URL',
      `URL must point to a /produto/ page: ${rawUrl}`,
      { store: 'kabum', url: rawUrl },
    );
  }

  return parsed.toString();
}

export function parsePriceToCents(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) {
      return null;
    }
    return Math.round(raw * 100);
  }

  if (typeof raw !== 'string') {
    return null;
  }

  const cleaned = raw.replace(/R\$\s*/gi, '').trim();
  if (!cleaned) {
    return null;
  }

  let normalized: string;
  if (
    /^\d{1,3}(?:\.\d{3})*,\d{1,2}$/.test(cleaned) ||
    /^\d+,\d{1,2}$/.test(cleaned)
  ) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    normalized = cleaned;
  } else if (/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(cleaned)) {
    normalized = cleaned.replace(/,/g, '');
  } else {
    return null;
  }

  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  return Math.round(value * 100);
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function isProductType(typeValue: unknown): boolean {
  if (typeof typeValue === 'string') {
    return typeValue === 'Product';
  }
  if (Array.isArray(typeValue)) {
    return typeValue.includes('Product');
  }
  return false;
}

function findProductNodes(
  node: unknown,
  results: Record<string, unknown>[],
): void {
  if (!node || typeof node !== 'object') {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      findProductNodes(item, results);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (isProductType(record['@type'])) {
    results.push(record);
  }
  if (Array.isArray(record['@graph'])) {
    findProductNodes(record['@graph'], results);
  }
}

function parseAvailabilityFlag(raw: unknown): boolean | null {
  if (typeof raw !== 'string') {
    return null;
  }
  if (/InStock|LimitedAvailability|OnlineOnly/i.test(raw)) {
    return true;
  }
  if (/OutOfStock|SoldOut|Discontinued/i.test(raw)) {
    return false;
  }
  return null;
}

interface PartialProductData {
  title: string | null;
  priceCents: number | null;
  available: boolean | null;
}

function extractFromJsonLd(html: string): PartialProductData {
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const products: Record<string, unknown>[] = [];

  for (const match of html.matchAll(scriptRegex)) {
    const rawJson = match[1]?.trim();
    if (!rawJson) {
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(rawJson);
      findProductNodes(parsed, products);
    } catch {
      // Ignore malformed JSON-LD blocks and continue checking remaining blocks.
    }
  }

  for (const product of products) {
    const title =
      typeof product.name === 'string' && product.name.trim()
        ? decodeHtmlEntities(product.name.trim())
        : null;

    const offersRaw = product.offers;
    const offersList = Array.isArray(offersRaw)
      ? offersRaw
      : offersRaw && typeof offersRaw === 'object'
        ? [offersRaw]
        : [];

    let priceCents: number | null = null;
    let available: boolean | null = null;

    for (const entry of offersList) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const offer = entry as Record<string, unknown>;
      const offerAvailability = parseAvailabilityFlag(offer.availability);
      const offerPrice = parsePriceToCents(offer.price ?? offer.lowPrice);

      if (available === null && offerAvailability !== null) {
        available = offerAvailability;
      } else if (offerAvailability === true) {
        available = true;
      }

      if (priceCents === null && offerPrice !== null) {
        priceCents = offerPrice;
      } else if (offerAvailability === true && offerPrice !== null) {
        priceCents = offerPrice;
      }
    }

    if (title !== null || priceCents !== null || available !== null) {
      return { title, priceCents, available };
    }
  }

  return { title: null, priceCents: null, available: null };
}

function extractDomFallback(html: string): PartialProductData {
  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const title = h1Match?.[1] ? stripTags(h1Match[1]) || null : null;

  const pricePatterns = [
    /<[^>]*data-testid=["']price-value["'][^>]*>([\s\S]*?)<\/[^>]+>/i,
    /<h4[^>]*class=["'][^"']*finalPrice[^"']*["'][^>]*>([\s\S]*?)<\/h4>/i,
    /<meta[^>]*property=["']product:price:amount["'][^>]*content=["']([^"']+)["'][^>]*>/i,
  ];

  let priceCents: number | null = null;
  for (const pattern of pricePatterns) {
    const match = pattern.exec(html);
    if (match?.[1]) {
      const parsed = parsePriceToCents(stripTags(match[1]));
      if (parsed !== null) {
        priceCents = parsed;
        break;
      }
    }
  }

  const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(html);
  const visibleText = stripTags(bodyMatch?.[1] ?? html);
  const available = UNAVAILABLE_PATTERN.test(visibleText) ? false : null;

  return { title, priceCents, available };
}

export function parseKabumProductHtml(
  html: string,
  url: string,
): ExtractionResult {
  const jsonLd = extractFromJsonLd(html);
  const dom = extractDomFallback(html);

  const title = jsonLd.title ?? dom.title;
  const priceCents = jsonLd.priceCents ?? dom.priceCents;
  const available =
    jsonLd.available ??
    dom.available ??
    (priceCents !== null && priceCents > 0);

  if (!title) {
    if (BLOCK_PATTERN.test(html)) {
      throw new ExtractionError(
        'BLOCKED',
        `Kabum page blocked by anti-bot challenge: ${url}`,
        { store: 'kabum', url },
      );
    }
    throw new ExtractionError(
      'PARSE_FAILED',
      `Could not extract product title from Kabum page: ${url}`,
      { store: 'kabum', url },
    );
  }

  if (available) {
    if (priceCents === null || priceCents <= 0) {
      if (BLOCK_PATTERN.test(html)) {
        throw new ExtractionError(
          'BLOCKED',
          `Kabum page blocked by anti-bot challenge: ${url}`,
          { store: 'kabum', url },
        );
      }
      throw new ExtractionError(
        'PARSE_FAILED',
        `Could not extract product price from Kabum page: ${url}`,
        { store: 'kabum', url },
      );
    }

    return {
      priceCents,
      title,
      available: true,
    };
  }

  return {
    priceCents: priceCents ?? 0,
    title,
    available: false,
  };
}

export class KabumExtractor implements PriceExtractor {
  readonly store = 'kabum' as const;
  private readonly fetchHtml?: (url: string) => Promise<string>;
  private readonly timeoutMs: number;
  private readonly headless: boolean;
  private readonly channel?: string;

  constructor(options: KabumExtractorOptions = {}) {
    this.fetchHtml = options.fetchHtml;
    this.timeoutMs = options.timeoutMs ?? 45_000;
    this.headless = options.headless ?? true;
    this.channel = options.channel;
  }

  async extract(url: string): Promise<ExtractionResult> {
    const validatedUrl = validateKabumProductUrl(url);
    const html = this.fetchHtml
      ? await this.fetchHtml(validatedUrl)
      : await this.fetchWithPlaywright(validatedUrl);

    return parseKabumProductHtml(html, validatedUrl);
  }

  private async fetchWithPlaywright(url: string): Promise<string> {
    const browser = await chromium.launch({
      headless: this.headless,
      channel: this.channel,
    });

    try {
      const page = await browser.newPage({ locale: 'pt-BR' });
      const response = await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: this.timeoutMs,
      });

      if (!response) {
        throw new ExtractionError(
          'NAVIGATION_FAILED',
          `No response received from Kabum: ${url}`,
          { store: 'kabum', url },
        );
      }

      const status = response.status();
      if (status === 403 || status === 429) {
        throw new ExtractionError(
          'BLOCKED',
          `Kabum returned HTTP ${status}: ${url}`,
          { store: 'kabum', url },
        );
      }
      if (status >= 400) {
        throw new ExtractionError(
          'NAVIGATION_FAILED',
          `Kabum returned HTTP ${status}: ${url}`,
          { store: 'kabum', url },
        );
      }

      await page
        .waitForSelector('h1, script[type="application/ld+json"]', {
          timeout: Math.min(this.timeoutMs, 10_000),
        })
        .catch(() => undefined);

      return await page.content();
    } catch (error) {
      if (error instanceof ExtractionError) {
        throw error;
      }
      throw new ExtractionError(
        'NAVIGATION_FAILED',
        `Failed to load Kabum product page: ${url}`,
        { store: 'kabum', url, cause: error },
      );
    } finally {
      await browser.close();
    }
  }
}
