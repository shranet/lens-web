import type { DbConf, ProjectServer, Rows, ScriptFile, ServerInput } from './types';

// Sahifalardan ajratilgan sof mantiq (unit testlar şularni tekşiradi).

export type ApplyStatus = 'ok' | 'not_applied' | 'changed' | 'n/a';

type ConfState = Pick<DbConf, 'present' | 'error' | 'sha'>;

/**
 * Conf (db-read/log-read) holati: conf bor va xatosiz bölsa, qöllangan sha commit qilingan conf sha si bilan
 * teng bölişi kerak; aks holda admin «Qöllaş» bosişi kerak.
 */
export function applyStatus(applied: { applied_sha: string | null }, conf: ConfState): ApplyStatus {
  if (!conf.present || conf.error) return 'n/a';
  if (!applied.applied_sha) return 'not_applied';
  return applied.applied_sha === conf.sha ? 'ok' : 'changed';
}

export function needsApply(applied: { applied_sha: string | null }, conf: ConfState): boolean {
  const s = applyStatus(applied, conf);
  return s === 'not_applied' || s === 'changed';
}

export type ServerState = 'none' | 'unverified' | 'ok';

/** Proyekt serveri: biriktirilmagan, host kaliti tasdiqlanmagan yoki tayyor. */
export function serverState(server: Pick<ProjectServer, 'verified'> | null): ServerState {
  if (!server) return 'none';
  return server.verified ? 'ok' : 'unverified';
}

export type DbApplyBlock = 'no_conf' | 'conf_error' | 'no_server' | 'server_unverified' | null;

/** db-read.conf ni qöllab bölmasligi sababi (null — qöllaş mumkin). */
export function dbApplyBlock(conf: Pick<DbConf, 'present' | 'error'>, server: Pick<ProjectServer, 'verified'> | null): DbApplyBlock {
  if (!conf.present) return 'no_conf';
  if (conf.error) return 'conf_error';
  const st = serverState(server);
  if (st === 'none') return 'no_server';
  if (st === 'unverified') return 'server_unverified';
  return null;
}

export const serverNamePattern = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** Qat'iy IPv4 (4 ta 0..255, boşida nol yöq — Go net.ParseIP kabi). */
export function isIPv4(s: string): boolean {
  const parts = s.split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => /^(0|[1-9][0-9]{0,2})$/.test(p) && Number(p) <= 255);
}

export type ServerFormErrors = Partial<Record<'name' | 'host' | 'port', true>>;

/** Server formasi tekşiruvi (backend ham xuddi şunday tekşiradi). */
export function validateServer(v: Pick<ServerInput, 'name' | 'host' | 'port'>): ServerFormErrors {
  const e: ServerFormErrors = {};
  if (!serverNamePattern.test(v.name)) e.name = true;
  if (!isIPv4(v.host.trim())) e.host = true;
  if (!Number.isInteger(v.port) || v.port < 1 || v.port > 65535) e.port = true;
  return e;
}

/** Host yoki port özgarsa — host kaliti va proyektlarning «Qöllangan» holati qayta boşlanadi. */
export function hostKeyResets(old: Pick<ServerInput, 'host' | 'port'>, next: Pick<ServerInput, 'host' | 'port'>): boolean {
  return old.host.trim() !== next.host.trim() || old.port !== next.port;
}

export const hostPort = (host: string, port: number) => `${host}:${port}`;

/** Repodagidan farq qiladigan (ok bölmagan) skriptlar soni; scripts yöq — null. */
export function scriptsProblems<F extends Pick<ScriptFile, 'status'>>(scripts: { files: F[] } | null): number | null {
  if (!scripts) return null;
  return scripts.files.filter((f) => f.status !== 'ok').length;
}

/** `#L12` → 12; boşqa hash (yoki 0) — null. */
export function parseLineHash(hash: string): number | null {
  const m = /^#L([1-9][0-9]{0,6})$/.exec(hash);
  return m ? Number(m[1]) : null;
}

export type ScriptTab = 'installed' | 'reference' | 'diff';

/** Skript sahifasining tabi: ?tab= qiymati (mavjud bölsa), aks holda farq bölsa — farq, keyin örnatilgan, repodagi. */
export function scriptTab(param: string | null, d: { installed: string | null; reference: string | null; diff: string }): ScriptTab {
  const has: Record<ScriptTab, boolean> = { installed: d.installed !== null, reference: d.reference !== null, diff: !!d.diff };
  if ((param === 'installed' || param === 'reference' || param === 'diff') && has[param]) return param;
  if (has.diff) return 'diff';
  return has.installed ? 'installed' : 'reference';
}

/**
 * highlight.js HTML ini qatorlarga böladi: qator oxirida oçiq <span> lar yopiladi va keyingi qatorda qayta oçiladi
 * (köp qatorli satr, heredoc). Matndagi `<` va `&` highlight.js da allaqaçon escape qilingan.
 */
export function splitHighlighted(html: string): string[] {
  const lines: string[] = [];
  const open: string[] = [];
  let cur = '';
  for (const tok of html.match(/<span[^>]*>|<\/span>|\n|[^<\n]+|</g) ?? []) {
    if (tok === '\n') {
      lines.push(cur + '</span>'.repeat(open.length));
      cur = open.join('');
    } else if (tok === '</span>') {
      if (open.length > 0) {
        open.pop();
        cur += tok;
      }
    } else if (tok.startsWith('<span')) {
      open.push(tok);
      cur += tok;
    } else {
      cur += tok;
    }
  }
  lines.push(cur + '</span>'.repeat(open.length));
  return lines;
}

/** Fayl oxiridagi bitta \n — böş qator emas (qator raqamlari `wc -l` bilan bir xil). */
export const trimFinalNewline = (s: string) => (s.endsWith('\n') ? s.slice(0, -1) : s);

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

