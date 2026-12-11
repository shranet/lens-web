import { useState, type FormEvent } from 'react';
import { Alert, Button, Center, Paper, PasswordInput, Stack, TextInput, Title } from '@mantine/core';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '@/lib/api';
import { useLogin, useMe } from '@/lib/session';
import { PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

/** Faqat panel içidagi yól (open redirect yóq). */
function safeNext(v: string | null): string {
  return v && v.startsWith('/') && !v.startsWith('//') ? v : '/';
}

export default function Login() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ login: '', password: '' });
  const next = safeNext(params.get('next'));

  if (me.isPending) return <PageLoader />;
  if (me.data) return <Navigate to={next} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate(form, { onSuccess: () => navigate(next, { replace: true }) });
  };

  return (
    <Center mih="100vh" p="md">
      <Paper withBorder p="lg" w="100%" maw={360}>
        <form onSubmit={submit}>
          <Stack>
            <Title order={3}>
              {texts.app} — {texts.login.title}
            </Title>
            {login.isError && <Alert color="red">{errorMessage(login.error)}</Alert>}
            <TextInput
              label={texts.login.login}
              autoComplete="username"
              required
              autoFocus
              value={form.login}
              onChange={(e) => setForm({ ...form, login: e.currentTarget.value })}
            />
            <PasswordInput
              label={texts.login.password}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.currentTarget.value })}
            />
            <Button type="submit" loading={login.isPending}>
              {texts.login.submit}
            </Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}
