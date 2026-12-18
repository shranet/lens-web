import type { PythonLogChunk, PythonStatus } from './types';

// python_run işlari: vaqt va muddat matni, holat rangi, log bölaklarini birlaştiriş.

/** Panel röyxati keşi (iş töxtatilganda yangilanadi). */
export const pythonJobsKey = ['admin-python-jobs'];

export const pythonStatusColor: Record<PythonStatus, string> = {
  running: 'blue',
  ok: 'green',
  error: 'red',
  timeout: 'orange',
  oom: 'orange',
  killed: 'gray',
  lost: 'gray',
};

/** 700 → "0.7 s", 125000 → "2 daq 5 s", 3 723 000 → "1 soat 2 daq". */
export function fmtDuration(ms: number | null | undefined): string {
  if (ms == null) return '—';
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} soat ${m} daq` : `${m} daq ${s % 60} s`;
}

/** Yurayotgan iş: boşlanganidan beri (now — ms). */
export const elapsedMs = (createdAt: string, now: number) => Math.max(0, now - new Date(createdAt).getTime());

/** Ruxsat muddati: 1 → "1 soat", 24 → "1 kun", 168 → "1 hafta", 720 → "30 kun". */
export function fmtHours(h: number): string {
  if (h % 168 === 0) return `${h / 168} hafta`;
  if (h % 24 === 0) return `${h / 24} kun`;
  return `${h} soat`;
}

/** Rejim vaqti: 120 → "2 daq", 21600 → "6 soat". */
export function fmtLimit(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} soat`;
  if (seconds % 60 === 0) return `${seconds / 60} daq`;
  return `${seconds} s`;
}

export interface LogState {
  text: string;
  next: number;
  size: number;
  truncated: boolean;
}

export const emptyLog: LogState = { text: '', next: 0, size: 0, truncated: false };

/** Yangi bölak faqat kutilgan offset dan bölsa qöşiladi (eski javob kelib qolsa — taşlanadi). */
export function appendLog(s: LogState, offset: number, c: PythonLogChunk): LogState {
  if (offset !== s.next) return s;
  return { text: s.text + c.data, next: c.next, size: c.size, truncated: c.truncated };
}

/** Logning hammasi olinmagan (fayl öşa paytdagidan uzun). */
export const logBehind = (s: LogState) => s.next < s.size;
