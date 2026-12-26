import { registerCustomLanguage, registerCustomTheme, type SupportedLanguages } from '@pierre/diffs';

// Diff çizişi — @pierre/diffs (Shiki: VS Code ning TextMate grammatikalari, til bölagi fayl turiga qarab yuklanadi).
// Bu yerda faqat slens IDE siga moslaş: mavzu, IDE dagi grammatikalar va ranglar (manba — lens-backend
// internal/devspec/ide: theme-islands.json, theme-dark.json, *.tmLanguage.json, diff-colors.js).

export const THEME = 'islands-dark';
registerCustomTheme(THEME, async () => (await import('./theme.json')).default as never);

type Grammar = Parameters<typeof registerCustomLanguage>[1];
// Fayldagi nom («Kotlin») kutubxona kutgan kiçik harfli nomga almaştiriladi.
const register = (name: string, extensions: string[], load: () => Promise<{ default: object }>) =>
  registerCustomLanguage(name, (async () => ({ default: [{ ...(await load()).default, name }] })) as unknown as Grammar, extensions);
register('kotlin', ['kt', 'kts'], () => import('./grammars/kotlin.tmLanguage.json'));
register('toml', ['toml'], () => import('./grammars/toml.tmLanguage.json'));
register('proguard', ['pro'], () => import('./grammars/proguard.tmLanguage.json'));

registerCustomLanguage('jinja-html', async () => (await import('shiki/langs')).bundledLanguages.jinja());

/** IDE dagi files.associations: templates/ dagi HTML — Jinja. Qolgani — kutubxona özi (kengaytma böyiça). */
export function languageOf(path: string): SupportedLanguages | undefined {
  if (/(^|\/)templates\/.*\.html$/.test(path) || /\.(jinja2?|j2)$/.test(path)) return 'jinja-html';
  if (/(^|\/)Dockerfile[^/]*$/.test(path)) return 'dockerfile';
  return undefined;
}

// IDE ranglari: özgargan qator — kök (özgargan sözlar töqroq), sof qöşilgan — yaşil, sof öçirilgan — kulrang.
export const IDE_CSS = `
[data-column-number] { min-width: 4ch; color: #4b5059; }
[data-content-buffer], [data-gutter-buffer] { background: transparent; }
[data-line-type='change-addition'] { background-color: #294436; }
[data-line-type='change-deletion'] { background-color: #484a4a; }
[data-line-type^='change'][data-modified] { background-color: #25323e; }
[data-column-number][data-line-type^='change'] { color: #a1a3ab; }
[data-line] [data-diff-span] { background-color: #385570; border-radius: 0; }
[data-diff-type='split'] [data-additions] [data-gutter] { border-left-color: #323438; }
`;

/** Söz darajasida farqi bor qator va uning ikkinçi tomondagi jufti — «özgargan» (matni va raqami belgilanadi). */
export function markModified(host: HTMLElement) {
  // data-line-index: "<umumiy qator>,<yonma-yon qator>" — juftlarda ikkinçisi bir xil.
  const row = (el: Element) => el.getAttribute('data-line-index')?.split(',')[1];
  const lines = Array.from(host.shadowRoot?.querySelectorAll('[data-line-index][data-line-type^="change"]') ?? []);
  const modified = new Set(lines.filter((el) => el.querySelector('[data-diff-span]')).map(row));
  lines.forEach((el) => el.toggleAttribute('data-modified', modified.has(row(el))));
}
