import { Button, Group, Tabs, Title } from '@mantine/core';
import { IconContainer, IconDatabase, IconFileText, IconFolder, IconGitCompare, IconInfoCircle } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { get, seg } from '@/lib/api';
import { useMe } from '@/lib/session';
import type { ProjectDetail } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { DbTab } from '@/project/DbTab';
import { DevTab } from '@/project/DevTab';
import { FilesTab } from '@/project/FilesTab';
import { InfoTab } from '@/project/InfoTab';
import { projectKey } from '@/project/common';
import { LogsTab } from '@/project/LogsTab';
import { texts } from '@/texts';

// Standart — «Ma'lumot» (proyekt papkasidan, serverga ulanmaydi). Faqat tanlangan tab mount qilinadi (keepMounted
// false): baza, loglar va dev konteyner sörovlari tab oçilgandagina ketadi.
const tabs = ['info', 'db', 'logs', 'files', 'dev'] as const;
type Tab = (typeof tabs)[number];

export default function Project() {
  const { folder = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = (tabs as readonly string[]).includes(raw ?? '') ? (raw as Tab) : 'info';
  const me = useMe();
  const isAdmin = !!me.data?.is_admin;
  const q = useQuery({ queryKey: projectKey(folder), queryFn: () => get<ProjectDetail>(`/projects/${seg(folder)}`) });

  return (
    <>
      <Group mb="sm" justify="space-between">
        <Title order={3}>{folder}</Title>
        <Button component={Link} to={`/p/${seg(folder)}/diff`} size="xs" variant="light" leftSection={<IconGitCompare size={16} />}>
          {texts.diff.open}
        </Button>
      </Group>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Tabs value={tab} keepMounted={false} onChange={(v) => setParams(v && v !== 'info' ? { tab: v } : {}, { replace: true })}>
          <Tabs.List mb="md">
            <Tabs.Tab value="info" leftSection={<IconInfoCircle size={16} />}>
              {texts.project.tabs.info}
            </Tabs.Tab>
            <Tabs.Tab value="db" leftSection={<IconDatabase size={16} />}>
              {texts.project.tabs.db}
            </Tabs.Tab>
            <Tabs.Tab value="logs" leftSection={<IconFileText size={16} />}>
              {texts.project.tabs.logs}
            </Tabs.Tab>
            <Tabs.Tab value="files" leftSection={<IconFolder size={16} />}>
              {texts.project.tabs.files}
            </Tabs.Tab>
            <Tabs.Tab value="dev" leftSection={<IconContainer size={16} />}>
              {texts.project.tabs.dev}
            </Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="info">
            <InfoTab project={q.data} isAdmin={isAdmin} />
          </Tabs.Panel>
          <Tabs.Panel value="db">
            <DbTab project={q.data} isAdmin={isAdmin} />
          </Tabs.Panel>
          <Tabs.Panel value="logs">
            <LogsTab project={q.data} isAdmin={isAdmin} />
          </Tabs.Panel>
          <Tabs.Panel value="files">
            <FilesTab project={q.data} />
          </Tabs.Panel>
          <Tabs.Panel value="dev">
            <DevTab project={q.data} />
          </Tabs.Panel>
        </Tabs>
      )}
    </>
  );
}
