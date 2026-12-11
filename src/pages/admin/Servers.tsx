import { useState, type FormEvent } from 'react';
import { Alert, Badge, Button, Code, Group, Modal, NumberInput, ScrollArea, Stack, Table, Text, TextInput, Textarea, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconEdit, IconFingerprint, IconPlugConnected, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, patch, post, seg } from '@/lib/api';
import { hostKeyResets, hostPort, validateServer } from '@/lib/logic';
import { notifyOk } from '@/lib/session';
import type { HostKey, Server, ServerInput } from '@/lib/types';
import { ErrorAlert, PageLoader, confirmAction, openOutputModal } from '@/lib/ui';
import { texts } from '@/texts';

export const serversKey = ['admin-servers'] as const;

export default function Servers() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: serversKey, queryFn: () => get<Server[]>('/admin/servers') });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Server | null>(null);

  const refresh = () => void qc.invalidateQueries({ queryKey: serversKey });
  const remove = useMutation({
    mutationFn: (id: number) => del<unknown>(`/admin/servers/${seg(id)}`),
    onSuccess: () => {
      notifyOk(texts.common.deleted);
      refresh();
    },
  });
  const trust = useMutation({
    mutationFn: (v: { id: number; fingerprints: string[] }) => post<Server>(`/admin/servers/${seg(v.id)}/trust`, { fingerprints: v.fingerprints }),
    onSuccess: () => {
      notifyOk(texts.servers.trusted);
      refresh();
      void qc.invalidateQueries({ queryKey: ['project'] });
    },
  });
  const scan = useMutation({
    mutationFn: (s: Server) => post<{ keys: HostKey[]; via?: string }>(`/admin/servers/${seg(s.id)}/scan`),
    onSuccess: (r, s) => {
      const keys = r.keys ?? [];
      modals.openConfirmModal({
        title: texts.servers.scanTitle(s.name),
        size: 'xl',
        children: <ScanResult keys={keys} via={r.via} />,
        labels: { confirm: texts.common.confirm, cancel: texts.common.cancel },
        confirmProps: { disabled: keys.length === 0 },
        onConfirm: () => trust.mutate({ id: s.id, fingerprints: keys.map((k) => k.fingerprint) }),
      });
    },
  });
  const check = useMutation({
    mutationFn: (s: Server) => post<{ ok: boolean; output: string }>(`/admin/servers/${seg(s.id)}/check`),
    onSuccess: (r) => openOutputModal({ title: r.ok ? texts.servers.checkOk : texts.servers.checkFailed, ok: r.ok, output: r.output }),
  });

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={3}>{texts.servers.title}</Title>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setCreating(true)}>
          {texts.servers.add}
        </Button>
      </Group>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <Text c="dimmed">{texts.servers.empty}</Text>
      ) : (
        <ScrollArea type="auto">
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{texts.servers.name}</Table.Th>
                <Table.Th>{texts.servers.host}</Table.Th>
                <Table.Th>{texts.servers.verified}</Table.Th>
                <Table.Th>{texts.servers.projects}</Table.Th>
                <Table.Th>{texts.servers.note}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {q.data.map((s) => (
                <Table.Tr key={s.id}>
                  <Table.Td>
                    <Text size="sm" ff="monospace" fw={600}>
                      {s.name}
                    </Text>
                  </Table.Td>
                  <Table.Td ff="monospace">{hostPort(s.host, s.port)}</Table.Td>
                  <Table.Td>
                    <Badge
                      variant="light"
                      color={s.verified ? 'green' : 'orange'}
                      title={s.fingerprints.length ? `${texts.servers.fingerprints}:\n${s.fingerprints.join('\n')}` : undefined}
                    >
                      {s.verified ? texts.servers.verifiedYes : texts.servers.verifiedNo}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4}>
                      {s.projects.map((p) => (
                        <Badge key={p} size="xs" variant="light" color="gray" tt="none">
                          {p}
                        </Badge>
                      ))}
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" c="dimmed">
                      {s.note}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap">
                      <Button
                        size="xs"
                        variant="light"
                        color={s.verified ? 'gray' : 'orange'}
                        leftSection={<IconFingerprint size={14} />}
                        loading={scan.isPending && scan.variables?.id === s.id}
                        onClick={() => scan.mutate(s)}
                      >
                        {texts.servers.scan}
                      </Button>
                      <Button
                        size="xs"
                        variant="light"
                        leftSection={<IconPlugConnected size={14} />}
                        loading={check.isPending && check.variables?.id === s.id}
                        onClick={() => check.mutate(s)}
                      >
                        {texts.servers.check}
                      </Button>
                      <Button size="xs" variant="subtle" leftSection={<IconEdit size={14} />} onClick={() => setEditing(s)}>
                        {texts.common.edit}
                      </Button>
                      <Button
                        size="xs"
                        variant="subtle"
                        color="red"
                        leftSection={<IconTrash size={14} />}
                        loading={remove.isPending && remove.variables === s.id}
                        onClick={() =>
                          confirmAction({
                            title: texts.servers.deleteTitle,
                            text: texts.servers.deleteConfirm(s.name),
                            label: texts.common.del,
                            danger: true,
                            onConfirm: () => remove.mutate(s.id),
                          })
                        }
                      >
                        {texts.common.del}
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
      <Modal opened={creating} onClose={() => setCreating(false)} title={texts.servers.add}>
        {creating && <ServerForm onDone={() => setCreating(false)} />}
      </Modal>
      <Modal opened={!!editing} onClose={() => setEditing(null)} title={editing ? `${texts.common.edit}: ${editing.name}` : ''}>
        {editing && <ServerForm server={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}

function ScanResult({ keys, via }: { keys: HostKey[]; via?: string }) {
  return (
    <Stack gap="sm">
      <Text size="sm">{texts.servers.scanText}</Text>
      {via && (
        <Text size="sm" c="dimmed">
          {texts.servers.scanVia}: <Code>{via}</Code>
        </Text>
      )}
      {keys.length === 0 ? (
        <Alert color="red">{texts.servers.scanEmpty}</Alert>
      ) : (
        <ScrollArea type="auto">
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{texts.servers.keyType}</Table.Th>
                <Table.Th>{texts.servers.fingerprint}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {keys.map((k) => (
                <Table.Tr key={`${k.type}-${k.fingerprint}`}>
                  <Table.Td ff="monospace">{k.type}</Table.Td>
                  <Table.Td ff="monospace">{k.fingerprint}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
    </Stack>
  );
}

function ServerForm({ server, onDone }: { server?: Server; onDone: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState<ServerInput>(
    server ? { name: server.name, host: server.host, port: server.port, note: server.note } : { name: '', host: '', port: 22, note: '' },
  );
  const [touched, setTouched] = useState(false);
  const errors = validateServer(v);
  const valid = Object.keys(errors).length === 0;
  const resets = !!server && hostKeyResets(server, v);

  const m = useMutation({
    mutationFn: () => {
      const body: ServerInput = { name: v.name, host: v.host.trim(), port: v.port, note: v.note.trim() };
      return server ? patch<Server>(`/admin/servers/${seg(server.id)}`, body) : post<Server>('/admin/servers', body);
    },
    onSuccess: () => {
      notifyOk(texts.common.saved);
      void qc.invalidateQueries({ queryKey: serversKey });
      void qc.invalidateQueries({ queryKey: ['project'] });
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (valid) m.mutate();
  };
  const err = (k: keyof typeof errors) => (touched && errors[k] ? texts.servers.errors[k] : undefined);

  return (
    <form onSubmit={submit} noValidate>
      <Stack gap="sm">
        <TextInput
          label={texts.servers.name}
          description={texts.servers.nameHint}
          required
          autoComplete="off"
          maxLength={40}
          value={v.name}
          error={err('name')}
          onChange={(e) => setV({ ...v, name: e.currentTarget.value })}
        />
        <TextInput
          label={texts.servers.host}
          required
          autoComplete="off"
          placeholder="85.204.79.37"
          value={v.host}
          error={err('host')}
          onChange={(e) => setV({ ...v, host: e.currentTarget.value })}
        />
        <NumberInput
          label={texts.servers.port}
          required
          min={1}
          max={65535}
          allowDecimal={false}
          allowNegative={false}
          value={v.port}
          error={err('port')}
          onChange={(x) => setV({ ...v, port: typeof x === 'number' ? x : parseInt(x, 10) || 0 })}
        />
        <Textarea label={texts.servers.note} autosize minRows={2} maxRows={5} value={v.note} onChange={(e) => setV({ ...v, note: e.currentTarget.value })} />
        {resets && <Alert color="orange">{texts.servers.hostChangeWarn}</Alert>}
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>
            {texts.common.cancel}
          </Button>
          <Button type="submit" loading={m.isPending}>
            {server ? texts.common.save : texts.common.create}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