/** Sxema qatorlarini (tur, obj, name, typ, nullable, def, cmt) obyekt böyiça guruhlaydi; tartib — kelgan tartib. */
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

/** Qidiriş: obyekt nomi yoki ustun nomi böyiça (katta-kiçik harf farqsiz). */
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

/** MCP server nomi Claude Code da (`lens` — boşqa MCP server bilan töqnaşadi). */
export const mcpServerName = 'slens';

/** Asosiy ulaniş (OAuth): şu buyruq, keyin Claude Code da /mcp → slens → Authenticate. */
export function mcpAddCommand(origin: string): string {
  return `claude mcp add --transport http ${mcpServerName} ${origin}/mcp`;
}

/** /authorize sahifasi backend ga öz holiça uzatadigan OAuth parametrlari. */
export const authorizeKeys = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource'] as const;

export type AuthorizeParams = Record<(typeof authorizeKeys)[number], string>;

const requiredAuthorizeKeys = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method'] as const;

/**
 * Rozilik sahifasi parametrlari (?…): majburiylari böş bölsa — `missing` da (sahifa xato körsatadi, backend ga bormaydi).
 * Takroriy parametr — birinçisi (backend /oauth/authorize takrorni allaqaçon rad etgan).
 */
export function parseAuthorize(search: string): { params: AuthorizeParams; missing: string[] } {
  const q = new URLSearchParams(search);
  const params = {} as AuthorizeParams;
  for (const k of authorizeKeys) params[k] = q.get(k) ?? '';
  const missing = requiredAuthorizeKeys.filter((k) => !params[k]);
  return { params, missing };
}

/** Claude connectorlari (claude.ai, Desktop, mobil) callback i — backend dagi webRedirects bilan bir xil. */
export const claudeCallbacks = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'];

/**
 * Backend qaytargan redirect — loopback http (Claude Code ning lokal porti) yoki Claude connector callback i. Boşqa
 * manzilga heç qaçon yuborilmaydi (backend ham tekşiradi; bu — ikkinçi qatlam).
 */
export function isAllowedRedirect(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.username || u.password) return false;
  if (u.protocol === 'https:') return claudeCallbacks.includes(u.origin + u.pathname);
  return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
}

/** Ctrl+Enter yoki ⌘+Enter. */
export function isRunShortcut(e: { key: string; ctrlKey: boolean; metaKey: boolean }): boolean {
  return e.key === 'Enter' && (e.ctrlKey || e.metaKey);
}

const chunkErrorPattern =
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk|ChunkLoadError|Unable to preload CSS|Failed to fetch/i;

/** Sahifa bölagi (dinamik import) yuklanmadi. */
export function isChunkError(err: unknown): boolean {
  return err instanceof Error && chunkErrorPattern.test(`${err.name} ${err.message}`);
}

/** Sana-vaqtni qisqa körinişda (mahalliy vaqt). Böş/notöğri — "—". */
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

/** Audit tafsiloti (backend JSON obyekt yuboradi): `kalit=qiymat` qatori; içki obyekt/massiv — JSON. */
export function fmtDetail(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'object') return String(v);
  if (Array.isArray(v)) return JSON.stringify(v);
  return Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `${k}=${x !== null && typeof x === 'object' ? JSON.stringify(x) : String(x)}`)
    .join(' ');
}

export type DiffOp = ' ' | '+' | '-';
export interface DiffLine {
  op: DiffOp;
  text: string;
}

/** lineDiff jadvali çegarasi (qatorlar köpaytmasi): undan katta fayllarda — hammasi öçgan, keyin hammasi qöşilgan. */
const maxDiffCells = 4_000_000;

/** Qatorma-qator diff (eng uzun umumiy ketma-ketlik): eski → yangi. Oxirgi böş qator hisobga olinmaydi. */
export function lineDiff(oldText: string, newText: string): DiffLine[] {
  const split = (t: string) => (t === '' ? [] : trimFinalNewline(t).split('\n'));
  const a = split(oldText);
  const b = split(newText);
  if (a.length * b.length > maxDiffCells) {
    return [...a.map((text) => ({ op: '-' as const, text })), ...b.map((text) => ({ op: '+' as const, text }))];
  }
  // lcs[i * w + j] — a[i..] va b[j..] ning eng uzun umumiy qismi uzunligi (tekis jadval).
  const w = b.length + 1;
  const lcs = new Int32Array((a.length + 1) * w);
  const at = (i: number, j: number) => lcs[i * w + j] ?? 0;
  a.forEach((_, ri) => {
    const i = a.length - 1 - ri;
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i * w + j] = a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  });
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const x = a[i];
    const y = b[j];
    if (x !== undefined && x === y) {
      out.push({ op: ' ', text: x });
      i++;
      j++;
    } else if (x !== undefined && (y === undefined || at(i + 1, j) >= at(i, j + 1))) {
      out.push({ op: '-', text: x });
      i++;
    } else if (y !== undefined) {
      out.push({ op: '+', text: y });
      j++;
    }
  }
  return out;
}

const AGO: [seconds: number, unit: string][] = [
  [365 * 86400, 'yil'],
  [30 * 86400, 'oy'],
  [86400, 'kun'],
  [3600, 'soat'],
  [60, 'daqiqa'],
];

/** «3 soat oldin» — unix vaqtdan (soniya) hozirgaça ötgan vaqt, eng katta birlikda. */
export function ago(time: number, now = Date.now() / 1000): string {
  const passed = now - time;
  const unit = AGO.find(([seconds]) => passed >= seconds);
  return unit ? `${Math.floor(passed / unit[0])} ${unit[1]} oldin` : 'hozirgina';
}
