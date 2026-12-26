import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconArrowLeft, IconRefresh } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { emptyDraft, type Draft } from '@/diff/CommitBar';
import { commitFilesQuery, CommitScreen, RepoList, RepoScreen } from '@/diff/FileList';
import { FileScreen } from '@/diff/FileScreen';
import '@/diff/diff.css';
import { get, seg } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { GitFile, GitRepo } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

// Git diff, commit va push: dev konteyner va VS Code siz. Repolar → özgargan fayllar yoki commitlar → (commit fayllari) →
// yonma-yon diff. Tanlov URL da (?repo&tab&commit&path): telefonning «orqaga» tugmasi bir qadam qaytaradi.

const COMMITS = 'commits';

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
  const repoName = params.get('repo') ?? '';
  const commits = params.get('tab') === COMMITS;
  const sha = params.get('commit') ?? '';
  const path = params.get('path') ?? '';

  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const q = useQuery({ queryKey: ['git', folder], queryFn: () => get<{ repos: GitRepo[] }>(`/projects/${seg(folder)}/git`) });
  const commitFiles = useQuery({ ...commitFilesQuery(folder, repoName, sha), enabled: !!sha });

  useEffect(() => {
    const before = document.title;
    document.title = texts.diff.title(folder);
    document.documentElement.classList.add('diff-page');
    return () => {
      document.title = before;
      document.documentElement.classList.remove('diff-page');
    };
  }, [folder]);

  // Orqaga qaytganda ekran aylantirilgan joyidan oçiladi, oldinga ötganda — boşidan.
  const tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    window.scrollTo(0, tops.current.get(location.search) ?? 0);
  }, [location.search]);

  const url = (p: Record<string, string>) => `?${new URLSearchParams(p).toString()}`;
  const here = { repo: repoName, ...(commits && { tab: COMMITS }), ...(sha && { commit: sha }) };
  const open = (p: Record<string, string>) => {
    tops.current.set(location.search, window.scrollY);
    tops.current.delete(url(p));
    void navigate(url(p), { state: { inside: true } });
  };
  const replace = (p: Record<string, string>) => void navigate(url(p), { replace: true, state: location.state });

  // Havola bilan töğri oçilgan ekranda tarix yöq — URL böyiça bir daraja yuqoriga.
  const back = () => {
    if ((location.state as { inside?: boolean } | null)?.inside) void navigate(-1);
    else if (path) void navigate(url(here), { replace: true });
    else if (sha) void navigate(url({ repo: repoName, tab: COMMITS }), { replace: true });
    else if (repoName) void navigate('.', { replace: true });
    else void navigate(`/p/${seg(folder)}`);
  };

  const source = sha ? commitFiles : q;
  const repo = q.data?.repos.find((r) => r.name === repoName);
  const commit = repo?.commits.find((c) => c.sha === sha);
  const files: GitFile[] = (sha ? commitFiles.data?.files : repo?.files) ?? [];
  const file = files.find((f) => f.path === path);

  if (file) {
    return (
      <FileScreen
        key={`${repoName} ${sha} ${path}`}
        folder={folder}
        selection={{ repo: repoName, commit: sha, file }}
        files={files}
        onBack={back}
        onSelect={(f) => replace({ ...here, path: f.path })}
      />
    );
  }

  const openFile = (f: GitFile) => open({ ...here, path: f.path });
  let body;
  if (source.isPending) body = <PageLoader />;
  else if (source.isError) body = <ErrorAlert error={source.error} onRetry={() => void source.refetch()} />;
  // Fayl özgariş röyxatidan çiqqan (masalan, commit qilingan) yoki repo öçirilgan
  else if (path) body = <Navigate to={url(here)} replace />;
  else if (sha) body = commitFiles.data && <CommitScreen commit={commit} files={commitFiles.data} onFile={openFile} />;
  else if (!repoName) body = <RepoList repos={q.data?.repos ?? []} onOpen={(name) => open({ repo: name })} />;
  else if (!repo) body = <Navigate to="." replace />;
  else {
    body = (
      <RepoScreen
        key={repo.name}
        folder={folder}
        repo={repo}
        commits={commits}
        draft={drafts[repo.name] ?? emptyDraft}
        onDraft={(d) => setDrafts((all) => ({ ...all, [repo.name]: d }))}
        onTab={(tab) => replace(tab ? { repo: repoName, tab: COMMITS } : { repo: repoName })}
        onFile={openFile}
        onCommit={(c) => open({ ...here, commit: c })}
      />
    );
  }

  return (
    <>
      <header className="dv-bar">
        <button type="button" onClick={back} aria-label={texts.diff.back} title={texts.diff.back}>
          <IconArrowLeft />
        </button>
        <span className="dv-title">
          <span>{repoName || texts.diff.title(folder)}</span>
          {repoName && <span className="dl-dir">{sha ? sha.slice(0, 8) : repo?.branch}</span>}
        </span>
        <button type="button" disabled={q.isFetching} onClick={() => void q.refetch()} aria-label={texts.diff.refresh} title={texts.diff.refresh}>
          <IconRefresh />
        </button>
      </header>
      {body}
    </>
  );
}
