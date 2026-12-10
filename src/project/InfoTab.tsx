import type { ReactNode } from 'react';
import { Alert, Badge, Code, Group, Paper, ScrollArea, Spoiler, Stack, Table, Text, Title } from '@mantine/core';
import { fmtTime, shortSha } from '@/lib/logic';
import type { ProjectDetail } from '@/lib/types';
import { texts } from '@/texts';
import { ApplyBadge, ApplyButton } from './common';

function Present({ ok }: { ok: boolean }) {
  return (
    <Badge variant="light" color={ok ? 'green' : 'gray'}>
      {ok ? texts.info.present : texts.info.absent}
    </Badge>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper withBorder p="sm">
      <Title order={5} mb="xs">
        {title}
      </Title>
      {children}
    </Paper>
  );
}

export function InfoTab({ project: p, isAdmin }: { project: ProjectDetail; isAdmin: boolean }) {
  const canApply = p.db_conf.present && !p.db_conf.error;
  return (
    <Stack>
      <Block title={texts.info.targets}>
        {p.targets.length === 0 ? (
          <Text size="sm" c="dimmed">
            {texts.project.noTargets}
          </Text>
        ) : (
          <ScrollArea type="auto">
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{texts.project.target}</Table.Th>
                  <Table.Th>{texts.info.kind}</Table.Th>
                  <Table.Th>{texts.info.server}</Table.Th>
                  <Table.Th>{texts.info.appliedSha}</Table.Th>
                  <Table.Th>{texts.info.appliedAt}</Table.Th>
                  <Table.Th>{texts.info.status}</Table.Th>
                  {isAdmin && <Table.Th />}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {p.targets.map((t) => (
                  <Table.Tr key={t.name}>
                    <Table.Td>{t.name}</Table.Td>
                    <Table.Td>{t.kind}</Table.Td>
                    <Table.Td ff="monospace">{t.server}</Table.Td>
                    <Table.Td ff="monospace">{shortSha(t.applied_sha)}</Table.Td>
                    <Table.Td>{fmtTime(t.applied_at)}</Table.Td>
                    <Table.Td>
                      <ApplyBadge target={t} conf={p.db_conf} />
                    </Table.Td>
                    {isAdmin && <Table.Td>{canApply && <ApplyButton folder={p.folder} target={t.name} />}</Table.Td>}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </ScrollArea>
        )}
      </Block>

      <Block title={texts.info.dbConf}>
        <Stack gap="xs">
          <Group gap="xs">
            <Present ok={p.db_conf.present} />
            {p.db_conf.sha && (
              <Text size="xs" ff="monospace" c="dimmed">
                sha {shortSha(p.db_conf.sha)}
              </Text>
            )}
          </Group>
          {p.db_conf.error && <Alert color="red">{p.db_conf.error}</Alert>}
          {p.db_conf.dbs.length > 0 && (
            <Group gap={4}>
              <Text size="sm">{texts.info.dbs}:</Text>
              {p.db_conf.dbs.map((d) => (
                <Badge key={d} variant="outline" size="sm">
                  {d}
                </Badge>
              ))}
            </Group>
          )}
          {p.db_conf.text && (
            <Spoiler maxHeight={120} showLabel="▼" hideLabel="▲">
              <Code block className="log-box">
                {p.db_conf.text}
              </Code>
            </Spoiler>
          )}
        </Stack>
      </Block>

      <Block title={texts.info.logConf}>
        <Group gap="xs">
          <Present ok={p.log_conf.present} />
          {p.log_conf.project && (
            <Text size="sm" ff="monospace">
              {texts.info.project} {p.log_conf.project}
            </Text>
          )}
        </Group>
        {p.log_conf.error && (
          <Alert color="red" mt="xs">
            {p.log_conf.error}
          </Alert>
        )}
      </Block>

      <Block title={texts.info.devbox}>
        <Present ok={p.devbox.present} />
        {p.devbox.error && (
          <Alert color="red" mt="xs">
            {p.devbox.error}
          </Alert>
        )}
      </Block>

      <Block title={texts.info.repos}>
        <Stack gap={4}>
          <Text size="sm">
            {texts.info.docsRepo}: <Code>{p.docs_repo || texts.common.none}</Code>
          </Text>
          <Group gap={4}>
            {p.repos.map((r) => (
              <Badge key={r} variant="light" color="gray" tt="none">
                {r}
              </Badge>
            ))}
          </Group>
        </Stack>
      </Block>

      {p.members && (
        <Block title={texts.info.members}>
          {p.members.length === 0 ? (
            <Text size="sm" c="dimmed">
              {texts.info.noMembers}
            </Text>
          ) : (
            <Group gap={4}>
              {p.members.map((m) => (
                <Badge key={m.id} variant="light" tt="none">
                  {m.name ? `${m.name} (${m.login})` : m.login}
                </Badge>
              ))}
            </Group>
          )}
        </Block>
      )}
    </Stack>
  );
}
