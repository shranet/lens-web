import { Alert, Anchor, Badge, Button, Code, Group, Paper, ScrollArea, Stack, Table, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { get } from '@/lib/api';
import { scriptsProblems } from '@/lib/logic';
import type { ScriptsList } from '@/lib/types';
import { CopyBlock, ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';
import { scriptStatusColor } from './scriptStatus';

// Server skriptlari: owner örnatgan papka va repodagi namuna; har fayl — öz sahifasi (körib çiqiş).
export default function AdminScriptsPage() {
  const q = useQuery({ queryKey: ['admin-scripts'], queryFn: () => get<ScriptsList>('/admin/scripts') });
  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={3}>{texts.admin.scriptsTitle}</Title>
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
          <Text size="sm">{texts.admin.scriptsIntro}</Text>
          <Text size="sm">
            {texts.admin.scriptsDir}: <Code>{q.data.dir}</Code>
          </Text>
          <ProblemsAlert n={scriptsProblems(q.data)} />
          <Paper withBorder>
            <ScrollArea type="auto">
              <Table highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{texts.admin.scriptFile}</Table.Th>
                    <Table.Th>{texts.admin.scriptRole}</Table.Th>
                    <Table.Th>{texts.info.status}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {q.data.files.map((f) => (
                    <Table.Tr key={f.name}>
                      <Table.Td ff="monospace" style={{ whiteSpace: 'nowrap' }}>
                        <Anchor component={Link} to={`/admin/scripts/${encodeURIComponent(f.name)}`} size="sm">
                          {f.name}
                        </Anchor>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c={f.role ? undefined : 'dimmed'}>
                          {f.role || texts.common.none}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Badge variant="light" color={scriptStatusColor[f.status] ?? 'gray'}>
                          {texts.admin.scriptStatus[f.status] ?? f.status}
                        </Badge>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </ScrollArea>
          </Paper>
          {q.data.review_cmd && <CopyBlock label={texts.admin.reviewCmd} value={q.data.review_cmd} />}
          {q.data.install_cmd && <CopyBlock label={texts.admin.installCmd} value={q.data.install_cmd} />}
        </Stack>
      )}
    </>
  );
}

function ProblemsAlert({ n }: { n: number | null }) {
  if (n === null) return null;
  return n > 0 ? (
    <Alert color="orange" icon={<IconAlertTriangle size={18} />}>
      {texts.admin.scriptsProblems(n)}
    </Alert>
  ) : (
    <Alert color="green" icon={<IconCheck size={18} />}>
      {texts.admin.scriptsAllOk}
    </Alert>
  );
}
