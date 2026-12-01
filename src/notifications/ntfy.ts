export interface NtfyMessage {
  title: string;
  body: string;
  click?: string;
}

export type Notify = (message: NtfyMessage) => Promise<void>;

export interface NtfyConfig {
  url: string;
  topic: string;
  token?: string;
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export const formatBrl = (cents: number): string => brl.format(cents / 100);

// Non-ASCII header values are sent as RFC 2047 base64 so ntfy decodes UTF-8.
function encodeHeader(value: string): string {
  return /^[\x20-\x7e]*$/.test(value)
    ? value
    : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}

export function createNtfyNotifier(
  { url, topic, token }: NtfyConfig,
  fetchImpl: typeof fetch = fetch,
): Notify {
  const endpoint = `${url.replace(/\/+$/, '')}/${topic}`;

  return async ({ title, body, click }) => {
    const headers: Record<string, string> = { Title: encodeHeader(title) };
    if (click) headers.Click = click;
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetchImpl(endpoint, { method: 'POST', headers, body });
    } catch {
      // The cause is dropped on purpose: it can echo the endpoint, which holds the topic.
      throw new Error('ntfy request failed');
    }
    if (!response.ok) {
      throw new Error(`ntfy responded HTTP ${response.status}`);
    }
  };
}

export function buildPriceAlert({
  productName,
  priceCents,
  productUrl,
}: {
  productName: string;
  priceCents: number;
  productUrl: string;
}): NtfyMessage {
  return {
    title: `Preço abaixo do alvo: ${productName}`,
    body: `${productName} por ${formatBrl(priceCents)}`,
    click: productUrl,
  };
}

export function buildFailureNotice(
  failed: number,
  errorTypes: Record<string, number>,
): NtfyMessage {
  const breakdown = Object.entries(errorTypes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([type, count]) => `${type} x${count}`)
    .join(', ');

  return {
    title: 'Falha na coleta de preços',
    body: `${failed} produto(s) falharam: ${breakdown}`,
  };
}
