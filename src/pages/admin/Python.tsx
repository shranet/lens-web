import { Anchor, Badge, Button, Group, Paper, ScrollArea, Select, Stack, Table, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { del, get, post, seg } from '@/lib/api';
import { fmtTime } from '@/lib/logic';
import { elapsedMs, fmtDuration, fmtHours, fmtLimit, pythonJobsKey, pythonStatusColor } from '@/lib/python';
import { notifyOk } from '@/lib/session';
import type { ProjectListItem, PythonGrant, PythonJob, PythonModes } from '@/lib/types';
import { ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

// Admin «Python işlari»: rejimlar (kodda qatʼiy), ruxsatlar (proyekt + rejim + muddat), işlar röyxati.

const t = texts.python;
const grantsKey = ['admin-python-grants'];

export default function AdminPythonPage() {
  return (
    <Stack maw={1100}>
      <Title order={3}>{t.title}</Title>
      <Text size="sm" c="dimmed">
        {t.intro}
      </Text>
      <Grants />
      <Jobs />
    </Stack>
  );
}

function Grants() {
  const qc = useQueryClient();
  const modes = useQuery({ queryKey: ['admin-python-modes'], queryFn: () => get<PythonModes>('/admin/python/modes') });
  const grants = useQuery({ queryKey: grantsKey, queryFn: () => get<PythonGrant[]>('/admin/python/grants'), refetchInterval: 60_000 });
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => get<ProjectListItem[]>('/projects') });
  const [folder, setFolder] = useState<string | null>(null);
  const [mode, setMode] = useState<string | null>(null);
  const [hours, setHours] = useState<string | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: grantsKey });
    void qc.invalidateQueries({ queryKey: pythonJobsKey });
  };
  const add = useMutation({
    mutationFn: () => post<unknown>('/admin/python/grants', { folder, mode, hours: Number(hours) }),
    onSuccess: () => {
      notifyOk(texts.common.saved);
      setFolder(null);
      refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (id: number) => del<unknown>(`/admin/python/grants/${seg(id)}`),
    onSuccess: () => {
      notifyOk(texts.common.deleted);
      refresh();
    },
  });

  if (modes.isPending || grants.isPending) return <PageLoader />;
  if (modes.isError) return <ErrorAlert error={modes.error} onRetry={() => void modes.refetch()} />;
  if (grants.isError) return <ErrorAlert error={grants.error} onRetry={() => void grants.refetch()} />;
  const longModes = modes.data.modes.filter((m) => m.needs_grant).map((m) => m.name);

  return (
    <>
      <Paper withBorder p="md">
        <Title order={5} mb="sm">
          {t.modes}
        </Title>
        <ScrollArea type="auto">
          <Table fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t.mode}</Table.Th>
                <Table.Th>{t.limit}</Table.Th>
                <Table.Th>{t.memory}</Table.Th>
                <Table.Th>{t.queries}</Table.Th>
                <Table.Th>{t.total}</Table.Th>
                <Table.Th>{t.statement}</Table.Th>
                <Table.Th>{t.access}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {modes.data.modes.map((m) => (
                <Table.Tr key={m.name}>
                  <Table.Td ff="monospace">{m.name}</Table.Td>
                  <Table.Td>{fmtLimit(m.timeout_s)}</Table.Td>
                  <Table.Td>{m.memory.toUpperCase()}B</Table.Td>
                  <Table.Td>{m.max_queries}</Table.Td>
                  <Table.Td>{m.max_total_mb} MB</Table.Td>
                  <Table.Td>{fmtLimit(m.statement_s)}</Table.Td>
                  <Table.Td>
                    <Badge size="sm" variant="light" color={m.needs_grant ? 'orange' : 'green'}>
                      {m.needs_grant ? t.byGrant : t.always}
                    </Badge>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      </Paper>

      <Paper withBorder p="md">
        <Title order={5} mb="sm">
          {t.grants}
        </Title>
        <Group align="flex-end" mb="xs" wrap="wrap">
          <Select
            label={t.grantProject}
            data={(projects.data ?? []).map((p) => p.folder)}
            value={folder}
            onChange={setFolder}
            searchable
            w={240}
          />
          <Select label={t.grantMode} data={longModes} value={mode} onChange={setMode} w={140} />
          <Select
            label={t.grantHours}
            data={modes.data.grant_hours.map((h) => ({ value: String(h), label: fmtHours(h) }))}
            value={hours}
            onChange={setHours}
            w={140}
          />
          <Button onClick={() => add.mutate()} loading={add.isPending} disabled={!folder || !mode || !hours}>
            {t.grantAdd}
          </Button>
        </Group>
        <Text size="xs" c="dimmed" mb="sm">
          {t.grantReplaces}
        </Text>
        {grants.data.length === 0 ? (
          <Text c="dimmed" size="sm">
            {t.grantNone}
          </Text>
        ) : (
          <ScrollArea type="auto">
            <Table striped fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t.grantProject}</Table.Th>
                  <Table.Th>{t.grantMode}</Table.Th>
                  <Table.Th>{t.grantUntil}</Table.Th>
                  <Table.Th>{t.grantBy}</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {grants.data.map((g) => (
                  <Table.Tr key={g.id}>
                    <Table.Td>{g.folder}</Table.Td>
                    <Table.Td ff="monospace">{g.mode}</Table.Td>
                    <Table.Td style={{ whiteSpace: 'nowrap' }}>{fmtTime(g.expires_at)}</Table.Td>
                    <Table.Td ff="monospace">{g.granted_by || texts.common.none}</Table.Td>
                    <Table.Td>
                      <Button
                        size="xs"
                        color="red"
                        variant="light"
                        loading={revoke.isPending && revoke.variables === g.id}
                        onClick={() =>
                          confirmAction({
                            title: t.revokeTitle,
                            text: t.revokeConfirm(g.folder, g.mode),
                            label: t.revoke,
                            danger: true,
                            onConfirm: () => revoke.mutate(g.id),
                          })
                        }
                      >
                        {t.revoke}
                      </Button>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        )}
      </Paper>
    </>
  );
}

function Jobs() {
  const q = useQuery({
    queryKey: pythonJobsKey,
    queryFn: () => get<PythonJob[]>('/admin/python/jobs'),
    // Yurayotgan iş bölsa tezroq yangilanadi.
    refetchInterval: (query) => (query.state.data?.some((j) => j.status === 'running') ? 3000 : 30_000),
  });
  const now = q.dataUpdatedAt;

  return (
    <Paper withBorder p="md">
      <Group justify="space-between" mb="sm">
        <div>
          <Title order={5}>{t.jobs}</Title>
          <Text size="xs" c="dimmed">
            {t.jobsHint}
          </Text>
        </div>
        <Button size="xs" variant="subtle" onClick={() => void q.refetch()} loading={q.isFetching}>
          {texts.common.refresh}
        </Button>
      </Group>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <Text c="dimmed">{texts.admin.emptyList}</Text>
      ) : (
        <ScrollArea type="auto">
          <Table striped highlightOnHover fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>#</Table.Th>
                <Table.Th>{t.started}</Table.Th>
                <Table.Th>{texts.admin.user}</Table.Th>
                <Table.Th>{texts.admin.folder}</Table.Th>
                <Table.Th>{t.mode}</Table.Th>
                <Table.Th>{t.status}</Table.Th>
                <Table.Th>{t.duration}</Table.Th>
                <Table.Th>{t.queries}</Table.Th>
                <Table.Th>{t.rows}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {q.data.map((j) => (
                <Table.Tr key={j.id}>
                  <Table.Td>
                    <Anchor component={Link} to={`/admin/python/${seg(j.id)}`} size="sm">
                      #{j.id}
                    </Anchor>
                  </Table.Td>
                  <Table.Td style={{ whiteSpace: 'nowrap' }}>{fmtTime(j.created_at)}</Table.Td>
                  <Table.Td ff="monospace">{j.user_login}</Table.Td>
                  <Table.Td>{j.folder}</Table.Td>
                  <Table.Td ff="monospace">{j.mode}</Table.Td>
                  <Table.Td>
                    <Badge size="sm" variant="light" color={pythonStatusColor[j.status]} title={j.stopped_by ? `${t.stoppedBy}: ${j.stopped_by}` : undefined}>
                      {t.statuses[j.status] ?? j.status}
                    </Badge>
                  </Table.Td>
                  <Table.Td style={{ whiteSpace: 'nowrap' }}>
                    {j.status === 'running' ? fmtDuration(elapsedMs(j.created_at, now)) : fmtDuration(j.duration_ms)}
                  </Table.Td>
                  <Table.Td>{j.status === 'running' ? texts.common.none : j.queries}</Table.Td>
                  <Table.Td>{j.status === 'running' ? texts.common.none : j.rows}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
    </Paper>
  );
}
