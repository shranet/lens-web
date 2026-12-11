import type { DbConf, Rows, Target } from './types';

// Sahifalardan ajratilgan sof mantiq (unit testlar şularni tekşiradi).

export type ApplyStatus = 'ok' | 'not_applied' | 'changed' | 'n/a';

/**
 * Target uçun db-read.conf holati: conf bor va xatosiz bólsa, qóllangan sha commit qilingan conf sha si bilan
 * teng bólişi kerak; aks holda admin «Qóllaş» bosişi kerak.
 */
export function applyStatus(target: Pick<Target, 'applied_sha'>, conf: Pick<DbConf, 'present' | 'error' | 'sha'>): ApplyStatus {
  if (!conf.present || conf.error) return 'n/a';
  if (!target.applied_sha) return 'not_applied';
  return target.applied_sha === conf.sha ? 'ok' : 'changed';
}

export function needsApply(target: Pick<Target, 'applied_sha'>, conf: Pick<DbConf, 'present' | 'error' | 'sha'>): boolean {
  const s = applyStatus(target, conf);
  return s === 'not_applied' || s === 'changed';
}

export interface SchemaColumn {
  name: string;
  typ: string;
  nullable: string;
  def: string;
  cmt: string;
}

export interface SchemaObject {
  obj: string;
  tur: string;
  columns: SchemaColumn[];
}

/** Sxema qatorlarini (tur, obj, name, typ, nullable, def, cmt) obyekt bo'yiça guruhlaydi; tartib — kelgan tartib. */
export function groupSchema(data: Rows): SchemaObject[] {
  const idx = (name: string) => data.columns.indexOf(name);
  const iTur = idx('tur');
  const iObj = idx('obj');
  const iName = idx('name');
  const iTyp = idx('typ');
  const iNull = idx('nullable');
  const iDef = idx('def');
  const iCmt = idx('cmt');
  const at = (row: string[], i: number) => (i >= 0 ? (row[i] ?? '') : '');
  const byObj = new Map<string, SchemaObject>();
  for (const row of data.rows) {
    const obj = at(row, iObj);
    let entry = byObj.get(obj);
    if (!entry) {
      entry = { obj, tur: at(row, iTur), columns: [] };
      byObj.set(obj, entry);
    }
    const name = at(row, iName);
    if (name) {
      entry.columns.push({ name, typ: at(row, iTyp), nullable: at(row, iNull), def: at(row, iDef), cmt: at(row, iCmt) });
    }
  }
  return Array.from(byObj.values());
}

/** Qidiriş: obyekt nomi yoki ustun nomi bo'yiça (katta-kiçik harf farqsiz). */
export function filterSchema(objs: SchemaObject[], q: string): SchemaObject[] {
  const s = q.trim().toLowerCase();
  if (!s) return objs;
  const out: SchemaObject[] = [];
  for (const o of objs) {
    if (o.obj.toLowerCase().includes(s)) out.push(o);
    else {
      const cols = o.columns.filter((c) => c.name.toLowerCase().includes(s));
      if (cols.length) out.push({ ...o, columns: cols });
    }
  }
  return out;
}

/** Claude Code uçun tayyor .mcp.json matni. */
export function mcpJson(origin: string, token: string): string {
  const cfg = { mcpServers: { lens: { type: 'http', url: `${origin}/mcp`, headers: { Authorization: `Bearer ${token}` } } } };
  return JSON.stringify(cfg, null, 2);
}

export function sshCommand(host: string, port: number | undefined): string {
  return port ? `ssh -p ${port} root@${host}` : `ssh root@${host}`;
}

/** Ctrl+Enter yoki ⌘+Enter. */
export function isRunShortcut(e: { key: string; ctrlKey: boolean; metaKey: boolean }): boolean {
  return e.key === 'Enter' && (e.ctrlKey || e.metaKey);
}

const chunkErrorPattern =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk|ChunkLoadError|Unable to preload CSS|Failed to fetch/i;

/** Sahifa bólagi (dinamik import) yuklanmadi. */
export function isChunkError(err: unknown): boolean {
  return err instanceof Error && chunkErrorPattern.test(`${err.name} ${err.message}`);
}

/** Sana-vaqtni qisqa kórinişda (mahalliy vaqt). Bóş/notóǵri — "—". */
export function fmtTime(v: string | null | undefined): string {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const shortSha = (s: string | null | undefined) => (s ? s.slice(0, 12) : '—');

export const logSources = ['overview', 'app', 'nginx-access', 'nginx-error', 'postgres', 'pg-stats', 'redis'] as const;
export const sinceOptions = ['1m', '5m', '15m', '30m', '1h', '3h', '6h', '12h', '24h'];

export function clampLines(n: number | string): number {
  const v = typeof n === 'number' ? n : parseInt(n, 10);
  if (!Number.isFinite(v)) return 200;
  return Math.min(1000, Math.max(1, Math.round(v)));
}

/** Audit tafsiloti (backend JSON obyekt yuboradi): `kalit=qiymat` qatori; ichki obyekt/massiv — JSON. */
export function fmtDetail(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return JSON.stringify(v);
  return Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `${k}=${x !== null && typeof x === 'object' ? JSON.stringify(x) : String(x)}`)
    .join(' ');
}
