import { Alert, Badge, Button, ScrollArea, Stack, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconShieldCheck } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post, seg } from '@/lib/api';
import { applyStatus, dbApplyBlock, lineDiff, serverState } from '@/lib/logic';
import type { DbConf, LogConf, ProjectDetail } from '@/lib/types';
import { notifyOk } from '@/lib/session';
import { confirmAction, openOutputModal } from '@/lib/ui';
import { texts } from '@/texts';

export const projectKey = (folder: string) => ['project', folder] as const;

export function ApplyBadge({ applied, conf }: { applied: { applied_sha: string | null }; conf: Pick<DbConf, 'present' | 'error' | 'sha'> }) {
  const s = applyStatus(applied, conf);
  if (s === 'n/a') return null;
  if (s === 'ok')
    return (
      <Badge color="green" variant="light">
        {texts.project.applied}
      </Badge>
    );
  return (
    <Badge color="orange" variant="light">
      {s === 'not_applied' ? texts.project.notApplied : texts.project.changed}
    </Badge>
  );
}

/** Server biriktirilmagan yoki tasdiqlanmagan bölsa — tuşuntiriş (baza/loglar öqilmaydi). Hammasi joyida — null. */
export function ServerAlert({ project }: { project: ProjectDetail }) {
  const st = serverState(project.server);
  if (st === 'ok') return null;
  if (st === 'none' || !project.server) return <Alert color="yellow">{texts.project.noServerAlert}</Alert>;
  return <Alert color="orange">{texts.project.unverifiedAlert(project.server.name)}</Alert>;
}

/** Admin: proyekt serverida db-read.conf ni örnatiş (körilgan sha bilan, tasdiq bilan); natija modal da. */
export function ApplyButton({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const folder = project.folder;
  const m = useMutation({
    mutationFn: () => post<{ ok: boolean; output: string }>(`/projects/${seg(folder)}/db/apply`, { sha: project.db_conf.sha }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: projectKey(folder) });
      openOutputModal({ title: r.ok ? texts.project.applyOk : texts.project.applyFailed, ok: r.ok, output: r.output });
    },
    onError: () => void qc.invalidateQueries({ queryKey: projectKey(folder) }),
  });
  const block = dbApplyBlock(project.db_conf, project.server);
  const btn = (
    <Button
      size="xs"
      variant="light"
      color="orange"
      leftSection={<IconShieldCheck size={16} />}
      loading={m.isPending}
      disabled={!!block}
      onClick={() =>
        project.server &&
        modals.openConfirmModal({
          title: texts.project.applyTitle,
          size: 'xl',
          children: (
            <Stack gap="xs">
              <Text size="sm">{texts.project.applyConfirm(project.server.name)}</Text>
              <Text size="sm" fw={600}>
                {project.db_conf.applied_text === null ? texts.project.applyDiffFirst : texts.project.applyDiff}
              </Text>
              <ConfDiff before={project.db_conf.applied_text ?? ''} after={project.db_conf.text} />
            </Stack>
          ),
          labels: { confirm: texts.project.apply, cancel: texts.common.cancel },
          onConfirm: () => m.mutate(),
        })
      }
    >
      {texts.project.apply}
    </Button>
  );
  if (!block) return btn;
  return (
    <Tooltip label={texts.project.applyBlocked[block] ?? block} withArrow>
      <span>{btn}</span>
    </Tooltip>
  );
}

/** Admin: git dagi log-read.conf ni tasdiqlaş (körilgan sha bilan; orada özgargan bölsa backend 409 qaytaradi). */
export function LogApplyButton({ folder, conf }: { folder: string; conf: LogConf }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: () => post<{ ok: boolean; project: string }>(`/projects/${seg(folder)}/logs/apply`, { sha: conf.sha }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: projectKey(folder) });
      notifyOk(texts.info.logApplied);
    },
    onError: () => void qc.invalidateQueries({ queryKey: projectKey(folder) }),
  });
  return (
    <Button
      size="xs"
      variant="light"
      color="orange"
      leftSection={<IconShieldCheck size={16} />}
      loading={m.isPending}
      onClick={() =>
        confirmAction({
          title: texts.info.logApplyTitle,
          text: texts.info.logApplyConfirm(conf.project, conf.applied_project),
          label: texts.project.apply,
          onConfirm: () => m.mutate(),
        })
      }
    >
      {texts.project.apply}
    </Button>
  );
}

/** Qöllangan va yangi matn farqi: + qöşilgan, - öçgan qatorlar (özgarmaganlar ham — kontekst uçun). */
function ConfDiff({ before, after }: { before: string; after: string }) {
  const lines = lineDiff(before, after);
  if (!lines.some((l) => l.op !== ' ')) {
    return (
      <Text size="sm" c="dimmed">
        {texts.project.applyNoDiff}
      </Text>
    );
  }
  return (
    <ScrollArea.Autosize mah="50vh" type="auto">
      <pre className="log-box">
        {lines.map((l, i) => (
          <div key={i} className={l.op === '+' ? 'diff-add' : l.op === '-' ? 'diff-del' : undefined}>
            {`${l.op} ${l.text}`}
          </div>
        ))}
      </pre>
    </ScrollArea.Autosize>
  );
}
