import { Badge, Button, Center, Group, ScrollArea, Table, Text, Title } from '@mantine/core';
import { useInfiniteQuery } from '@tanstack/react-query';
import { get } from '@/lib/api';
import { fmtDetail, fmtTime } from '@/lib/logic';
import type { AuditItem } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

const pageSize = 100;

export default function Audit() {
  const q = useInfiniteQuery({
    queryKey: ['admin-audit'],
    queryFn: ({ pageParam }) => get<AuditItem[]>(`/admin/audit?limit=${pageSize}${pageParam ? `&before=${pageParam}` : ''}`),
    initialPageParam: 0,
    // Keyingi sahifa — oxirgi yozuv id sidan oldingilari; töliq bölmagan sahifa — oxiri.
    getNextPageParam: (last) => (last.length < pageSize ? undefined : last[last.length - 1]?.id),
  });
  const items = q.data?.pages.flat() ?? [];

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={3}>{texts.admin.audit}</Title>
        <Button size="xs" variant="subtle" onClick={() => void q.refetch()} loading={q.isRefetching}>
          {texts.common.refresh}
        </Button>
      </Group>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError && items.length === 0 ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <Text c="dimmed">{texts.admin.emptyList}</Text>
      ) : (
        <>
          <ScrollArea type="auto">
            <Table striped highlightOnHover fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{texts.admin.at}</Table.Th>
                  <Table.Th>{texts.admin.user}</Table.Th>
                  <Table.Th>{texts.admin.folder}</Table.Th>
                  <Table.Th>{texts.admin.action}</Table.Th>
                  <Table.Th>{texts.admin.ok}</Table.Th>
                  <Table.Th>{texts.admin.detail}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map((a) => (
                  <Table.Tr key={a.id}>
                    <Table.Td style={{ whiteSpace: 'nowrap' }}>{fmtTime(a.at)}</Table.Td>
                    <Table.Td ff="monospace">{a.user_login}</Table.Td>
                    <Table.Td>{a.folder}</Table.Td>
                    <Table.Td ff="monospace">{a.action}</Table.Td>
                    <Table.Td>
                      <Badge size="sm" variant="light" color={a.ok ? 'green' : 'red'}>
                        {a.ok ? texts.common.yes : texts.common.no}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" ff="monospace" lineClamp={3} title={fmtDetail(a.detail)}>
                        {fmtDetail(a.detail)}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
          {q.isError && <ErrorAlert error={q.error} />}
          {q.hasNextPage && (
            <Center mt="md">
              <Button variant="light" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                {texts.common.more}
              </Button>
            </Center>
          )}
        </>
      )}
    </>
  );
}
