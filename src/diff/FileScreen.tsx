import { lazy, Suspense, useMemo, useRef, type CSSProperties } from 'react';
import { IconArrowDown, IconArrowLeft, IconArrowUp, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { get, seg } from '@/lib/api';
import type { GitFile, GitFileContent } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';
import { changeTops, columnsFor } from './measure';
import type { Selection } from './FileList';
import { useWideViewport } from './viewport';

// Diff kutubxonasi faqat fayl oçilganda yuklanadi — röyxat uni kutmaydi.
const DiffView = lazy(() => import('./DiffView'));

// Bitta belgi eni: JetBrains Mono 13px (0.6em) + letter-spacing 0.2px; raqam ustuni va çetlar — 10 belgi.
const CHAR = 8;
const GUTTER = 80;

function message(f: GitFileContent): string | null {
  if (f.hidden) return texts.diff.hidden;
  if (f.binary) return texts.diff.binary;
  if (f.too_large) return texts.diff.tooLarge;
  if (f.old === f.new) return texts.diff.same;
  return null;
}

interface Props {
  folder: string;
  selection: Selection;
  /** Şu röyxatdagi hamma fayllar — oldingi/keyingi tugmalari uçun. */
  files: GitFile[];
  onBack: () => void;
  onSelect: (f: GitFile) => void;
}

export function FileScreen({ folder, selection, files, onBack, onSelect }: Props) {
  const { repo, commit, file } = selection;
  const params = new URLSearchParams({ repo, commit, path: file.path, old_path: file.old_path ?? '' }).toString();
  const q = useQuery({
    queryKey: ['git-file', folder, params],
    queryFn: () => get<GitFileContent>(`/projects/${seg(folder)}/git/file?${params}`),
    staleTime: commit ? Infinity : 0,
  });

  const text = q.data ? message(q.data) : null;
  const both = file.status !== 'A' && file.status !== 'D';
  const width = useMemo(() => {
    if (!q.data || message(q.data)) return null;
    return (GUTTER + columnsFor(`${q.data.old}\n${q.data.new}`) * CHAR) * (both ? 2 : 1);
  }, [q.data, both]);

  const scale = useWideViewport(width);
  const bar = useRef<HTMLElement>(null);

  const index = files.findIndex((f) => f.path === file.path);
  const prev = files[index - 1];
  const next = index < 0 ? undefined : files[index + 1];
  const jump = (dir: 1 | -1) => {
    // Özgariş panel ostida, uç qator kontekst bilan turadi.
    const line = (bar.current?.getBoundingClientRect().height ?? 0) + 66;
    const tops = changeTops(document);
    const target = dir > 0 ? tops.find((t) => t > line + 4) : tops.reverse().find((t) => t < line - 4);
    if (target !== undefined) window.scrollBy(0, target - line);
  };
  const jumpable = both && !!q.data && !text;

  return (
    <div className="dv" style={{ '--k': scale } as CSSProperties}>
      <header className="dv-bar" ref={bar}>
        <button type="button" onClick={onBack} aria-label={texts.diff.back} title={texts.diff.back}>
          <IconArrowLeft />
        </button>
        <span className="dv-title">
          <span className={`dl-${file.status}`}>{file.path.slice(file.path.lastIndexOf('/') + 1)}</span>
          <span className="dl-dir">
            {repo}/{file.path.slice(0, file.path.lastIndexOf('/') + 1)}
            {file.status === 'A' && ` · ${texts.diff.added}`}
            {file.status === 'D' && ` · ${texts.diff.deleted}`}
            {commit && ` · ${commit.slice(0, 8)}`}
          </span>
        </span>
        <button type="button" disabled={!jumpable} onClick={() => jump(-1)} aria-label={texts.diff.prevChange} title={texts.diff.prevChange}>
          <IconArrowUp />
        </button>
        <button type="button" disabled={!jumpable} onClick={() => jump(1)} aria-label={texts.diff.nextChange} title={texts.diff.nextChange}>
          <IconArrowDown />
        </button>
        <button type="button" disabled={!prev} onClick={() => prev && onSelect(prev)} aria-label={texts.diff.prevFile} title={texts.diff.prevFile}>
          <IconChevronLeft />
        </button>
        <button type="button" disabled={!next} onClick={() => next && onSelect(next)} aria-label={texts.diff.nextFile} title={texts.diff.nextFile}>
          <IconChevronRight />
        </button>
      </header>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : text ? (
        <div className="dl-empty">{text}</div>
      ) : (
        <Suspense fallback={<PageLoader />}>
          <DiffView file={q.data} />
        </Suspense>
      )}
    </div>
  );
}
