import { Alert, Badge, Button, Group, Paper, ScrollArea, Stack, Text } from '@mantine/core';
import { IconExternalLink, IconPlayerPlay, IconPlayerStop, IconRefreshAlert } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, post, seg } from '@/lib/api';
import { fmtTime } from '@/lib/logic';
import type { DevInfo, DevState, ProjectDetail } from '@/lib/types';
import { CopyBlock, ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

const stateColor: Record<DevState, string> = { none: 'gray', building: 'blue', stopped: 'gray', running: 'green', error: 'red' };

export function DevTab({ project }: { project: ProjectDetail }) {
  const folder = project.folder;
  const qc = useQueryClient();
  const key = ['dev', folder];
  const q = useQuery({
    queryKey: key,
    queryFn: () => get<DevInfo>(`/projects/${seg(folder)}/dev`),
    enabled: project.devbox.present,
    // Yiǵilayotganda har 3 s da holat va log.
    refetchInterval: (query) => (query.state.data?.state === 'building' ? 3000 : false),
  });
  const action = useMutation({
    mutationFn: (a: 'start' | 'stop' | 'reset') => post<unknown>(`/projects/${seg(folder)}/dev/${a}`),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });

  if (!project.devbox.present) return <Alert color="yellow">{texts.dev.noDevbox}</Alert>;
  if (q.isPending) return <PageLoader />;
  if (q.isError) return <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />;
  const d = q.data;
  const busy = action.isPending;
  const canStart = d.state === 'none' || d.state === 'stopped' || d.state === 'error';

  return (
    <Stack>
      {project.devbox.error && (
        <Alert color="red" title={texts.dev.devboxError}>
          <Text size="sm" className="mono-box">
            {project.devbox.error}
          </Text>
        </Alert>
      )}
      <Paper withBorder p="sm">
        <Group justify="space-between">
          <Group gap="xs">
            <Text size="sm">{texts.dev.state}:</Text>
            <Badge color={stateColor[d.state] ?? 'gray'} variant="light">
              {texts.dev.states[d.state] ?? d.state}
            </Badge>
            {d.started_at && (
              <Text size="sm" c="dimmed">
                {texts.dev.startedAt}: {fmtTime(d.started_at)}
              </Text>
            )}
          </Group>
          <Group gap="xs">
            {canStart && (
              <Button
                size="xs"
                leftSection={<IconPlayerPlay size={16} />}
                loading={busy && action.variables === 'start'}
                disabled={busy || !!project.devbox.error}
                onClick={() => action.mutate('start')}
              >
                {texts.dev.start}
              </Button>
            )}
            {(d.state === 'running' || d.state === 'building') && (
              <Button
                size="xs"
                variant="light"
                color="gray"
                leftSection={<IconPlayerStop size={16} />}
                loading={busy && action.variables === 'stop'}
                disabled={busy}
                onClick={() => action.mutate('stop')}
              >
                {texts.dev.stop}
              </Button>
            )}
            {d.state !== 'none' && (
              <Button
                size="xs"
                variant="light"
                color="red"
                leftSection={<IconRefreshAlert size={16} />}
                loading={busy && action.variables === 'reset'}
                disabled={busy}
                onClick={() =>
                  confirmAction({
                    title: texts.dev.resetTitle,
                    text: texts.dev.resetConfirm,
                    label: texts.dev.reset,
                    danger: true,
                    onConfirm: () => action.mutate('reset'),
                  })
                }
              >
                {texts.dev.reset}
              </Button>
            )}
          </Group>
        </Group>
      </Paper>

      {d.state === 'building' && <Alert color="blue">{texts.dev.building}</Alert>}
      {d.error && <Alert color="red">{d.error}</Alert>}

      {d.state === 'running' && (
        <Paper withBorder p="sm">
          <Stack gap="sm">
            {(d.ide_url || d.ide_workspace_url) && (
              <Group gap="sm">
                {d.ide_url && (
                  <Button component="a" href={d.ide_url} target="_blank" rel="noopener noreferrer" leftSection={<IconExternalLink size={16} />}>
                    {texts.dev.ide}
                  </Button>
                )}
                {d.ide_workspace_url && (
                  <Button
                    component="a"
                    href={d.ide_workspace_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="light"
                    leftSection={<IconExternalLink size={16} />}
                  >
                    {texts.dev.ideWorkspace}
                  </Button>
                )}
              </Group>
            )}
            <Text size="sm" c="dimmed">
              {texts.dev.workspaceHint}
            </Text>
            {d.git_key && (
              <>
                <CopyBlock label={texts.dev.gitKey} value={d.git_key} />
                <Text size="xs" c="dimmed">
                  {texts.dev.gitKeyHint}
                </Text>
              </>
            )}
            {d.stop_at && (
              <Text size="xs" c="dimmed">
                {texts.dev.autoStop(fmtTime(d.stop_at))}
              </Text>
            )}
          </Stack>
        </Paper>
      )}

      {d.log_tail && (
        <Paper withBorder>
          <Text fw={600} size="sm" px="sm" py={6}>
            {texts.dev.log}
          </Text>
          <ScrollArea.Autosize mah={360} type="auto">
            <pre className="log-box">{d.log_tail}</pre>
          </ScrollArea.Autosize>
        </Paper>
      )}
    </Stack>
  );
}
