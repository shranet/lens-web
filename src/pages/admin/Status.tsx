import { useState } from 'react';
import { Alert, Anchor, Badge, Button, Code, Group, Paper, ScrollArea, Stack, Table, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { get } from '@/lib/api';
import { scriptsProblems } from '@/lib/logic';
import type { AdminStatus, ScriptFile, ScriptsStatus } from '@/lib/types';
import { CopyBlock, ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';
import { scriptStatusColor as statusColor } from './scriptStatus';

// Tizim holati: backend agentga ulana oladimi va agentning öz tekşiruvlari (papka, SSH kalit, docker, holat papkasi).
export default function AdminStatusPage() {
  const q = useQuery({ queryKey: ['admin-status'], queryFn: () => get<AdminStatus>('/admin/status'), refetchInterval: 30_000 });
  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={3}>{texts.admin.status}</Title>
        <Button size="xs" variant="subtle" onClick={() => void q.refetch()} loading={q.isFetching}>
          {texts.common.refresh}
        </Button>
      </Group>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Stack>
          {q.data.agent_ok ? (
            <Alert color="green" icon={<IconCheck size={18} />} title={texts.admin.agentLink}>
              {texts.admin.agentOk}
            </Alert>
          ) : (
            <Alert color="red" icon={<IconAlertTriangle size={18} />} title={texts.admin.agentLink}>
              {q.data.agent_error}
            </Alert>
          )}
          {q.data.files_ok ? (
            <Alert color="green" icon={<IconCheck size={18} />} title={texts.admin.filesLink}>
              {texts.admin.filesOk}
            </Alert>
          ) : (
            <Alert color="red" icon={<IconAlertTriangle size={18} />} title={texts.admin.filesLink}>
              {q.data.files_error}
            </Alert>
          )}
          {q.data.checks.length > 0 && (
            <Table>
              <Table.Tbody>
                {q.data.checks.map((c) => (
                  <Table.Tr key={c.name}>
                    <Table.Td w={220}>{texts.admin.checks[c.name] ?? c.name}</Table.Td>
                    <Table.Td w={70}>
                      <Badge variant="light" color={c.ok ? 'green' : 'red'}>
                        {c.ok ? texts.admin.okBadge : texts.admin.failBadge}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm" ff={c.ok ? undefined : 'monospace'} c={c.ok ? 'dimmed' : 'red'}>
                        {c.detail}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          )}
          <ScriptsBlock scripts={q.data.scripts ?? null} />
        </Stack>
      )}
    </>
  );
}

function ScriptsBlock({ scripts }: { scripts: ScriptsStatus | null }) {
  const problems = scriptsProblems(scripts);
  return (
    <Paper withBorder p="md">
      <Title order={5} mb="xs">
        {texts.admin.scripts}
      </Title>
      {!scripts ? (
        <Text size="sm" c="dimmed">
          {texts.admin.scriptsNone}
        </Text>
      ) : (
        <Stack gap="sm">
          <Text size="sm">
            {texts.admin.scriptsDir}: <Code>{scripts.dir}</Code>
          </Text>
          {problems ? (
            <Alert color="orange" icon={<IconAlertTriangle size={18} />}>
              {texts.admin.scriptsProblems(problems)}
            </Alert>
          ) : (
            <Alert color="green" icon={<IconCheck size={18} />}>
              {texts.admin.scriptsAllOk}
            </Alert>
          )}
          {scripts.files.length > 0 && (
            <ScrollArea type="auto">
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{texts.admin.scriptFile}</Table.Th>
                    <Table.Th>{texts.info.status}</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {scripts.files.map((f) => (
                    <ScriptRow key={f.name} file={f} />
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          )}
          {!!problems && (
            <>
              <Text size="sm">{texts.admin.scriptsHint}</Text>
              {scripts.review_cmd && <CopyBlock label={texts.admin.reviewCmd} value={scripts.review_cmd} />}
              {scripts.install_cmd && <CopyBlock label={texts.admin.installCmd} value={scripts.install_cmd} />}
            </>
          )}
        </Stack>
      )}
    </Paper>
  );
}

function ScriptRow({ file }: { file: ScriptFile }) {
  const [open, setOpen] = useState(false);
  const hasDiff = file.status !== 'ok' && !!file.diff;
  return (
    <>
      <Table.Tr>
        <Table.Td ff="monospace">
          <Anchor component={Link} to={`/admin/scripts/${encodeURIComponent(file.name)}`} size="sm">
            {file.name}
          </Anchor>
        </Table.Td>
        <Table.Td>
          <Badge variant="light" color={statusColor[file.status] ?? 'gray'}>
            {texts.admin.scriptStatus[file.status] ?? file.status}
          </Badge>
        </Table.Td>
        <Table.Td w={1}>
          {hasDiff && (
            <Button
              size="xs"
              variant="subtle"
              leftSection={open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
              onClick={() => setOpen((o) => !o)}
            >
              {texts.admin.showDiff}
            </Button>
          )}
        </Table.Td>
      </Table.Tr>
      {hasDiff && open && (
        <Table.Tr>
          <Table.Td colSpan={3} p={0}>
            <ScrollArea.Autosize mah={420} type="auto">
              <Code block className="log-box">
                {file.diff}
              </Code>
            </ScrollArea.Autosize>
          </Table.Td>
        </Table.Tr>
      )}
    </>
  );
}
