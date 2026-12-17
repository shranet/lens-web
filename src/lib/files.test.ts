import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import { CHUNK, canView, hasFiles, isTyping, pastedName, cleanDir, crumbs, fmtSize, joinPath, nameError, parentPath, rawUrl, uploadFile, type SendChunk } from './files';

describe('yöllar', () => {
  it('join, parent, clean, crumbs', () => {
    expect(joinPath('', 'a.txt')).toBe('a.txt');
    expect(joinPath('docs/2026', 'a.txt')).toBe('docs/2026/a.txt');
    expect(parentPath('docs/2026')).toBe('docs');
    expect(parentPath('docs')).toBe('');
    expect(cleanDir('/docs//2026/')).toBe('docs/2026');
    expect(cleanDir(null)).toBe('');
    expect(crumbs('a/b')).toEqual([
      { name: 'a', path: 'a' },
      { name: 'b', path: 'a/b' },
    ]);
    expect(crumbs('')).toEqual([]);
  });
  it('hajm, nom, havola', () => {
    expect(fmtSize(512)).toBe('512 B');
    expect(fmtSize(1536)).toBe('1.5 KB');
    expect(fmtSize(5 << 20)).toBe('5.0 MB');
    expect(fmtSize(3 * 2 ** 30)).toBe('3.0 GB');
    expect(nameError('tz.pdf')).toBeNull();
    for (const bad of ['', '.env', ' a', 'a/b', 'a\\b']) expect(nameError(bad)).not.toBeNull();
    expect(canView('Rasm.PNG')).toBe(true);
    expect(canView('narx.xlsx')).toBe(false);
    expect(rawUrl('ruvex-shop', 'docs/a b.pdf', true)).toBe('/api/projects/ruvex-shop/files/raw?path=docs%2Fa+b.pdf&view=1');
  });
});

describe('buferdan va sudrab', () => {
  const now = new Date(2026, 11, 17, 15, 30, 7);
  it('skrinşot nomi', () => {
    expect(pastedName('image.png', 'image/png', now)).toBe('rasm-2026-12-17-153007.png');
    expect(pastedName('', 'image/jpeg', now, 1)).toBe('rasm-2026-12-17-153007-2.jpg');
    expect(pastedName('', 'application/octet-stream', now)).toBe('fayl-2026-12-17-153007');
    expect(pastedName('TZ v2.pdf', 'application/pdf', now)).toBe('TZ v2.pdf');
  });
  it('fayl sudralyaptimi, fokus matnda', () => {
    expect(hasFiles({ types: ['Files'] } as unknown as DataTransfer)).toBe(true);
    expect(hasFiles({ types: ['text/plain'] } as unknown as DataTransfer)).toBe(false);
    expect(hasFiles(null)).toBe(false);
    expect(isTyping({ tagName: 'INPUT' } as Element)).toBe(true);
    expect(isTyping({ tagName: 'DIV', isContentEditable: true } as unknown as Element)).toBe(true);
    expect(isTyping({ tagName: 'BUTTON' } as Element)).toBe(false);
    expect(isTyping(null)).toBe(false);
  });
});

describe('uploadFile', () => {
  it('bölaklab yuboradi, oxirida saqlangan yöl', async () => {
    const file = new Blob([new Uint8Array(CHUNK + 10)]);
    const calls: string[] = [];
    const send: SendChunk = vi.fn(async (path: string, chunk: Blob) => {
      calls.push(path);
      const offset = Number(new URL(path, 'http://x').searchParams.get('offset'));
      return offset + chunk.size < file.size
        ? { done: false, received: offset + chunk.size }
        : { done: true, received: file.size, path: 'docs/a (1).bin' };
    });
    const progress: number[] = [];
    const path = await uploadFile('ruvex-shop', 'docs/a.bin', file, (n) => progress.push(n), send);
    expect(path).toBe('docs/a (1).bin');
    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatch(/^\/projects\/ruvex-shop\/files\/upload\?path=docs%2Fa\.bin&offset=0&total=/);
    expect(calls[1]).toContain(`offset=${CHUNK}`);
    expect(progress).toEqual([CHUNK, CHUNK + 10]);
  });

  it('server xatosi va böş fayl', async () => {
    const send: SendChunk = vi.fn(async () => {
      throw new ApiError(415, 'type_blocked', 'Bu tur qabul qilinmaydi');
    });
    await expect(uploadFile('p', 'x.doc', new Blob(['a']), () => {}, send)).rejects.toThrow('Bu tur qabul qilinmaydi');
    await expect(uploadFile('p', 'x.txt', new Blob([]), () => {}, send)).rejects.toBeInstanceOf(ApiError);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
