import { Button, Group, ScrollArea, SegmentedControl, Stack, Table, Text } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { del, get, post, seg } from '@/lib/api';
import { fmtTime } from '@/lib/logic';
import { fmtHours } from '@/lib/python';
import { notifyOk } from '@/lib/session';
import type { FileShare, FileShareCreated } from '@/lib/types';
import { CopyBlock, ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

// Fayl ulaşiş (faqat admin): muddatli login siz havola yaratiş va proyektning amaldagi havolalari.

const t = texts.share;
const shareHours = [1, 24, 168, 720];
const sharesKey = (folder: string) => ['file-shares', folder] as const;

/** Modal: muddat tanlaş → havola (faqat şu yerda körinadi). */
export function ShareForm({ folder, path }: { folder: string; path: string }) {
  const qc = useQueryClient();
  const [hours, setHours] = useState('24');
  const create = useMutation({
    mutationFn: () => post<FileShareCreated>(`/projects/${seg(folder)}/files/share`, { path, hours: Number(hours) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: sharesKey(folder) }),
  });

  if (create.data) {
    return (
      <Stack>
        <CopyBlock label={t.link} value={create.data.url} />
        <Text size="sm">{t.until(fmtTime(create.data.expires_at))}</Text>
        <Text size="xs" c="dimmed">
          {t.onlyOnce}
        </Text>
      </Stack>
    );
  }
  return (
    <Stack>
      <Text size="sm">{t.intro(path)}</Text>
      <div>
        <Text size="sm" fw={500} mb={4}>
          {t.ttl}
        </Text>
        <SegmentedControl value={hours} onChange={setHours} data={shareHours.map((h) => ({ value: String(h), label: fmtHours(h) }))} />
      </div>
      <Group justify="flex-end">
        <Button onClick={() => create.mutate()} loading={create.isPending}>
          {t.create}
        </Button>
      </Group>
    </Stack>
  );
}

/** Modal: amaldagi havolalar, yuklab olişlar soni, öçiriş. */
export function SharesList({ folder }: { folder: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: sharesKey(folder), queryFn: () => get<FileShare[]>(`/projects/${seg(folder)}/files/shares`) });
  const revoke = useMutation({
    mutationFn: (id: number) => del<unknown>(`/projects/${seg(folder)}/files/shares/${seg(id)}`),
    onSuccess: () => {
      notifyOk(texts.common.deleted);
      void qc.invalidateQueries({ queryKey: sharesKey(folder) });
    },
  });

  if (q.isPending) return <PageLoader />;
  if (q.isError) return <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <Text c="dimmed">{t.none}</Text>;
  return (
    <ScrollArea type="auto">
      <Table striped fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t.file}</Table.Th>
            <Table.Th>{t.expires}</Table.Th>
            <Table.Th>{t.downloads}</Table.Th>
            <Table.Th>{t.createdBy}</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {q.data.map((s) => (
            <Table.Tr key={s.id}>
              <Table.Td style={{ wordBreak: 'break-all' }}>{s.path}</Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>{fmtTime(s.expires_at)}</Table.Td>
              <Table.Td title={s.last_download_at ? fmtTime(s.last_download_at) : undefined}>{s.downloads}</Table.Td>
              <Table.Td ff="monospace">{s.created_by || texts.common.none}</Table.Td>
              <Table.Td>
                <Button
                  size="xs"
                  color="red"
                  variant="light"
                  loading={revoke.isPending && revoke.variables === s.id}
                  onClick={() =>
                    confirmAction({ title: t.revokeTitle, text: t.revokeConfirm(s.path), label: texts.common.del, danger: true, onConfirm: () => revoke.mutate(s.id) })
                  }
                >
                  {texts.common.del}
                </Button>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
