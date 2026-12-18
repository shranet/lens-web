import { Anchor, Badge, Button, Code, Group, Paper, ScrollArea, SimpleGrid, Stack, Tabs, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { get, post, seg } from '@/lib/api';
import { fmtTime } from '@/lib/logic';
import { appendLog, elapsedMs, emptyLog, fmtDuration, logBehind, pythonJobsKey, pythonStatusColor, type LogState } from '@/lib/python';
import { notifyOk } from '@/lib/session';
import type { PythonJobDetail, PythonLogChunk, PythonStream } from '@/lib/types';
import { ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

// Bitta python_run işi: holat, kod, töliq stdout/stderr (yurayotganda har 2 s da davomi), töxtatiş.

const t = texts.python;
const livePoll = 2000;
// logMaxPulls — bitta yangilaşda ketma-ket olinadigan bölaklar (256 KB dan; 5 MB log — 20 ta).
const logMaxPulls = 24;
const logLimitMB: Record<PythonStream, number> = { stdout: 5, stderr: 1 };

export default function PythonJobPage() {
  const id = Number(useParams().id);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['admin-python-job', id],
    queryFn: () => get<PythonJobDetail>(`/admin/python/jobs/${seg(id)}`),
    refetchInterval: (query) => (query.state.data?.status === 'running' ? livePoll : false),
  });
  const kill = useMutation({
    mutationFn: () => post<unknown>(`/admin/python/jobs/${seg(id)}/kill`),
    onSuccess: () => {
      notifyOk(t.killed);
      void qc.invalidateQueries({ queryKey: ['admin-python-job', id] });
      void qc.invalidateQueries({ queryKey: pythonJobsKey });
    },
  });

  if (q.isPending) return <PageLoader />;
  if (q.isError) return <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />;
  const j = q.data;
  const running = j.status === 'running';

  return (
    <Stack maw={1100}>
      <Anchor component={Link} to="/admin/python" size="sm">
        ← {t.back}
      </Anchor>
      <Group justify="space-between">
        <Group gap="sm">
          <Title order={3}>{t.job(j.id)}</Title>
          <Badge variant="light" color={pythonStatusColor[j.status]}>
            {t.statuses[j.status] ?? j.status}
          </Badge>
        </Group>
        {running && (
          <Button
            color="red"
            loading={kill.isPending}
            onClick={() =>
              confirmAction({ title: t.killTitle, text: t.killConfirm(j.id, j.user_login), label: t.kill, danger: true, onConfirm: () => kill.mutate() })
            }
          >
            {t.kill}
          </Button>
        )}
      </Group>

      <Paper withBorder p="md">
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
          <Field label={texts.admin.folder} value={j.folder} />
          <Field label={texts.admin.user} value={j.user_login} mono />
          <Field label={t.mode} value={j.mode} mono />
          <Field label={t.duration} value={running ? fmtDuration(elapsedMs(j.created_at, q.dataUpdatedAt)) : fmtDuration(j.duration_ms)} />
          <Field label={t.started} value={fmtTime(j.created_at)} />
          <Field label={t.finished} value={j.finished_at ? fmtTime(j.finished_at) : texts.common.none} />
          <Field label={t.exitCode} value={j.exit_code == null ? texts.common.none : String(j.exit_code)} />
          <Field label={`${t.queries} / ${t.rows}`} value={running ? texts.common.none : `${j.queries} / ${j.rows}`} />
          {j.stopped_by && <Field label={t.stoppedBy} value={j.stopped_by} mono />}
        </SimpleGrid>
      </Paper>

      <Tabs defaultValue="stdout" keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="stdout">stdout</Tabs.Tab>
          <Tabs.Tab value="stderr">stderr</Tabs.Tab>
          <Tabs.Tab value="code">{t.code}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="stdout" pt="sm">
          {j.has_log ? <LogView id={j.id} stream="stdout" running={running} /> : <Text c="dimmed">{t.noLog}</Text>}
        </Tabs.Panel>
        <Tabs.Panel value="stderr" pt="sm">
          {j.has_log ? <LogView id={j.id} stream="stderr" running={running} /> : <Text c="dimmed">{t.noLog}</Text>}
        </Tabs.Panel>
        <Tabs.Panel value="code" pt="sm">
          <ScrollArea.Autosize mah="70vh">
            <Code block className="log-box">
              {j.code}
            </Code>
          </ScrollArea.Autosize>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="sm" ff={mono ? 'monospace' : undefined}>
        {value}
      </Text>
    </div>
  );
}

/** Log: birinçi oçilişda hammasi (bölaklab), keyin iş yurayotgan bölsa har 2 s da davomi; iş tugagaç oxirgi marta. */
function LogView({ id, stream, running }: { id: number; stream: PythonStream; running: boolean }) {
  const [log, setLog] = useState<LogState>(emptyLog);
  const [error, setError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const state = useRef<LogState>(emptyLog);
  const busy = useRef(false);

  const pull = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      for (let i = 0; i < logMaxPulls; i++) {
        const offset = state.current.next;
        const c = await get<PythonLogChunk>(`/admin/python/jobs/${seg(id)}/log?stream=${stream}&offset=${offset}`);
        state.current = appendLog(state.current, offset, c);
        if (!logBehind(state.current)) break;
      }
      setLog(state.current);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      busy.current = false;
      setLoaded(true);
    }
  }, [id, stream]);

  useEffect(() => {
    void pull();
    if (!running) return;
    const timer = window.setInterval(() => void pull(), livePoll);
    return () => window.clearInterval(timer);
  }, [pull, running]);

  if (!loaded) return <Text c="dimmed">{t.logLoading}</Text>;
  return (
    <Stack gap="xs">
      {error != null && <ErrorAlert error={error} onRetry={() => void pull()} />}
      {running && (
        <Text size="xs" c="dimmed">
          {t.logLive}
        </Text>
      )}
      {log.truncated && (
        <Text size="xs" c="orange">
          {t.logTruncated(logLimitMB[stream])}
        </Text>
      )}
      <ScrollArea.Autosize mah="70vh">
        <Code block className="log-box">
          {log.text || t.logEmpty}
        </Code>
      </ScrollArea.Autosize>
    </Stack>
  );
}
