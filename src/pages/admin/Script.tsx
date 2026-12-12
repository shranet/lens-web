import { useEffect, useMemo, useRef } from 'react';
import { Anchor, Badge, Group, Paper, Stack, Tabs, Text, Title } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { get } from '@/lib/api';
import { highlightLines, type CodeLanguage } from '@/lib/highlight';
import { parseLineHash, scriptTab, type ScriptTab } from '@/lib/logic';
import type { ScriptDetail } from '@/lib/types';
import { CopyIcon, ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';
import { scriptStatusColor } from './scriptStatus';

// Bitta skript: örnatilgan (papkadagi), repodagi va farq — rang bilan, qator raqamlari havola (`?tab=…#L12`).
export default function AdminScriptPage() {
  const { name = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['admin-script', name], queryFn: () => get<ScriptDetail>(`/admin/scripts/${encodeURIComponent(name)}`) });

  const back = (
    <Anchor component={Link} to="/admin/scripts" size="sm">
      <Group gap={4} wrap="nowrap">
        <IconArrowLeft size={14} />
        {texts.admin.scriptBack}
      </Group>
    </Anchor>
  );
  if (q.isPending) return <PageLoader />;
  if (q.isError)
    return (
      <Stack align="flex-start">
        {back}
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      </Stack>
    );

  const d = q.data;
  const tab = scriptTab(params.get('tab'), d);
  const select = (v: string | null) => {
    if (v) void navigate({ search: `?tab=${v}` }, { replace: true });
  };
  return (
    <Stack>
      {back}
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Stack gap={4}>
          <Group gap="sm">
            <Title order={3} ff="monospace">
              {d.name}
            </Title>
            <Badge variant="light" color={scriptStatusColor[d.status] ?? 'gray'}>
              {texts.admin.scriptStatus[d.status] ?? d.status}
            </Badge>
          </Group>
          {d.role && (
            <Text size="sm" c="dimmed">
              {d.role}
            </Text>
          )}
        </Stack>
      </Group>
      <Tabs value={tab} onChange={select} keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="installed">{texts.admin.scriptTabs.installed}</Tabs.Tab>
          <Tabs.Tab value="reference">{texts.admin.scriptTabs.reference}</Tabs.Tab>
          <Tabs.Tab value="diff">{texts.admin.scriptTabs.diff}</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="installed" pt="sm">
          <Panel text={d.installed} empty={texts.admin.scriptNoInstalled} language="bash" tab="installed" />
        </Tabs.Panel>
        <Tabs.Panel value="reference" pt="sm">
          <Panel text={d.reference} empty={texts.admin.scriptNoReference} language="bash" tab="reference" />
        </Tabs.Panel>
        <Tabs.Panel value="diff" pt="sm">
          <Panel text={d.diff || null} empty={texts.admin.scriptNoDiff} language="diff" tab="diff" />
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}

function Panel({ text, empty, language, tab }: { text: string | null; empty: string; language: CodeLanguage; tab: ScriptTab }) {
  if (text === null)
    return (
      <Text size="sm" c="dimmed">
        {empty}
      </Text>
    );
  return <CodeView text={text} language={language} tab={tab} />;
}

function CodeView({ text, language, tab }: { text: string; language: CodeLanguage; tab: ScriptTab }) {
  const lines = useMemo(() => highlightLines(text, language), [text, language]);
  const location = useLocation();
  const navigate = useNavigate();
  const active = parseLineHash(location.hash);

  // Sahifa havola bilan oçilganda — öşa qatorga (bir marta; qator raqamini bosganda sakramaydi).
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current) return;
    scrolled.current = true;
    if (active !== null) document.getElementById(`L${active}`)?.scrollIntoView({ block: 'center' });
  }, [active]);

  return (
    <Paper withBorder>
      <Group justify="space-between" px="sm" py={4} className="code-head">
        <Text size="xs" c="dimmed">
          {texts.admin.scriptLines(lines.length)}
        </Text>
        <CopyIcon value={text} />
      </Group>
      <div className="code-view">
        <table>
          <tbody>
            {lines.map((html, i) => {
              const n = i + 1;
              return (
                <tr key={n} id={`L${n}`} className={n === active ? 'active' : undefined}>
                  <td className="code-num">
                    <a
                      href={`?tab=${tab}#L${n}`}
                      aria-label={texts.admin.scriptLineLink(n)}
                      onClick={(e) => {
                        e.preventDefault();
                        void navigate({ search: `?tab=${tab}`, hash: `#L${n}` }, { replace: true });
                      }}
                    >
                      {n}
                    </a>
                  </td>
                  <td className="code-text" dangerouslySetInnerHTML={{ __html: html || ' ' }} />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Paper>
  );
}
