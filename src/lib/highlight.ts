import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import diff from 'highlight.js/lib/languages/diff';
import { splitHighlighted, trimFinalNewline } from './logic';

// Faqat «Skriptlar» sahifasi import qiladi (öşa sahifaning bölagida): core + ikki til, boşqa tillar yuklanmaydi.
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('diff', diff);

export type CodeLanguage = 'bash' | 'diff';

/** Matnni rang bilan qatorlarga böladi (har qator — tayyor HTML, matn escape qilingan). */
export function highlightLines(text: string, language: CodeLanguage): string[] {
  const html = hljs.highlight(trimFinalNewline(text), { language, ignoreIllegals: true }).value;
  return splitHighlighted(html);
}
