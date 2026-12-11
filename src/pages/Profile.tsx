import { useState, type FormEvent } from 'react';
import { ActionIcon, Button, Group, Paper, PasswordInput, ScrollArea, Stack, Table, Text, Title } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { del, get, put, seg } from '@/lib/api';
import { fmtTime, mcpAddCommand } from '@/lib/logic';
import { notifyOk } from '@/lib/session';
import type { Token } from '@/lib/types';
import { CopyBlock, ErrorAlert, PageLoader, confirmAction } from '@/lib/ui';
import { texts } from '@/texts';

export default function Profile() {
  return (
    <Stack maw={960}>
      <Title order={3}>{texts.profile.title}</Title>
      <PasswordForm />
      <Connect />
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

/** Ulaniş — faqat OAuth: bitta buyruq va /mcp → Authenticate. */
function Connect() {
  return (
    <Paper withBorder p="md">
      <Title order={5} mb="sm">
        {texts.profile.connectTitle}
      </Title>
      <Stack gap="sm">
        <CopyBlock label={texts.profile.connectStep1} value={mcpAddCommand(window.location.origin)} />
        <Text size="sm">{texts.profile.connectStep2}</Text>
      </Stack>
    </Paper>
  );
}

function Tokens() {
  const qc = useQueryClient();
  const key = ['tokens'];
  const q = useQuery({ queryKey: key, queryFn: () => get<Token[]>('/me/tokens') });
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
          {texts.profile.noGrants}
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
                    {t.name}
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
                          text: texts.profile.deleteOAuthConfirm,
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
    </Paper>
  );
}
