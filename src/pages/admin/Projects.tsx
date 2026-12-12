import { useState } from 'react';
import { ActionIcon, Button, Checkbox, Group, Modal, MultiSelect, Paper, Select, Stack, Table, Text, Title, Tooltip } from '@mantine/core';
import { IconPlus, IconTrash, IconUsers } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, post, put, seg } from '@/lib/api';
import { notifyOk } from '@/lib/session';
import type { AdminUser, ScanItem, Server } from '@/lib/types';
import { ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

const scanKey = ['admin-scan'] as const;
const usersKey = ['admin-users'] as const;
const serversKey = ['admin-servers'] as const;

export default function AdminProjects() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: scanKey, queryFn: () => get<ScanItem[]>('/admin/projects/scan') });
  const servers = useQuery({ queryKey: serversKey, queryFn: () => get<Server[]>('/admin/servers') });
  const [selected, setSelected] = useState<string[]>([]);
  const [members, setMembers] = useState<string | null>(null);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: scanKey });
    void qc.invalidateQueries({ queryKey: ['projects'] });
    void qc.invalidateQueries({ queryKey: usersKey });
    void qc.invalidateQueries({ queryKey: serversKey });
  };
  const add = useMutation({
    mutationFn: (folders: string[]) => post<unknown>('/admin/projects', { folders }),
    onSuccess: () => {
      notifyOk(texts.common.saved);
      setSelected([]);
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (folder: string) => del<unknown>(`/admin/projects/${seg(folder)}`),
    onSuccess: () => {
      notifyOk(texts.common.deleted);
      refresh();
    },
  });

  if (q.isPending) return <PageLoader />;
  if (q.isError) return <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />;
  const notAdded = q.data.filter((s) => !s.added).map((s) => s.folder);
  const added = q.data.filter((s) => s.added).map((s) => s.folder);
  const sel = selected.filter((f) => notAdded.includes(f));

  return (
    <Stack maw={960}>
      <Title order={3}>{texts.nav.adminProjects}</Title>

      <Paper withBorder p="md">
        <Group justify="space-between" mb="sm">
          <Title order={5}>
            {texts.admin.scanTitle}: {texts.admin.notAdded}
          </Title>
          <Button size="xs" variant="subtle" onClick={() => void q.refetch()} loading={q.isFetching}>
            {texts.common.refresh}
          </Button>
        </Group>
        {notAdded.length === 0 ? (
          <Text size="sm" c="dimmed">
            {texts.admin.noNew}
          </Text>
        ) : (
          <Stack gap="sm">
            <Checkbox.Group value={sel} onChange={setSelected}>
              <Stack gap={6}>
                {notAdded.map((f) => (
                  <Checkbox key={f} value={f} label={f} />
                ))}
              </Stack>
            </Checkbox.Group>
            <Group>
              <Button leftSection={<IconPlus size={16} />} disabled={!sel.length} loading={add.isPending && add.variables !== notAdded} onClick={() => add.mutate(sel)}>
                {texts.admin.addSelected}
                {sel.length ? ` (${sel.length})` : ''}
              </Button>
              <Button variant="light" loading={add.isPending && add.variables === notAdded} onClick={() => add.mutate(notAdded)}>
                {texts.admin.addAll}
              </Button>
            </Group>
          </Stack>
        )}
      </Paper>

      <Paper withBorder p="md">
        <Title order={5} mb="sm">
          {texts.admin.added}
        </Title>
        {added.length === 0 ? (
          <Text size="sm" c="dimmed">
            {texts.admin.emptyList}
          </Text>
        ) : (
          <Table highlightOnHover>
            <Table.Tbody>
              {added.map((f) => (
                <Table.Tr key={f}>
                  <Table.Td>
                    <Text size="sm" ff="monospace">
                      {f}
                    </Text>
                  </Table.Td>
                  <Table.Td w={240}>
                    {servers.data ? (
                      <ServerSelect folder={f} servers={servers.data} />
                    ) : servers.isError ? (
                      <Text size="xs" c="red">
                        {texts.common.errorTitle}
                      </Text>
                    ) : null}
                  </Table.Td>
                  <Table.Td w={1}>
                    <Group gap={4} wrap="nowrap">
                      <Button size="xs" variant="light" leftSection={<IconUsers size={14} />} onClick={() => setMembers(f)}>
                        {texts.admin.members}
                      </Button>
                      <Tooltip label={texts.admin.removeProject} withArrow>
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          aria-label={texts.admin.removeProject}
                          onClick={() =>
                            confirmAction({
                              title: texts.admin.removeProject,
                              text: texts.admin.removeConfirm(f),
                              label: texts.common.del,
                              danger: true,
                              onConfirm: () => remove.mutate(f),
                            })
                          }
                        >
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <Modal opened={!!members} onClose={() => setMembers(null)} title={members ? texts.admin.membersOf(members) : ''} size="lg">
        {members && <MembersEditor folder={members} onDone={() => setMembers(null)} />}
      </Modal>
    </Stack>
  );
}

/** Proyekt serveri (bittadan köp emas); bori özgartirilsa — tasdiq (qöllangan conf holati qayta boşlanadi). */
function ServerSelect({ folder, servers }: { folder: string; servers: Server[] }) {
  const qc = useQueryClient();
  const current = servers.find((s) => s.projects.includes(folder)) ?? null;
  const m = useMutation({
    mutationFn: (id: number | null) => put<unknown>(`/admin/projects/${seg(folder)}/server`, { server_id: id }),
    onSuccess: () => {
      notifyOk(texts.common.saved);
      void qc.invalidateQueries({ queryKey: serversKey });
      void qc.invalidateQueries({ queryKey: ['project', folder] });
    },
  });
  const onChange = (v: string | null) => {
    const id = v ? Number(v) : null;
    if (id === (current?.id ?? null)) return;
    if (!current) {
      m.mutate(id);
      return;
    }
    const next = servers.find((s) => s.id === id)?.name ?? null;
    confirmAction({
      title: texts.admin.serverChangeTitle,
      text: texts.admin.serverChangeConfirm(folder, current.name, next),
      label: texts.common.confirm,
      danger: true,
      onConfirm: () => m.mutate(id),
    });
  };
  return (
    <Select
      size="xs"
      aria-label={texts.admin.server}
      placeholder={texts.admin.serverPlaceholder}
      data={servers.map((s) => ({ value: String(s.id), label: s.name }))}
      value={current ? String(current.id) : null}
      onChange={onChange}
      clearable
      searchable
      disabled={m.isPending}
      comboboxProps={{ withinPortal: true }}
    />
  );
}

function MembersEditor({ folder, onDone }: { folder: string; onDone: () => void }) {
  const qc = useQueryClient();
  const users = useQuery({ queryKey: usersKey, queryFn: () => get<AdminUser[]>('/admin/users') });
  const current = useQuery({
    queryKey: ['admin-members', folder],
    queryFn: () => get<{ user_ids: number[] }>(`/admin/projects/${seg(folder)}/members`),
  });
  const [value, setValue] = useState<string[] | null>(null);
  const save = useMutation({
    mutationFn: (ids: number[]) => put<unknown>(`/admin/projects/${seg(folder)}/members`, { user_ids: ids }),
    onSuccess: () => {
      notifyOk(texts.common.saved);
      void qc.invalidateQueries({ queryKey: ['admin-members', folder] });
      void qc.invalidateQueries({ queryKey: usersKey });
      void qc.invalidateQueries({ queryKey: ['project', folder] });
      onDone();
    },
  });

  if (users.isPending || current.isPending) return <PageLoader />;
  if (users.isError) return <ErrorAlert error={users.error} />;
  if (current.isError) return <ErrorAlert error={current.error} />;
  const selected = value ?? current.data.user_ids.map(String);

  return (
    <Stack>
      <MultiSelect
        data={users.data.map((u) => ({ value: String(u.id), label: u.name ? `${u.name} (${u.login})` : u.login }))}
        value={selected}
        onChange={setValue}
        placeholder={texts.admin.membersPlaceholder}
        searchable
        clearable
        comboboxProps={{ withinPortal: true }}
      />
      <Group justify="flex-end">
        <Button variant="default" onClick={onDone}>
          {texts.common.cancel}
        </Button>
        <Button loading={save.isPending} onClick={() => save.mutate(selected.map(Number))}>
          {texts.common.save}
        </Button>
      </Group>
    </Stack>
  );
}
