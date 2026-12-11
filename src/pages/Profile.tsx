import { useState, type FormEvent } from 'react';
import { ActionIcon, Alert, Badge, Button, Group, Paper, PasswordInput, ScrollArea, Stack, Table, Text, Textarea, TextInput, Title } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconKey, IconPlus, IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, post, put, seg } from '@/lib/api';
import { fmtTime, mcpAddCommand, mcpJson } from '@/lib/logic';
import { notifyOk } from '@/lib/session';
import type { SshKey, Token } from '@/lib/types';
import { CopyBlock, ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

export default function Profile() {
  return (
    <Stack maw={960}>
      <Title order={3}>{texts.profile.title}</Title>
      <PasswordForm />
      <Connect />
      <SshKeys />
      <Tokens />
    </Stack>
  );
}

function PasswordForm() {
  const [v, setV] = useState({ old: '', next: '', repeat: '' });
  const m = useMutation({
    mutationFn: () => put<unknown>('/me/password', { old: v.old, new: v.next }),
    meta: { noLogout: true },
    onSuccess: () => {
      notifyOk(texts.profile.passwordChanged);
      setV({ old: '', next: '', repeat: '' });
    },
  });
  const mismatch = v.repeat !== '' && v.next !== v.repeat;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!mismatch && v.old && v.next) m.mutate();
  };
  return (
    <Paper withBorder p="md">
      <Title order={5} mb="sm">
        {texts.profile.password}
      </Title>
      <form onSubmit={submit}>
        <Stack gap="sm" maw={360}>
          <PasswordInput label={texts.profile.oldPassword} autoComplete="current-password" required value={v.old} onChange={(e) => setV({ ...v, old: e.currentTarget.value })} />
          <PasswordInput label={texts.profile.newPassword} autoComplete="new-password" required value={v.next} onChange={(e) => setV({ ...v, next: e.currentTarget.value })} />
          <PasswordInput
            label={texts.profile.repeatPassword}
            autoComplete="new-password"
            required
            value={v.repeat}
            error={mismatch ? texts.profile.mismatch : undefined}
            onChange={(e) => setV({ ...v, repeat: e.currentTarget.value })}
          />
          <Group>
            <Button type="submit" loading={m.isPending} disabled={mismatch}>
              {texts.common.save}
            </Button>
          </Group>
        </Stack>
      </form>
    </Paper>
  );
}

/** Asosiy ulaniş — OAuth: bitta buyruq va /mcp → Authenticate; token — muqobil. */
function Connect() {
  return (
    <Paper withBorder p="md">
      <Title order={5} mb="sm">
        {texts.profile.connectTitle}
      </Title>
      <Stack gap="sm">
        <CopyBlock label={texts.profile.connectStep1} value={mcpAddCommand(window.location.origin)} />
        <Text size="sm">{texts.profile.connectStep2}</Text>
        <Text size="sm" c="dimmed">
          {texts.profile.connectAlt}
        </Text>
      </Stack>
    </Paper>
  );
}

