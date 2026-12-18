import { AppShell, Burger, Button, Group, Loader, NavLink, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconActivity, IconBox, IconBrandPython, IconFileCode, IconFolders, IconHeartbeat, IconListDetails, IconLogout, IconServer2, IconUser, IconUsers } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigation } from 'react-router-dom';
import { useLogout, useMe } from './lib/session';
import { ErrorAlert, PageLoader } from './lib/ui';
import { texts } from './texts';

export function Shell() {
  const me = useMe();
  const logout = useLogout();
  const location = useLocation();
  const navigation = useNavigation();
  const [opened, { toggle, close }] = useDisclosure();

  if (me.isPending) return <PageLoader />;
  if (me.isError) return <ErrorAlert error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) {
    const next = location.pathname + location.search;
    return <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />;
  }
  const user = me.data;

  const item = (to: string, label: string, icon: ReactNode, exact = false) => {
    const active = exact ? location.pathname === to : location.pathname === to || location.pathname.startsWith(`${to}/`);
    return <NavLink key={to} component={Link} to={to} label={label} leftSection={icon} active={active} onClick={close} />;
  };
  const projectsActive = location.pathname === '/' || location.pathname.startsWith('/p/');

  return (
    <AppShell header={{ height: 52 }} navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label={texts.nav.menu} />
            <Text fw={700}>{texts.app}</Text>
            {navigation.state === 'loading' && <Loader size="xs" />}
          </Group>
          <Group gap="xs" wrap="nowrap">
            <Text size="sm" c="dimmed" visibleFrom="xs">
              {user.name || user.login}
            </Text>
            <Button
              size="xs"
              variant="subtle"
              color="gray"
              leftSection={<IconLogout size={16} />}
              loading={logout.isPending}
              onClick={() => logout.mutate()}
            >
              {texts.nav.logout}
            </Button>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        <NavLink component={Link} to="/" label={texts.nav.projects} leftSection={<IconFolders size={18} />} active={projectsActive} onClick={close} />
        {item('/profile', texts.nav.profile, <IconUser size={18} />)}
        {user.is_admin && (
          <>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600} mt="md" mb={4} px="sm">
              {texts.nav.admin}
            </Text>
            {item('/admin/status', texts.nav.status, <IconHeartbeat size={18} />)}
            {item('/admin/scripts', texts.nav.scripts, <IconFileCode size={18} />)}
            {item('/admin/users', texts.nav.users, <IconUsers size={18} />)}
            {item('/admin/servers', texts.nav.servers, <IconServer2 size={18} />)}
            {item('/admin/projects', texts.nav.adminProjects, <IconBox size={18} />)}
            {item('/admin/dev', texts.nav.adminDev, <IconActivity size={18} />)}
            {item('/admin/python', texts.nav.python, <IconBrandPython size={18} />)}
            {item('/admin/audit', texts.nav.audit, <IconListDetails size={18} />)}
          </>
        )}
      </AppShell.Navbar>
      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
