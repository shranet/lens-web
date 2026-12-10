import { Anchor, Badge, Button, Group, ScrollArea, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { get, seg } from '@/lib/api';
import { fmtTime } from '@/lib/logic';
import type { AdminDev } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

const stateColor: Record<string, string> = { building: 'blue', running: 'green', error: 'red' };

export default function AdminDevPage() {
  const q = useQuery({ queryKey: ['admin-dev'], queryFn: () => get<AdminDev[]>('/admin/dev'), refetchInterval: 30_000 });
  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={3}>{texts.admin.dev}</Title>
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
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{texts.admin.user}</Table.Th>
                <Table.Th>{texts.admin.folder}</Table.Th>
                <Table.Th>{texts.admin.state}</Table.Th>
                <Table.Th>{texts.admin.startedAt}</Table.Th>
                <Table.Th>{texts.admin.lastActive}</Table.Th>
                <Table.Th>IDE</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {q.data.map((d) => (
                <Table.Tr key={`${d.user_login}/${d.folder}`}>
                  <Table.Td ff="monospace">{d.user_login}</Table.Td>
                  <Table.Td>
                    <Anchor component={Link} to={`/p/${seg(d.folder)}?tab=dev`} size="sm">
                      {d.folder}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={stateColor[d.state] ?? 'gray'}>
                      {texts.dev.states[d.state] ?? d.state}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{fmtTime(d.started_at)}</Table.Td>
                  <Table.Td>{fmtTime(d.last_active_at)}</Table.Td>
                  <Table.Td>
                    {d.ide_url && (
                      <Anchor href={d.ide_url} target="_blank" rel="noopener noreferrer" size="sm">
                        IDE
                      </Anchor>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
    </>
  );
}
