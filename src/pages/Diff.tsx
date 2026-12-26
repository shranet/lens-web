import { useEffect, useLayoutEffect, useRef } from 'react';
import { IconArrowLeft, IconRefresh } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { commitFilesQuery, FileList, type Selection } from '@/diff/FileList';
import { FileScreen } from '@/diff/FileScreen';
import '@/diff/diff.css';
import { get, seg } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { GitFile, GitRepo } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

// Git diff (faqat öqiş): dev konteyner va VS Code siz. Avval fayllar röyxati, fayl bosilsa — yonma-yon diff.
// Tanlangan fayl URL da (?repo&commit&path): telefonning «orqaga» tugmasi röyxatga qaytaradi.

export default function Diff() {
  const { folder = '' } = useParams();
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <PageLoader />;
  if (me.isError) return <ErrorAlert error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return <DiffPage key={folder} folder={folder} />;
}

function DiffPage({ folder }: { folder: string }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const repo = params.get('repo') ?? '';
  const commit = params.get('commit') ?? '';
  const path = params.get('path') ?? '';

  const q = useQuery({ queryKey: ['git', folder], queryFn: () => get<{ repos: GitRepo[] }>(`/projects/${seg(folder)}/git`) });
  const commitFiles = useQuery({ ...commitFilesQuery(folder, repo, commit), enabled: !!(path && commit) });

  useEffect(() => {
    const before = document.title;
    document.title = texts.diff.title(folder);
    document.documentElement.classList.add('diff-page');
    return () => {
      document.title = before;
      document.documentElement.classList.remove('diff-page');
    };
  }, [folder]);

  // Röyxat fayl oçiq payt yaşirinadi (oçilgan commitlar saqlanadi), qaytişda aylantirilgan joyi tiklanadi.
  const listTop = useRef(0);
  useLayoutEffect(() => {
    window.scrollTo(0, path ? 0 : listTop.current);
  }, [path, repo, commit]);

  const url = (s: Selection) => `?${new URLSearchParams({ repo: s.repo, commit: s.commit, path: s.file.path }).toString()}`;
  const open = (s: Selection) => {
    listTop.current = window.scrollY;
    void navigate(url(s), { state: { fromList: true } });
  };
  const fromList = !!(location.state as { fromList?: boolean } | null)?.fromList;
  const back = () => void (fromList ? navigate(-1) : navigate('.', { replace: true }));

  const source = commit ? commitFiles : q;
  const files: GitFile[] = (commit ? commitFiles.data?.files : q.data?.repos.find((r) => r.name === repo)?.files) ?? [];
  const file = files.find((f) => f.path === path);

  return (
    <>
      {path &&
        (file ? (
          <FileScreen
            key={`${repo} ${commit} ${path}`}
            folder={folder}
            selection={{ repo, commit, file }}
            files={files}
            onBack={back}
            onSelect={(f) => void navigate(url({ repo, commit, file: f }), { replace: true, state: location.state })}
          />
        ) : source.isPending ? (
          <PageLoader />
        ) : source.isError ? (
          <ErrorAlert error={source.error} onRetry={() => void source.refetch()} />
        ) : (
          // Fayl özgariş röyxatidan çiqqan (masalan, commit qilingan)
          <Navigate to="." replace />
        ))}
      <div hidden={!!path}>
        <header className="dv-bar">
          <Link to={`/p/${seg(folder)}`} aria-label={texts.diff.back} title={texts.diff.back}>
            <IconArrowLeft />
          </Link>
          <span className="dv-title">{texts.diff.title(folder)}</span>
          <button type="button" disabled={q.isFetching} onClick={() => void q.refetch()} aria-label={texts.diff.refresh} title={texts.diff.refresh}>
            <IconRefresh />
          </button>
        </header>
        {q.isPending ? (
          <PageLoader />
        ) : q.isError ? (
          <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <FileList folder={folder} repos={q.data.repos} onOpen={open} />
        )}
      </div>
    </>
  );
}
