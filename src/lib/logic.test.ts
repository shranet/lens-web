import { describe, expect, it } from 'vitest';
import { highlightLines } from './highlight';
import {
  ago,
  parseLineHash,
  scriptTab,
  splitHighlighted,
  trimFinalNewline,
  lineDiff,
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
  isAllowedRedirect,
  isRunShortcut,
  mcpAddCommand,
  parseAuthorize,
  needsApply,
  scriptsProblems,
  serverState,
  validateServer,
} from './logic';

describe('applyStatus', () => {
  const conf = { present: true, error: '', sha: 'abc' };
  it('qöllanmagan, özgargan, qöllangan', () => {
    expect(applyStatus({ applied_sha: null }, conf)).toBe('not_applied');
    expect(applyStatus({ applied_sha: 'old' }, conf)).toBe('changed');
    expect(applyStatus({ applied_sha: 'abc' }, conf)).toBe('ok');
  });
  it('conf yöq yoki xatoli — qöllaş kerak emas', () => {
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
  it('obyekt böyiça guruhlaydi', () => {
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
  it('mcpAddCommand', () => {
    expect(mcpAddCommand('https://long.uz')).toBe('claude mcp add --transport http slens https://long.uz/mcp');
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
  it('obyekt, içki qiymat, oddiy', () => {
    expect(fmtDetail({ via: 'web', ip: '1.2.3.4' })).toBe('via=web ip=1.2.3.4');
    expect(fmtDetail({ q: { a: 1 }, n: null })).toBe('q={"a":1} n=null');
    expect(fmtDetail(null)).toBe('');
    expect(fmtDetail('matn')).toBe('matn');
    expect(fmtDetail([1, 2])).toBe('[1,2]');
  });
});

describe('skript köriş', () => {
  it('parseLineHash', () => {
    expect(parseLineHash('#L12')).toBe(12);
    expect(parseLineHash('#L1')).toBe(1);
    expect(parseLineHash('#L0')).toBeNull();
    expect(parseLineHash('#L012')).toBeNull();
    expect(parseLineHash('#l12')).toBeNull();
    expect(parseLineHash('#L12-L14')).toBeNull();
    expect(parseLineHash('')).toBeNull();
    expect(parseLineHash('#L99999999')).toBeNull();
  });
  it('scriptTab', () => {
    const differs = { installed: 'a', reference: 'b', diff: '-b\n+a' };
    expect(scriptTab(null, differs)).toBe('diff');
    expect(scriptTab('installed', differs)).toBe('installed');
    expect(scriptTab('xyz', differs)).toBe('diff');
    const missing = { installed: null, reference: 'b', diff: '' };
    expect(scriptTab(null, missing)).toBe('reference');
    expect(scriptTab('installed', missing)).toBe('reference');
    expect(scriptTab('diff', missing)).toBe('reference');
    expect(scriptTab(null, { installed: 'a', reference: 'a', diff: '' })).toBe('installed');
    expect(scriptTab(null, { installed: 'a', reference: null, diff: '' })).toBe('installed');
  });
  it('splitHighlighted', () => {
    expect(splitHighlighted('a\nb')).toEqual(['a', 'b']);
    expect(splitHighlighted('')).toEqual(['']);
    expect(splitHighlighted('<span class="hljs-string">"x\ny"</span> z')).toEqual([
      '<span class="hljs-string">"x</span>',
      '<span class="hljs-string">y"</span> z',
    ]);
    expect(splitHighlighted('<span class="a"><span class="b">1\n2</span>3\n4</span>')).toEqual([
      '<span class="a"><span class="b">1</span></span>',
      '<span class="a"><span class="b">2</span>3</span>',
      '<span class="a">4</span>',
    ]);
    expect(splitHighlighted('a &lt; b\n\nc')).toEqual(['a &lt; b', '', 'c']);
    expect(splitHighlighted('x</span>y')).toEqual(['xy']);
  });
  it('lineDiff', () => {
    expect(lineDiff('db a\nhide a public.u.p\n', 'db a\nhide a public.u.t\nview a public.v\n')).toEqual([
      { op: ' ', text: 'db a' },
      { op: '-', text: 'hide a public.u.p' },
      { op: '+', text: 'hide a public.u.t' },
      { op: '+', text: 'view a public.v' },
    ]);
    expect(lineDiff('', 'db a\n')).toEqual([{ op: '+', text: 'db a' }]);
    expect(lineDiff('db a\n', '')).toEqual([{ op: '-', text: 'db a' }]);
    expect(lineDiff('x\n', 'x\n')).toEqual([{ op: ' ', text: 'x' }]);
  });
  it('trimFinalNewline', () => {
    expect(trimFinalNewline('a\nb\n')).toBe('a\nb');
    expect(trimFinalNewline('a\n\n')).toBe('a\n');
    expect(trimFinalNewline('a')).toBe('a');
  });
});

describe('highlightLines', () => {
  const plain = (html: string) =>
    html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
  it('bash: qatorlar soni va matni özgarmaydi (heredoc, köp qatorli satr)', () => {
    const src = '#!/bin/bash\nset -eu\ncat <<EOF\na < b && "c"\nEOF\nx="1\n2" # izoh\n\necho "$x" \'q\'\n';
    const lines = highlightLines(src, 'bash');
    expect(lines.map(plain)).toEqual(src.slice(0, -1).split('\n'));
    expect(lines[0]).toContain('hljs-meta');
    expect(lines.every((l) => (l.match(/<span/g) ?? []).length === (l.match(/<\/span>/g) ?? []).length)).toBe(true);
  });
  it('diff', () => {
    const lines = highlightLines('--- a\n+++ b\n@@ -1 +1 @@\n-x\n+<y>\n', 'diff');
    expect(lines).toHaveLength(5);
    expect(lines[3]).toContain('hljs-deletion');
    expect(lines[4]).toContain('hljs-addition');
    expect(lines[4]).toContain('&lt;y&gt;');
  });
});

describe('OAuth rozilik', () => {
  const full =
    '?response_type=code&client_id=slensc_abc&redirect_uri=http%3A%2F%2Flocalhost%3A5555%2Fcallback&code_challenge=x' +
    '&code_challenge_method=S256&state=s%20t&scope=mcp&resource=https%3A%2F%2Flong.uz%2Fmcp';
  it('parseAuthorize: hamma parametr', () => {
    const { params, missing } = parseAuthorize(full);
    expect(missing).toEqual([]);
    expect(params).toEqual({
      response_type: 'code',
      client_id: 'slensc_abc',
      redirect_uri: 'http://localhost:5555/callback',
      code_challenge: 'x',
      code_challenge_method: 'S256',
      state: 's t',
      scope: 'mcp',
      resource: 'https://long.uz/mcp',
    });
  });
  it('parseAuthorize: yöq majburiylar, ixtiyoriylar böş', () => {
    const { params, missing } = parseAuthorize('?client_id=a&client_id=b&foo=1');
    expect(params.client_id).toBe('a');
    expect(params.state).toBe('');
    expect('foo' in params).toBe(false);
    expect(missing).toEqual(['response_type', 'redirect_uri', 'code_challenge', 'code_challenge_method']);
  });
  it('isAllowedRedirect', () => {
    expect(isAllowedRedirect('https://claude.ai/api/mcp/auth_callback?code=x&state=y')).toBe(true);
    expect(isAllowedRedirect('https://claude.com/api/mcp/auth_callback?code=x')).toBe(true);
    expect(isAllowedRedirect('https://claude.ai/api/mcp/auth_callback/x?code=x')).toBe(false);
    expect(isAllowedRedirect('https://claude.ai.evil.example/api/mcp/auth_callback')).toBe(false);
    expect(isAllowedRedirect('https://u@claude.ai/api/mcp/auth_callback')).toBe(false);
    expect(isAllowedRedirect('http://claude.ai/api/mcp/auth_callback')).toBe(false);
    expect(isAllowedRedirect('http://localhost:5555/callback?code=x&state=y')).toBe(true);
    expect(isAllowedRedirect('http://127.0.0.1:1/cb')).toBe(true);
    expect(isAllowedRedirect('http://[::1]:8080/cb')).toBe(true);
    expect(isAllowedRedirect('https://localhost/cb')).toBe(false);
    expect(isAllowedRedirect('http://localhost.evil.example/cb')).toBe(false);
    expect(isAllowedRedirect('http://user@localhost/cb')).toBe(false);
    expect(isAllowedRedirect('javascript:alert(1)')).toBe(false);
    expect(isAllowedRedirect('/relative')).toBe(false);
  });
});

describe('ago', () => {
  it('eng katta birlikda, pastga yaxlitlab', () => {
    const now = 1_800_000_000;
    expect(ago(now - 59, now)).toBe('hozirgina');
    expect(ago(now + 100, now)).toBe('hozirgina');
    expect(ago(now - 60, now)).toBe('1 daqiqa oldin');
    expect(ago(now - 3 * 3600 - 5, now)).toBe('3 soat oldin');
    expect(ago(now - 29 * 86400, now)).toBe('29 kun oldin');
    expect(ago(now - 70 * 86400, now)).toBe('2 oy oldin');
    expect(ago(now - 800 * 86400, now)).toBe('2 yil oldin');
  });
});
