import { useState } from 'react';
import { Alert, Button, Center, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconPlugConnected } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router-dom';
import { post } from '@/lib/api';
import { claudeCallbacks, isAllowedRedirect, parseAuthorize } from '@/lib/logic';
import { useMe } from '@/lib/session';
import type { OAuthClientInfo } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

// OAuth rozilik sahifasi: /oauth/authorize (backend) şu yerga yuboradi. Kirilmagan bólsa — /login va qaytiş.
// Backend parametrlarni /api/oauth/check da qayta tekşiradi; javob manzili — faqat róyxatdagi loopback URI yoki
// Claude connector callback i.

export default function Authorize() {
  const me = useMe();
  const location = useLocation();
  const { params, missing } = parseAuthorize(location.search);

  if (me.isPending) return <PageLoader />;
  if (me.isError) return <ErrorAlert error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;

  return (
    <Center mih="100vh" p="md">
      <Paper withBorder p="lg" w="100%" maw={480}>
        {missing.length > 0 ? (
          <Alert color="red">{texts.oauth.badRequest}</Alert>
        ) : (
          <Consent params={params} user={me.data.name || me.data.login} login={me.data.login} />
        )}
      </Paper>
    </Center>
  );
}

function Consent({ params, user, login }: { params: ReturnType<typeof parseAuthorize>['params']; user: string; login: string }) {
  const [done, setDone] = useState(false);
  const check = useQuery({
    queryKey: ['oauth-check', params],
    queryFn: () => post<OAuthClientInfo>('/oauth/check', params),
    retry: false,
  });
  const decide = useMutation({
    mutationFn: async (approve: boolean) => {
      const r = await post<{ redirect: string }>('/oauth/approve', { ...params, approve });
      if (!isAllowedRedirect(r.redirect)) throw new Error(texts.oauth.badRedirect);
      return r.redirect;
    },
    meta: { silent: true },
    onSuccess: (redirect) => {
      setDone(true);
      window.location.assign(redirect);
    },
  });

  if (check.isPending) return <PageLoader />;
  if (check.isError) return <ErrorAlert error={check.error} />;
  const c = check.data;
  return (
    <Stack>
      <Group gap="xs">
        <IconPlugConnected size={22} />
        <Title order={4}>
          {texts.app} — {texts.oauth.title}
        </Title>
      </Group>
      <Text>{texts.oauth.asks(c.client_name)}</Text>
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          {texts.oauth.user}
        </Text>
        <Text fw={500}>
          {user} ({login})
        </Text>
      </Stack>
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          {texts.oauth.grants}
        </Text>
        <Text>{texts.oauth.grantText}</Text>
      </Stack>
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          {texts.oauth.redirect}
        </Text>
        <Text ff="monospace" fz="sm" style={{ wordBreak: 'break-all' }}>
          {c.redirect_uri}
        </Text>
        <Text size="xs" c="dimmed">
          {claudeCallbacks.includes(c.redirect_uri) ? texts.oauth.redirectHintClaude : texts.oauth.redirectHint}
        </Text>
      </Stack>
      <Text size="xs" c="dimmed">
        {texts.oauth.lifetime}
      </Text>
      {decide.isError && <ErrorAlert error={decide.error} />}
      {done ? (
        <Alert color="green">{claudeCallbacks.includes(c.redirect_uri) ? texts.oauth.doneClaude : texts.oauth.done}</Alert>
      ) : (
        <Group justify="flex-end">
          <Button variant="default" disabled={decide.isPending} onClick={() => decide.mutate(false)}>
            {texts.oauth.deny}
          </Button>
          <Button loading={decide.isPending} onClick={() => decide.mutate(true)}>
            {texts.oauth.approve}
          </Button>
        </Group>
      )}
    </Stack>
  );
}
