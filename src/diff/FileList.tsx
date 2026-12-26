import { IconChevronRight } from '@tabler/icons-react';
import { CommitBar, type Draft } from '@/diff/CommitBar';
import { get, seg } from '@/lib/api';
import type { GitCommit, GitCommitFiles, GitFile, GitRepo } from '@/lib/types';
import { ago, fmtTime } from '@/lib/logic';
import { texts } from '@/texts';

/** Tanlangan fayl: qaysi repo, qaysi commit (böş — commit qilinmagan özgariş) va fayl. */
export interface Selection {
  repo: string;
  commit: string;
  file: GitFile;
}

export const commitFilesQuery = (folder: string, repo: string, commit: string) => ({
  queryKey: ['git', folder, repo, commit],
  queryFn: () => get<GitCommitFiles>(`/projects/${seg(folder)}/git/commit?${new URLSearchParams({ repo, commit }).toString()}`),
  // Commit özgarmaydi
  staleTime: Infinity,
});

interface FilesProps {
  files: GitFile[];
  truncated?: boolean;
  empty: string;
  onOpen: (f: GitFile) => void;
  /** Commit uçun tanlaş (faqat commit qilinmagan fayllarda). */
  skipped?: string[];
  onToggle?: (path: string) => void;
}

function Files({ files, truncated, empty, onOpen, skipped, onToggle }: FilesProps) {
  if (!files.length) return <div className="dl-empty">{empty}</div>;
  return (
    <>
      {files.map((f) => {
        const cut = f.path.lastIndexOf('/') + 1;
        return (
          <div key={f.path} className="dl-row">
            {onToggle && (
              <label className="dl-check">
                <input
                  type="checkbox"
                  aria-label={texts.diff.pick(f.path)}
                  checked={!f.hidden && !skipped?.includes(f.path)}
                  disabled={f.hidden}
                  onChange={() => onToggle(f.path)}
                />
              </label>
            )}
            <button type="button" className="dl-file" onClick={() => onOpen(f)}>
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
          </div>
        );
      })}
      {truncated && <div className="dl-empty">{texts.diff.truncated}</div>}
    </>
  );
}

const commitMeta = (c: GitCommit) => `${c.author} · ${fmtTime(new Date(c.time * 1000).toISOString())} · ${ago(c.time)}`;

/** Repo tanlaş: commit qilinmagan özgarişi bori birinçi, keyin oxirgi commiti yangisi. */
export function RepoList({ repos, onOpen }: { repos: GitRepo[]; onOpen: (repo: string) => void }) {
  if (!repos.length) return <div className="dl-empty">{texts.diff.noRepos}</div>;
  const last = (r: GitRepo) => r.commits[0]?.time ?? 0;
  const sorted = [...repos].sort((a, b) => Number(!!b.files.length) - Number(!!a.files.length) || last(b) - last(a));
  return (
    <div className="dl">
      {sorted.map((r) => (
        <button key={r.name} type="button" className="dl-repo" onClick={() => onOpen(r.name)}>
          <span className="dl-path">
            <span className="dl-name">
              <b>{r.name}</b> <span className="dl-dir">{r.branch || texts.diff.detached}</span>
            </span>
            {r.commits[0] ? (
              <>
                <span>{r.commits[0].subject}</span>
                <span className="dl-dir">{commitMeta(r.commits[0])}</span>
              </>
            ) : (
              <span className="dl-dir">{r.error ?? texts.diff.noCommits}</span>
            )}
            {r.files.length > 0 && <span className="dl-changed">{texts.diff.changedFiles(r.files.length)}</span>}
            {r.unpushed > 0 && <span className="dl-changed">{texts.diff.unpushed(r.unpushed)}</span>}
          </span>
          <IconChevronRight className="dl-arrow" />
        </button>
      ))}
    </div>
  );
}

/** Bitta repo: hozirgi (commit qilinmagan) fayllar yoki commitlar. */
export function RepoScreen({
  folder,
  repo,
  commits,
  draft,
  onDraft,
  onTab,
  onFile,
  onCommit,
}: {
  folder: string;
  repo: GitRepo;
  commits: boolean;
  draft: Draft;
  onDraft: (d: Draft) => void;
  onTab: (commits: boolean) => void;
  onFile: (f: GitFile) => void;
  onCommit: (sha: string) => void;
}) {
  if (repo.error) return <div className="dl-error">{repo.error}</div>;
  const toggle = (path: string) => {
    const skipped = draft.skipped.includes(path) ? draft.skipped.filter((p) => p !== path) : [...draft.skipped, path];
    onDraft({ ...draft, skipped });
  };
  return (
    <div className="dl">
      <div className="dl-tabs">
        <button type="button" aria-pressed={!commits} onClick={() => onTab(false)}>
          {texts.diff.changed} · {repo.files.length}
        </button>
        <button type="button" aria-pressed={commits} onClick={() => onTab(true)}>
          {texts.diff.commits}
        </button>
      </div>
      {!commits && (
        <>
          <Files
            files={repo.files}
            truncated={repo.truncated}
            empty={texts.diff.clean}
            onOpen={onFile}
            skipped={draft.skipped}
            onToggle={toggle}
          />
          <CommitBar folder={folder} repo={repo} draft={draft} onDraft={onDraft} />
        </>
      )}
      {commits && !repo.commits.length && <div className="dl-empty">{texts.diff.noCommits}</div>}
      {commits &&
        repo.commits.map((c) => (
          <button key={c.sha} type="button" className="dl-commit" onClick={() => onCommit(c.sha)}>
            <span className="dl-path">
              <span>{c.subject}</span>
              <span className="dl-dir">{commitMeta(c)}</span>
            </span>
            <IconChevronRight className="dl-arrow" />
          </button>
        ))}
    </div>
  );
}

/** Bitta commit: sarlavhasi va undagi fayllar. */
export function CommitScreen({ commit, files, onFile }: { commit?: GitCommit; files: GitCommitFiles; onFile: (f: GitFile) => void }) {
  return (
    <div className="dl">
      {commit && (
        <div className="dl-head">
          <div>{commit.subject}</div>
          <div className="dl-dir">
            {commitMeta(commit)} · {texts.diff.files(files.files.length)}
          </div>
        </div>
      )}
      <Files files={files.files} truncated={files.truncated} empty={texts.diff.noFiles} onOpen={onFile} />
    </div>
  );
}
