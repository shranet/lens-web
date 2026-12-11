import { describe, expect, it } from 'vitest';
import {
  applyStatus,
  clampLines,
  dbApplyBlock,
  fmtDetail,
  filterSchema,
  groupSchema,
  hostKeyResets,
  hostPort,
  isChunkError,
  isIPv4,
  isRunShortcut,
  mcpJson,
  needsApply,
  scriptsProblems,
  serverState,
  sshCommand,
  validateServer,
} from './logic';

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

describe('server', () => {
  it('serverState', () => {
    expect(serverState(null)).toBe('none');
    expect(serverState({ verified: false })).toBe('unverified');
    expect(serverState({ verified: true })).toBe('ok');
  });
  it('dbApplyBlock — sabablar tartibi', () => {
    const conf = { present: true, error: '' };
    expect(dbApplyBlock({ ...conf, present: false }, null)).toBe('no_conf');
    expect(dbApplyBlock({ ...conf, error: 'bad' }, { verified: true })).toBe('conf_error');
    expect(dbApplyBlock(conf, null)).toBe('no_server');
    expect(dbApplyBlock(conf, { verified: false })).toBe('server_unverified');
    expect(dbApplyBlock(conf, { verified: true })).toBeNull();
  });
  it('isIPv4', () => {
    expect(isIPv4('85.204.79.37')).toBe(true);
    expect(isIPv4('0.0.0.0')).toBe(true);
    expect(isIPv4('256.1.1.1')).toBe(false);
    expect(isIPv4('01.2.3.4')).toBe(false);
    expect(isIPv4('1.2.3')).toBe(false);
    expect(isIPv4('1.2.3.4.5')).toBe(false);
    expect(isIPv4('a.b.c.d')).toBe(false);
    expect(isIPv4('')).toBe(false);
    expect(isIPv4('::1')).toBe(false);
  });
  it('validateServer', () => {
    expect(validateServer({ name: 'prod-1', host: '1.2.3.4', port: 22 })).toEqual({});
    expect(validateServer({ name: '', host: '1.2.3.4', port: 22 })).toEqual({ name: true });
    expect(validateServer({ name: '-prod', host: '1.2.3.4', port: 22 })).toEqual({ name: true });
    expect(validateServer({ name: 'Prod', host: '1.2.3.4', port: 22 })).toEqual({ name: true });
    expect(validateServer({ name: 'a'.repeat(41), host: '1.2.3.4', port: 22 })).toEqual({ name: true });
    expect(validateServer({ name: 'a'.repeat(40), host: '1.2.3.4', port: 22 })).toEqual({});
    expect(validateServer({ name: 'x', host: 'example.uz', port: 0 })).toEqual({ host: true, port: true });
    expect(validateServer({ name: 'x', host: ' 1.2.3.4 ', port: 65536 })).toEqual({ port: true });
    expect(validateServer({ name: 'x', host: '1.2.3.4', port: 22.5 })).toEqual({ port: true });
  });
  it('hostKeyResets', () => {
    const a = { host: '1.2.3.4', port: 22 };
    expect(hostKeyResets(a, { ...a })).toBe(false);
    expect(hostKeyResets(a, { host: ' 1.2.3.4', port: 22 })).toBe(false);
    expect(hostKeyResets(a, { ...a, port: 2022 })).toBe(true);
    expect(hostKeyResets(a, { ...a, host: '1.2.3.5' })).toBe(true);
  });
  it('hostPort, scriptsProblems', () => {
    expect(hostPort('1.2.3.4', 2022)).toBe('1.2.3.4:2022');
    expect(scriptsProblems(null)).toBeNull();
    expect(
      scriptsProblems({
        files: [
          { name: 'a.sh', status: 'ok', diff: '' },
          { name: 'b.sh', status: 'differs', diff: '-x' },
          { name: 'c.sh', status: 'missing', diff: '' },
        ],
      }),
    ).toBe(2);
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
