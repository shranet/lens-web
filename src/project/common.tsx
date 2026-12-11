import { Badge, Button, Code, ScrollArea, Select, Stack, Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconShieldCheck } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post, seg } from '@/lib/api';
import { applyStatus } from '@/lib/logic';
import type { DbConf, LogConf, ProjectDetail, Target } from '@/lib/types';
import { notifyOk } from '@/lib/session';
import { confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

export const projectKey = (folder: string) => ['project', folder] as const;

/** Standart target: «prod», bólmasa birinçisi. */
export function defaultTarget(p: ProjectDetail): string | null {
  const names = p.targets.map((t) => t.name);
  return names.includes('prod') ? 'prod' : (names[0] ?? null);
}

export function TargetSelect({ project, value, onChange }: { project: ProjectDetail; value: string | null; onChange: (v: string) => void }) {
  return (
    <Select
      label={texts.project.target}
      data={project.targets.map((t) => ({ value: t.name, label: `${t.name} (${t.kind})` }))}
      value={value}
      onChange={(v) => v && onChange(v)}
      allowDeselect={false}
      w={200}
    />
  );
}

export function ApplyBadge({ target, conf }: { target: Pick<Target, 'applied_sha'>; conf: Pick<DbConf, 'present' | 'error' | 'sha'> }) {
  const s = applyStatus(target, conf);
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

/** Admin: serverda óqiş ruxsatlarini órnatiş (tasdiq bilan); natija modal da. */
export function ApplyButton({ folder, target }: { folder: string; target: string }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: () => post<{ ok: boolean; output: string }>(`/projects/${seg(folder)}/db/apply`, { target }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: projectKey(folder) });
      modals.open({
        title: r.ok ? texts.project.applyOk : texts.project.applyFailed,
        size: 'xl',
        children: (
          <Stack gap="xs">
            <Text size="sm" c={r.ok ? 'green' : 'red'}>
              {texts.project.applyOutput}
            </Text>
            <ScrollArea.Autosize mah="60vh">
              <Code block className="log-box">
                {r.output || texts.common.none}
              </Code>
            </ScrollArea.Autosize>
          </Stack>
        ),
      });
    },
  });
  return (
    <Button
      size="xs"
      variant="light"
      color="orange"
      leftSection={<IconShieldCheck size={16} />}
      loading={m.isPending}
      onClick={() =>
        confirmAction({ title: `${texts.project.apply}: ${target}`, text: texts.project.applyConfirm(target), label: texts.project.apply, onConfirm: () => m.mutate() })
      }
    >
      {texts.project.apply}
    </Button>
  );
}

/** Admin: git dagi log-read.conf ni tasdiqlaş (kórilgan sha bilan; orada ózgargan bólsa backend 409 qaytaradi). */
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
