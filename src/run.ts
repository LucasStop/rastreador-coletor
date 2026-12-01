import { createClient } from '@supabase/supabase-js';
import { collectRound } from './collector.ts';
import { KabumExtractor } from './extractors/index.ts';
import { createNtfyNotifier } from './notifications/ntfy.ts';
import { createSupabaseRepository } from './storage/supabase.ts';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const client = createClient(
  requireEnv('SUPABASE_URL'),
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const summary = await collectRound({
  repo: createSupabaseRepository(client),
  extractors: [new KabumExtractor()],
  notify: createNtfyNotifier({
    url: requireEnv('NTFY_URL'),
    topic: requireEnv('NTFY_TOPIC'),
    token: process.env.NTFY_TOKEN || undefined,
  }),
  now: () => new Date(),
});

console.log(JSON.stringify({ event: 'round_done', ...summary }));
