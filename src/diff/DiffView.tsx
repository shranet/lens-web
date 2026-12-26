import type { CSSProperties } from 'react';
import { File, MultiFileDiff } from '@pierre/diffs/react';
import type { GitFileContent } from '@/lib/types';
import { IDE_CSS, languageOf, markModified, THEME } from './ide';

// IDE dagi matn ölçamlari: JetBrains Mono 13px / 22px / 0.2px, tab 4, ligaturasiz (diff.css da şrift).
const STYLE = {
  '--diffs-font-family': "'JetBrains Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace",
  '--diffs-font-size': '13px',
  '--diffs-line-height': '22px',
  '--diffs-tab-size': 4,
  '--diffs-font-features': "'liga' 0, 'calt' 0",
  '--diffs-gap-block': '0px',
  letterSpacing: '0.2px',
} as CSSProperties;

const CODE = {
  theme: THEME,
  themeType: 'dark',
  // wasm siz dvigatel
  preferredHighlighter: 'shiki-js',
  overflow: 'wrap',
  disableFileHeader: true,
  unsafeCSS: IDE_CSS,
} as const;

const DIFF = { ...CODE, diffStyle: 'split', diffIndicators: 'none', expandUnchanged: true, lineDiffType: 'word-alt', onPostRender: markModified } as const;

/** Yonma-yon diff; yangi yoki öçirilgan fayl — bitta ustun, fon siz (IDE da ham oddiy fayl bölib oçiladi). */
export default function DiffView({ file }: { file: GitFileContent }) {
  const side = (path: string, contents: string) => ({ name: path, contents, lang: languageOf(path) });
  if (file.status === 'A') return <File file={side(file.path, file.new)} options={CODE} style={STYLE} />;
  if (file.status === 'D') return <File file={side(file.path, file.old)} options={CODE} style={STYLE} />;
  return <MultiFileDiff oldFile={side(file.old_path ?? file.path, file.old)} newFile={side(file.path, file.new)} options={DIFF} style={STYLE} />;
}
