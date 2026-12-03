import { get, put } from '@vercel/blob';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildInitialState, formatServerDateTime } from './seedData';
import type { AppState } from './types';

const BLOB_PATH = 'nutricare/app_state.json';
const LOCAL_FALLBACK_PATH = path.join(os.tmpdir(), 'nutricare_vercel_state.json');

function hasBlobCredentials(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID),
  );
}

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

export function appendAudit(state: AppState, actor: string, action: string, detail = ''): void {
  state.audit_log.unshift({
    id: newId('aud'),
    at: formatServerDateTime(),
    actor,
    action,
    detail,
  });
  if (state.audit_log.length > 500) {
    state.audit_log = state.audit_log.slice(0, 500);
  }
}

export async function loadState(): Promise<AppState> {
  if (hasBlobCredentials()) {
    try {
      const result = await get(BLOB_PATH, { access: 'private', useCache: false });
      if (result && result.statusCode === 200 && result.stream) {
        const text = await new Response(result.stream).text();
        const parsed = JSON.parse(text) as AppState;
        if (parsed && (parsed.schema_version ?? 0) >= 4) {
          return parsed;
        }
      }
    } catch {
      // Fall through to seed & save if blob not yet created or schema outdated
    }
    const seeded = buildInitialState();
    await saveState(seeded);
    return seeded;
  }

  // Local / non-Blob fallback (e.g. `next dev` / `next start` without Blob env)
  try {
    if (fs.existsSync(LOCAL_FALLBACK_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FALLBACK_PATH, 'utf8')) as AppState;
      if (parsed && (parsed.schema_version ?? 0) >= 4) {
        return parsed;
      }
    }
  } catch {
    // Re-seed below
  }
  const seeded = buildInitialState();
  await saveState(seeded);
  return seeded;
}

export async function saveState(state: AppState): Promise<void> {
  const payload = JSON.stringify(state);
  if (hasBlobCredentials()) {
    await put(BLOB_PATH, payload, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 60,
    });
    return;
  }

  const dir = path.dirname(LOCAL_FALLBACK_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(LOCAL_FALLBACK_PATH, payload, 'utf8');
}