function SshKeys() {
  const qc = useQueryClient();
  const key = ['ssh-keys'];
  const q = useQuery({ queryKey: key, queryFn: () => get<SshKey[]>('/me/ssh-keys') });
  const [text, setText] = useState('');
  const add = useMutation({
    mutationFn: () => post<unknown>('/me/ssh-keys', { key: text.trim() }),
    onSuccess: () => {
      setText('');
      void qc.invalidateQueries({ queryKey: key });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => del<unknown>(`/me/ssh-keys/${seg(id)}`),
    onSuccess: () => {
      notifyOk(texts.common.deleted);
      void qc.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <Paper withBorder p="md">
      <Title order={5} mb="sm">
        {texts.profile.sshKeys}
      </Title>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <Text size="sm" c="dimmed" mb="sm">
          {texts.profile.empty}
        </Text>
      ) : (
        <ScrollArea type="auto" mb="sm">
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{texts.profile.fingerprint}</Table.Th>
                <Table.Th>{texts.profile.comment}</Table.Th>
                <Table.Th>{texts.profile.createdAt}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {q.data.map((k) => (
                <Table.Tr key={k.id}>
                  <Table.Td ff="monospace" fz="xs">
                    {k.fingerprint}
                  </Table.Td>
                  <Table.Td>{k.comment}</Table.Td>
                  <Table.Td>{fmtTime(k.created_at)}</Table.Td>
                  <Table.Td>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={texts.common.del}
                      onClick={() =>
                        confirmAction({ title: texts.common.del, text: texts.profile.deleteKeyConfirm, label: texts.common.del, danger: true, onConfirm: () => remove.mutate(k.id) })
                      }
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
      <Stack gap="xs">
        <Textarea
          className="sql-input"
          placeholder={texts.profile.sshKeyPlaceholder}
          autosize
          minRows={2}
          maxRows={5}
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        <Group>
          <Button leftSection={<IconPlus size={16} />} disabled={!text.trim()} loading={add.isPending} onClick={() => add.mutate()}>
            {texts.profile.sshKeyAdd}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

function showNewToken(token: string) {
  modals.open({
    title: texts.profile.tokenNew,
    size: 'lg',
    closeOnClickOutside: false,
    children: (
      <Stack gap="sm">
        <Alert color="yellow">{texts.profile.tokenShownOnce}</Alert>
        <CopyBlock value={token} />
        <CopyBlock label={texts.profile.mcpJson} value={mcpJson(window.location.origin, token)} />
        <Group justify="flex-end">
          <Button onClick={() => modals.closeAll()}>{texts.common.close}</Button>
        </Group>
      </Stack>
    ),
  });
}

function Tokens() {
  const qc = useQueryClient();
  const key = ['tokens'];
  const q = useQuery({ queryKey: key, queryFn: () => get<Token[]>('/me/tokens') });
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: () => post<{ id: number; token: string }>('/me/tokens', { name: name.trim() }),
    onSuccess: (r) => {
      setName('');
      void qc.invalidateQueries({ queryKey: key });
      showNewToken(r.token);
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => del<unknown>(`/me/tokens/${seg(id)}`),
    onSuccess: () => {
      notifyOk(texts.common.deleted);
      void qc.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <Paper withBorder p="md">
      <Title order={5} mb="sm">
        {texts.profile.tokens}
      </Title>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <Text size="sm" c="dimmed" mb="sm">
          {texts.profile.empty}
        </Text>
      ) : (
        <ScrollArea type="auto" mb="sm">
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{texts.profile.tokenName}</Table.Th>
                <Table.Th>{texts.profile.tokenPrefix}</Table.Th>
                <Table.Th>{texts.profile.createdAt}</Table.Th>
                <Table.Th>{texts.profile.lastUsed}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {q.data.map((t) => (
                <Table.Tr key={t.id}>
                  <Table.Td>
                    <Group gap={6} wrap="nowrap">
                      <span>{t.name}</span>
                      {t.oauth && (
                        <Badge size="xs" variant="light" title={texts.profile.oauthHint}>
                          {texts.profile.oauthBadge}
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td ff="monospace" fz="xs">
                    {t.prefix}…
                  </Table.Td>
                  <Table.Td>{fmtTime(t.created_at)}</Table.Td>
                  <Table.Td>{t.last_used_at ? fmtTime(t.last_used_at) : texts.common.never}</Table.Td>
                  <Table.Td>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={texts.common.del}
                      onClick={() =>
                        confirmAction({
                          title: texts.common.del,
                          text: t.oauth ? texts.profile.deleteOAuthConfirm : texts.profile.deleteTokenConfirm,
                          label: texts.common.del,
                          danger: true,
                          onConfirm: () => remove.mutate(t.id),
                        })
                      }
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <Group align="flex-end" gap="sm">
          <TextInput label={texts.profile.tokenName} value={name} onChange={(e) => setName(e.currentTarget.value)} w={260} />
          <Button type="submit" leftSection={<IconKey size={16} />} disabled={!name.trim()} loading={create.isPending}>
            {texts.profile.tokenNew}
          </Button>
        </Group>
      </form>
    </Paper>
  );
}
