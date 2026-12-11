import type { ReactNode } from 'react';
import { Alert, Badge, Code, Group, Paper, Spoiler, Stack, Table, Text, Title } from '@mantine/core';
import { fmtTime, hostPort, shortSha } from '@/lib/logic';
import type { ProjectDetail } from '@/lib/types';
import { texts } from '@/texts';
import { ApplyBadge, ApplyButton, LogApplyButton } from './common';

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
  return (
    <Stack>
      <Block title={texts.info.server}>
        {p.server ? (
          <Group gap="xs">
            <Text size="sm" fw={600}>
              {p.server.name}
            </Text>
            <Text size="sm" ff="monospace" c="dimmed">
              {hostPort(p.server.host, p.server.port)}
            </Text>
            <Badge variant="light" color={p.server.verified ? 'green' : 'orange'}>
              {p.server.verified ? texts.info.verified : texts.info.unverified}
            </Badge>
          </Group>
        ) : (
          <Stack gap={2}>
            <Text size="sm">{texts.project.noServer}</Text>
            <Text size="xs" c="dimmed">
              {texts.project.noServerHint}
            </Text>
          </Stack>
        )}
      </Block>

      <Block title={texts.info.dbConf}>
        <Stack gap="xs">
          <Group gap="xs">
            <Present ok={p.db_conf.present} />
            <ApplyBadge applied={p.db_conf} conf={p.db_conf} />
            {isAdmin && p.db_conf.present && <ApplyButton project={p} />}
          </Group>
          {p.db_conf.error && <Alert color="red">{p.db_conf.error}</Alert>}
          <Table w="auto">
            <Table.Tbody>
              <Table.Tr>
                <Table.Td>{texts.info.gitVersion}</Table.Td>
                <Table.Td ff="monospace" c="dimmed">
                  {shortSha(p.db_conf.sha)}
                </Table.Td>
                <Table.Td />
              </Table.Tr>
              <Table.Tr>
                <Table.Td>{texts.info.appliedVersion}</Table.Td>
                <Table.Td ff="monospace" c="dimmed">
                  {shortSha(p.db_conf.applied_sha)}
                </Table.Td>
                <Table.Td>{fmtTime(p.db_conf.applied_at)}</Table.Td>
              </Table.Tr>
            </Table.Tbody>
          </Table>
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
        <Stack gap="xs">
          <Group gap="xs">
            <Present ok={p.log_conf.present} />
            <ApplyBadge applied={p.log_conf} conf={p.log_conf} />
            {isAdmin && p.log_conf.present && !p.log_conf.error && p.log_conf.applied_sha !== p.log_conf.sha && (
              <LogApplyButton folder={p.folder} conf={p.log_conf} />
            )}
          </Group>
          {p.log_conf.error && <Alert color="red">{p.log_conf.error}</Alert>}
          <Table w="auto">
            <Table.Tbody>
              <Table.Tr>
                <Table.Td>{texts.info.gitVersion}</Table.Td>
                <Table.Td ff="monospace">{p.log_conf.project ? `${texts.info.project} ${p.log_conf.project}` : texts.common.none}</Table.Td>
                <Table.Td ff="monospace" c="dimmed">
                  {shortSha(p.log_conf.sha)}
                </Table.Td>
                <Table.Td />
              </Table.Tr>
              <Table.Tr>
                <Table.Td>{texts.info.appliedVersion}</Table.Td>
                <Table.Td ff="monospace">
                  {p.log_conf.applied_project ? `${texts.info.project} ${p.log_conf.applied_project}` : texts.common.none}
                </Table.Td>
                <Table.Td ff="monospace" c="dimmed">
                  {shortSha(p.log_conf.applied_sha)}
                </Table.Td>
                <Table.Td>{fmtTime(p.log_conf.applied_at)}</Table.Td>
              </Table.Tr>
            </Table.Tbody>
          </Table>
          {p.log_conf.text && (
            <Spoiler maxHeight={80} showLabel="▼" hideLabel="▲">
              <Code block className="log-box">
                {p.log_conf.text}
              </Code>
            </Spoiler>
          )}
        </Stack>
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
            {texts.info.docsRepo}:{' '}
            <Code>{p.docs_repo === '.' ? texts.info.rootRepo(p.folder) : p.docs_repo || texts.common.none}</Code>
          </Text>
          <Text size="sm" c="dimmed">
            {texts.info.repoCount(p.repos.length)}
          </Text>
          <Group gap={4}>
            {p.repos.map((r) => (
              <Badge key={r} variant="light" color={r === p.docs_repo ? 'blue' : 'gray'} tt="none">
                {r === '.' ? texts.info.rootRepo(p.folder) : r}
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
