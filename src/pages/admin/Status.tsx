import { Alert, Badge, Button, Group, Stack, Table, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import type { AdminStatus } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

// Tizim holati: backend agentga ulana oladimi va agentning óz tekşiruvlari (papka, SSH kalit, docker, holat papkasi).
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
        </Stack>
      )}
    </>
  );
}
