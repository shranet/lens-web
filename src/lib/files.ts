import { ApiError, postBlob, seg } from './api';
import { texts } from '@/texts';

// Proyekt fayllari: yöllar, hajm, bölaklab yuklaş (backend: /api/projects/{folder}/files/*).

/** Bitta bölak: PVDS sörov çegarasidan (100 MB) va backenddagi 16 MiB dan kiçik. */
export const CHUNK = 8 << 20;

/** "a/b" + "c" → "a/b/c"; ildiz — "". */
export function joinPath(dir: string, name: string): string {
  return dir ? `${dir}/${name}` : name;
}

/** "a/b/c" → "a/b"; "a" → "". */
export function parentPath(p: string): string {
  const i = p.lastIndexOf('/');
  return i < 0 ? '' : p.slice(0, i);
}

/** URL dagi path: ortiqça "/" lar olib taşlanadi. */
export function cleanDir(p: string | null): string {
  return (p ?? '').split('/').filter(Boolean).join('/');
}

/** Breadcrumb: [{name, path}] (ildiz alohida). */
export function crumbs(dir: string): { name: string; path: string }[] {
  const parts = dir ? dir.split('/') : [];
  return parts.map((name, i) => ({ name, path: parts.slice(0, i + 1).join('/') }));
}

export function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1 << 20) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  if (n < 1 << 30) return `${(n / (1 << 20)).toFixed(n < 10 << 20 ? 1 : 0)} MB`;
  return `${(n / (1 << 30)).toFixed(1)} GB`;
}

/** Nom tekşiruvi (backend bilan bir xil asosiy qoidalar; qolganini backend aytadi). Xato matni yoki null. */
export function nameError(name: string): string | null {
  if (!name) return texts.files.nameEmpty;
  if (name.startsWith('.')) return texts.files.nameDot;
  if (name.trim() !== name) return texts.files.nameSpace;
  if (/[/\\]/.test(name)) return texts.files.nameSlash;
  return null;
}

const viewable = /\.(png|jpe?g|gif|webp|pdf|txt|md|csv|json|log|ya?ml|xml|sql)$/i;

/** Brauzerda oçsa böladimi (rasm, PDF, matn; qolgani — yuklab oliş). */
export const canView = (name: string) => viewable.test(name);

export function rawUrl(folder: string, path: string, view: boolean): string {
  const q = new URLSearchParams({ path });
  if (view) q.set('view', '1');
  return `/api/projects/${seg(folder)}/files/raw?${q.toString()}`;
}

export interface UploadResult {
  done: boolean;
  received: number;
  path?: string;
}

export type SendChunk = (path: string, chunk: Blob) => Promise<UploadResult>;

/** Faylni bölaklab yuklaş; onProgress — yuklangan bayt. Oxirida saqlangan yöl (band nomda "(1)"). */
export async function uploadFile(
  folder: string,
  path: string,
  file: Blob,
  onProgress: (sent: number) => void,
  send: SendChunk = (p, chunk) => postBlob<UploadResult>(p, chunk),
): Promise<string> {
  const total = file.size;
  if (total === 0) throw new ApiError(400, 'empty', texts.files.emptyFile);
  let offset = 0;
  for (;;) {
    const chunk = file.slice(offset, Math.min(offset + CHUNK, total));
    const q = new URLSearchParams({ path, offset: String(offset), total: String(total) });
    const r = await send(`/projects/${seg(folder)}/files/upload?${q.toString()}`, chunk);
    offset = r.received;
    onProgress(offset);
    if (r.done) return r.path ?? path;
    if (offset >= total) throw new ApiError(500, 'upload', texts.files.uploadBroken);
  }
}
