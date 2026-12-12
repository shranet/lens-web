import { useState, type FormEvent } from 'react';
import { Alert, Badge, Button, Checkbox, Group, Modal, MultiSelect, PasswordInput, ScrollArea, Stack, Switch, Table, Text, TextInput, Title } from '@mantine/core';
import { IconEdit, IconFolders, IconUserPlus } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, patch, post, put, seg } from '@/lib/api';
import { fmtTime } from '@/lib/logic';
import { notifyOk } from '@/lib/session';
import type { AdminUser } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

export const usersKey = ['admin-users'] as const;

/** Admin qöşgan proyektlar (admin uçun /projects — hammasi). */
function useProjectFolders() {
  return useQuery({
    queryKey: ['admin-user-projects'],
    queryFn: () => get<{ folder: string }[]>('/projects'),
    select: (ps) => ps.map((p) => p.folder),
  });
}

export default function Users() {
  const q = useQuery({ queryKey: usersKey, queryFn: () => get<AdminUser[]>('/admin/users') });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [access, setAccess] = useState<AdminUser | null>(null);

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={3}>{texts.admin.users}</Title>
        <Button leftSection={<IconUserPlus size={16} />} onClick={() => setCreating(true)}>
          {texts.admin.newUser}
        </Button>
      </Group>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <ScrollArea type="auto">
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{texts.admin.login}</Table.Th>
                <Table.Th>{texts.admin.name}</Table.Th>
                <Table.Th>{texts.admin.projects}</Table.Th>
                <Table.Th>{texts.admin.createdAt}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {q.data.map((u) => (
                <Table.Tr key={u.id}>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap">
                      <Text size="sm" ff="monospace">
                        {u.login}
                      </Text>
                      {u.is_admin && (
                        <Badge size="xs" color="indigo">
                          {texts.admin.isAdmin}
                        </Badge>
                      )}
                      {u.blocked && (
                        <Badge size="xs" color="red">
                          {texts.admin.blocked}
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td>{u.name}</Table.Td>
                  <Table.Td>
                    <Group gap={4}>
                      {u.is_admin ? (
                        <Text size="xs" c="dimmed">
                          {texts.admin.allProjects}
                        </Text>
                      ) : u.projects.length === 0 ? (
                        <Text size="xs" c="dimmed">
                          {texts.common.none}
                        </Text>
                      ) : (
                        u.projects.map((p) => (
                          <Badge key={p} size="xs" variant="light" color="gray" tt="none">
                            {p}
                          </Badge>
                        ))
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td>{fmtTime(u.created_at)}</Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap">
                      <Button size="xs" variant="subtle" leftSection={<IconFolders size={14} />} onClick={() => setAccess(u)}>
                        {texts.admin.access}
                      </Button>
                      <Button size="xs" variant="subtle" leftSection={<IconEdit size={14} />} onClick={() => setEditing(u)}>
                        {texts.common.edit}
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
      <Modal opened={creating} onClose={() => setCreating(false)} title={texts.admin.newUser}>
        {creating && <CreateForm onDone={() => setCreating(false)} />}
      </Modal>
      <Modal opened={!!editing} onClose={() => setEditing(null)} title={editing ? `${texts.common.edit}: ${editing.login}` : ''}>
        {editing && <EditForm user={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal opened={!!access} onClose={() => setAccess(null)} title={access ? texts.admin.accessTitle(access.login) : ''}>
        {access && <AccessForm user={access} onDone={() => setAccess(null)} />}
      </Modal>
    </>
  );
}

function CreateForm({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState({ login: '', name: '', password: '', is_admin: false, projects: [] as string[] });
  const folders = useProjectFolders();
  const m = useMutation({
    mutationFn: () => post<unknown>('/admin/users', v),
    onSuccess: () => {
      notifyOk(texts.common.saved);
      void qc.invalidateQueries({ queryKey: usersKey });
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    m.mutate();
  };
  return (
    <form onSubmit={submit}>
      <Stack gap="sm">
        <TextInput label={texts.admin.login} required autoComplete="off" value={v.login} onChange={(e) => setV({ ...v, login: e.currentTarget.value })} />
        <TextInput label={texts.admin.name} required value={v.name} onChange={(e) => setV({ ...v, name: e.currentTarget.value })} />
        <PasswordInput label={texts.admin.password} required autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.currentTarget.value })} />
        <Switch label={texts.admin.isAdmin} checked={v.is_admin} onChange={(e) => setV({ ...v, is_admin: e.currentTarget.checked })} />
        <MultiSelect
          label={texts.admin.projects}
          description={v.is_admin ? texts.admin.adminSeesAll : texts.admin.projectsHint}
          placeholder={texts.admin.pickProjects}
          data={folders.data ?? []}
          value={v.projects}
          onChange={(projects) => setV({ ...v, projects })}
          searchable
          clearable
          nothingFoundMessage={texts.admin.noProjects}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {texts.common.cancel}
          </Button>
          <Button type="submit" loading={m.isPending}>
            {texts.common.create}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

function EditForm({ user, onDone }: { user: AdminUser; onDone: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState({ name: user.name, is_admin: user.is_admin, blocked: user.blocked, password: '' });
  const m = useMutation({
    mutationFn: () => {
      // Faqat özgargan maydonlar.
      const body: Record<string, unknown> = {};
      if (v.name !== user.name) body.name = v.name;
      if (v.is_admin !== user.is_admin) body.is_admin = v.is_admin;
      if (v.blocked !== user.blocked) body.blocked = v.blocked;
      if (v.password) body.password = v.password;
      return patch<unknown>(`/admin/users/${seg(user.id)}`, body);
    },
    onSuccess: () => {
      notifyOk(texts.common.saved);
      void qc.invalidateQueries({ queryKey: usersKey });
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    m.mutate();
  };
  return (
    <form onSubmit={submit}>
      <Stack gap="sm">
        <TextInput label={texts.admin.name} required value={v.name} onChange={(e) => setV({ ...v, name: e.currentTarget.value })} />
        <PasswordInput
          label={texts.admin.newPasswordOptional}
          autoComplete="new-password"
          value={v.password}
          onChange={(e) => setV({ ...v, password: e.currentTarget.value })}
        />
        <Switch label={texts.admin.isAdmin} checked={v.is_admin} onChange={(e) => setV({ ...v, is_admin: e.currentTarget.checked })} />
        <Switch
          label={texts.admin.blocked}
          description={texts.admin.blockHint}
          color="red"
          checked={v.blocked}
          onChange={(e) => setV({ ...v, blocked: e.currentTarget.checked })}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {texts.common.cancel}
          </Button>
          <Button type="submit" loading={m.isPending}>
            {texts.common.save}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}

/** Proyekt ruxsatlari: belgilanganlar — user panelda va MCP da faqat şularni köradi. */
function AccessForm({ user, onDone }: { user: AdminUser; onDone: () => void }) {
  const qc = useQueryClient();
  const folders = useProjectFolders();
  const [picked, setPicked] = useState<string[]>(user.projects);
  const m = useMutation({
    mutationFn: () => put<unknown>(`/admin/users/${seg(user.id)}/projects`, { projects: picked }),
    onSuccess: () => {
      notifyOk(texts.common.saved);
      void qc.invalidateQueries({ queryKey: usersKey });
      onDone();
    },
  });
  if (folders.isPending) return <PageLoader />;
  if (folders.isError) return <ErrorAlert error={folders.error} onRetry={() => void folders.refetch()} />;
  const all = folders.data;
  return (
    <Stack gap="sm">
      {user.is_admin && <Alert color="indigo">{texts.admin.adminSeesAll}</Alert>}
      <Text size="sm" c="dimmed">
        {texts.admin.projectsHint}
      </Text>
      {all.length === 0 ? (
        <Alert color="yellow">{texts.admin.noProjects}</Alert>
      ) : (
        <>
          <Group gap="xs">
            <Button size="xs" variant="subtle" onClick={() => setPicked(all)}>
              {texts.admin.pickAll}
            </Button>
            <Button size="xs" variant="subtle" color="gray" onClick={() => setPicked([])}>
              {texts.admin.pickNone}
            </Button>
          </Group>
          <ScrollArea.Autosize mah={360} type="auto">
            <Checkbox.Group value={picked} onChange={setPicked}>
              <Stack gap={6}>
                {all.map((f) => (
                  <Checkbox key={f} value={f} label={f} />
                ))}
              </Stack>
            </Checkbox.Group>
          </ScrollArea.Autosize>
        </>
      )}
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {texts.admin.pickedCount(picked.length, all.length)}
        </Text>
        <Group gap="xs">
          <Button variant="default" onClick={onDone}>
            {texts.common.cancel}
          </Button>
          <Button loading={m.isPending} onClick={() => m.mutate()}>
            {texts.common.save}
          </Button>
        </Group>
      </Group>
    </Stack>
  );
}
