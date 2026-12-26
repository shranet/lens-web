import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { get, seg } from '@/lib/api';
import type { GitCommit, GitCommitFiles, GitFile, GitRepo } from '@/lib/types';
import { fmtTime } from '@/lib/logic';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

const DAY = 86400;

/** Tanlangan fayl: qaysi repo, qaysi commit (böş — commit qilinmagan özgariş) va fayl. */
export interface Selection {
  repo: string;
  commit: string;
  file: GitFile;
}
type Open = (s: Selection) => void;

export const commitFilesQuery = (folder: string, repo: string, commit: string) => ({
  queryKey: ['git', folder, repo, commit],
  queryFn: () => get<GitCommitFiles>(`/projects/${seg(folder)}/git/commit?${new URLSearchParams({ repo, commit }).toString()}`),
  // Commit özgarmaydi
  staleTime: Infinity,
});

function Files({ files, truncated, onOpen }: { files: GitFile[]; truncated?: boolean; onOpen: (f: GitFile) => void }) {
  if (!files.length) return <div className="dl-empty">{texts.diff.noFiles}</div>;
  return (
    <>
      {files.map((f) => {
        const cut = f.path.lastIndexOf('/') + 1;
        return (
          <button key={f.path} type="button" className="dl-file" onClick={() => onOpen(f)}>
            <span className={`dl-status dl-${f.status}`}>{f.status}</span>
            <span className="dl-path">
              <span className={`dl-name dl-${f.status}`}>{f.path.slice(cut)}</span>
              <span className="dl-dir">
                {f.path.slice(0, cut)}
                {f.old_path ? ` ← ${f.old_path}` : ''}
              </span>
            </span>
            {f.hidden ? (
              <span className="dl-dir">{texts.diff.hiddenBadge}</span>
            ) : (
              <span className="dl-count">
                {f.add > 0 && <span className="dl-A">+{f.add}</span>} {f.del > 0 && <span className="dl-D">−{f.del}</span>}
              </span>
            )}
          </button>
        );
      })}
      {truncated && <div className="dl-empty">{texts.diff.truncated}</div>}
    </>
  );
}

function CommitItem({ folder, repo, commit, onOpen }: { folder: string; repo: string; commit: GitCommit; onOpen: Open }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({ ...commitFilesQuery(folder, repo, commit.sha), enabled: open });
  return (
    <div>
      <button type="button" className="dl-commit" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="dl-arrow">{open ? '▾' : '▸'}</span>
        <span className="dl-path">
          <span className="dl-name">{commit.subject}</span>
          <span className="dl-dir">
            {commit.sha.slice(0, 8)} · {commit.author} · {fmtTime(new Date(commit.time * 1000).toISOString())}
          </span>
        </span>
      </button>
      {open && (
        <div className="dl-nested">
          {q.isPending ? (
            <PageLoader />
          ) : q.isError ? (
            <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <Files files={q.data.files} truncated={q.data.truncated} onOpen={(file) => onOpen({ repo, commit: commit.sha, file })} />
          )}
        </div>
      )}
    </div>
  );
}

function Repo({ folder, repo, onOpen }: { folder: string; repo: GitRepo; onOpen: Open }) {
  // Yaqinda iş qilingan, lekin commit qilinmagan özgarişi yöq repo — commitlari darhol oçiq.
  const recent = repo.commits[0];
  const [commits, setCommits] = useState(!repo.files.length && !!recent && Date.now() / 1000 - recent.time < DAY);
  return (
    <section className="dl-repo">
      <h2>
        {repo.name} <span className="dl-dir">{repo.branch || texts.diff.detached}</span>
      </h2>
      {repo.error ? (
        <div className="dl-error">{repo.error}</div>
      ) : (
        <>
          {repo.files.length ? (
            <>
              <div className="dl-group">
                {texts.diff.working} · {texts.diff.files(repo.files.length)}
              </div>
              <Files files={repo.files} truncated={repo.truncated} onOpen={(file) => onOpen({ repo: repo.name, commit: '', file })} />
            </>
          ) : (
            <div className="dl-empty">{texts.diff.clean}</div>
          )}
          {repo.commits.length > 0 && (
            <button type="button" className="dl-group" aria-expanded={commits} onClick={() => setCommits(!commits)}>
              {commits ? '▾' : '▸'} {texts.diff.commits} · {repo.commits.length}
            </button>
          )}
          {commits && repo.commits.map((c) => <CommitItem key={c.sha} folder={folder} repo={repo.name} commit={c} onOpen={onOpen} />)}
        </>
      )}
    </section>
  );
}

export function FileList({ folder, repos, onOpen }: { folder: string; repos: GitRepo[]; onOpen: Open }) {
  if (!repos.length) return <div className="dl-empty">{texts.diff.noRepos}</div>;
  return (
    <div className="dl">
      {repos.map((r) => (
        <Repo key={r.name} folder={folder} repo={r} onOpen={onOpen} />
      ))}
    </div>
  );
}
