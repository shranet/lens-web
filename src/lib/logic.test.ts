import { describe, expect, it } from 'vitest';
import { applyStatus, clampLines, fmtDetail, filterSchema, groupSchema, isChunkError, isRunShortcut, mcpJson, needsApply, sshCommand } from './logic';

describe('applyStatus', () => {
  const conf = { present: true, error: '', sha: 'abc' };
  it('qóllanmagan, ózgargan, qóllangan', () => {
    expect(applyStatus({ applied_sha: null }, conf)).toBe('not_applied');
    expect(applyStatus({ applied_sha: 'old' }, conf)).toBe('changed');
    expect(applyStatus({ applied_sha: 'abc' }, conf)).toBe('ok');
  });
  it('conf yóq yoki xatoli — qóllaş kerak emas', () => {
    expect(needsApply({ applied_sha: null }, { ...conf, present: false })).toBe(false);
    expect(needsApply({ applied_sha: 'old' }, { ...conf, error: 'bad line' })).toBe(false);
    expect(needsApply({ applied_sha: 'old' }, conf)).toBe(true);
  });
});

describe('groupSchema', () => {
  const data = {
    columns: ['tur', 'obj', 'name', 'typ', 'nullable', 'def', 'cmt'],
    rows: [
      ['table', 'public.users', 'id', 'bigint', 'NO', '', ''],
      ['table', 'public.users', 'login', 'text', 'NO', '', 'login'],
      ['view', 'public.v_daily', 'day', 'date', 'YES', '', ''],
    ],
  };
  it('obyekt bo‘yiça guruhlaydi', () => {
    const g = groupSchema(data);
    expect(g.map((o) => o.obj)).toEqual(['public.users', 'public.v_daily']);
    expect(g[0]?.columns.map((c) => c.name)).toEqual(['id', 'login']);
    expect(g[1]?.tur).toBe('view');
  });
  it('qidiriş — obyekt yoki ustun nomi', () => {
    const g = groupSchema(data);
    expect(filterSchema(g, 'daily').map((o) => o.obj)).toEqual(['public.v_daily']);
    const byCol = filterSchema(g, 'LOGIN');
    expect(byCol).toHaveLength(1);
    expect(byCol[0]?.columns.map((c) => c.name)).toEqual(['login']);
    expect(filterSchema(g, ' ')).toHaveLength(2);
  });
});

describe('yordamçilar', () => {
  it('mcpJson', () => {
    const cfg = JSON.parse(mcpJson('http://ubuntupc:8790', 'slens_x'));
    expect(cfg.mcpServers.lens).toEqual({ type: 'http', url: 'http://ubuntupc:8790/mcp', headers: { Authorization: 'Bearer slens_x' } });
  });
  it('sshCommand', () => {
    expect(sshCommand('100.64.192.72', 22001)).toBe('ssh -p 22001 root@100.64.192.72');
  });
  it('isRunShortcut', () => {
    expect(isRunShortcut({ key: 'Enter', ctrlKey: true, metaKey: false })).toBe(true);
    expect(isRunShortcut({ key: 'Enter', ctrlKey: false, metaKey: true })).toBe(true);
    expect(isRunShortcut({ key: 'Enter', ctrlKey: false, metaKey: false })).toBe(false);
  });
  it('isChunkError', () => {
    expect(isChunkError(new TypeError('Failed to fetch dynamically imported module: /assets/Db-x.js'))).toBe(true);
    expect(isChunkError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkError('x')).toBe(false);
  });
  it('clampLines', () => {
    expect(clampLines(5000)).toBe(1000);
    expect(clampLines(0)).toBe(1);
    expect(clampLines('abc')).toBe(200);
  });
});

describe('fmtDetail', () => {
  it('obyekt, ichki qiymat, oddiy', () => {
    expect(fmtDetail({ via: 'web', ip: '1.2.3.4' })).toBe('via=web ip=1.2.3.4');
    expect(fmtDetail({ q: { a: 1 }, n: null })).toBe('q={"a":1} n=null');
    expect(fmtDetail(null)).toBe('');
    expect(fmtDetail('matn')).toBe('matn');
    expect(fmtDetail([1, 2])).toBe('[1,2]');
  });
});
