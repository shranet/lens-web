import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage, post, seg } from '@/lib/api';
import { notifyOk } from '@/lib/session';
import type { GitRepo } from '@/lib/types';
import { texts } from '@/texts';

/** Yozilayotgan commit: fayl diff i oçib-yopilganda ham saqlanadi (Diff sahifasida turadi). */
export interface Draft {
  message: string;
  /** Belgisi olingan fayllar — yangi özgargan fayl özi tanlangan böladi. */
  skipped: string[];
}

export const emptyDraft: Draft = { message: '', skipped: [] };

/** Tanlangan fayllarni commit va branch ni push qiliş. Xatodan keyin ham röyxat yangilanadi (repo özgargan bölişi mumkin). */
export function CommitBar({ folder, repo, draft, onDraft }: { folder: string; repo: GitRepo; draft: Draft; onDraft: (d: Draft) => void }) {
  const queryClient = useQueryClient();
  const url = `/projects/${seg(folder)}/git`;
  const paths = repo.files.filter((f) => !f.hidden && !draft.skipped.includes(f.path)).map((f) => f.path);

  const m = useMutation({
    mutationFn: async ({ commit, push }: { commit: boolean; push: boolean }) => {
      let head = repo.head;
      if (commit) {
        head = (await post<{ head: string }>(`${url}/commit`, { repo: repo.name, head, message: draft.message, paths })).head;
        onDraft({ ...draft, message: '' });
      }
      if (push) await post(`${url}/push`, { repo: repo.name, head });
    },
    meta: { silent: true },
    onSuccess: (_, { push }) => notifyOk(push ? texts.diff.pushed : texts.diff.committed),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['git', folder], exact: true }),
  });

  const ready = !m.isPending && !!paths.length && !!draft.message.trim();
  return (
    <div className="dl-form">
      {repo.files.length > 0 && (
        <>
          <textarea
            rows={2}
            maxLength={2000}
            placeholder={texts.diff.message}
            aria-label={texts.diff.message}
            value={draft.message}
            disabled={m.isPending}
            onChange={(e) => onDraft({ ...draft, message: e.currentTarget.value })}
          />
          <div className="dl-actions">
            <button type="button" disabled={!ready} onClick={() => m.mutate({ commit: true, push: false })}>
              {texts.diff.commit(paths.length)}
            </button>
            {repo.can_push && (
              <button type="button" className="dl-primary" disabled={!ready} onClick={() => m.mutate({ commit: true, push: true })}>
                {texts.diff.commitPush}
              </button>
            )}
          </div>
        </>
      )}
      {repo.can_push && repo.unpushed > 0 && (
        <div className="dl-actions">
          <button type="button" disabled={m.isPending} onClick={() => m.mutate({ commit: false, push: true })}>
            {texts.diff.push(repo.unpushed)}
          </button>
        </div>
      )}
      {m.isPending && <div className="dl-dir">{texts.diff.working}</div>}
      {m.isError && (
        <div className="dl-error" role="alert">
          {errorMessage(m.error)}
        </div>
      )}
    </div>
  );
}
