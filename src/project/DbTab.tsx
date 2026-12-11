import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Grid,
  Group,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { IconChevronDown, IconChevronRight, IconPlayerPlay, IconSearch, IconTableImport } from '@tabler/icons-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { get, post, seg } from '@/lib/api';
import { applyStatus, filterSchema, groupSchema, isRunShortcut, serverState, type SchemaObject } from '@/lib/logic';
import type { ProjectDetail, QueryResult, Rows } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';
import { ApplyBadge, ApplyButton, ServerAlert } from './common';

export function DbTab({ project, isAdmin }: { project: ProjectDetail; isAdmin: boolean }) {
  const folder = project.folder;
  const [db, setDb] = useState<string | null>(null);
  const [sql, setSql] = useState('');

  const serverOk = serverState(project.server) === 'ok';
  const dbs = useQuery({
    queryKey: ['db-list', folder],
    queryFn: () => get<{ databases: string[] }>(`/projects/${seg(folder)}/db`),
    enabled: serverOk && project.db_conf.present,
  });
  const dbList = dbs.data?.databases ?? [];
  const dbValue = db && dbList.includes(db) ? db : (dbList[0] ?? null);

  const run = useMutation({
    mutationFn: (v: { db: string; sql: string }) => post<QueryResult>(`/projects/${seg(folder)}/db/query`, v),
    meta: { silent: true },
  });
  const canRun = !!dbValue && sql.trim() !== '' && !run.isPending;
  const exec = () => {
    if (canRun && dbValue) run.mutate({ db: dbValue, sql });
  };
  const applied = applyStatus(project.db_conf, project.db_conf);

  return (
    <Stack>
      <ServerAlert project={project} />
      {!project.db_conf.present && <Alert color="yellow">{texts.db.noConf}</Alert>}
      {project.db_conf.error && (
        <Alert color="red" title={texts.db.confError}>
          <Text size="sm" className="mono-box">
            {project.db_conf.error}
          </Text>
        </Alert>
      )}
      {serverOk && applied === 'not_applied' && <Alert color="yellow">{texts.db.notAppliedHint}</Alert>}
      {serverOk && applied === 'changed' && <Alert color="orange">{texts.db.changedHint}</Alert>}
      {serverOk && (
        <>
          <Group align="flex-end" gap="sm">
            <Select
              label={texts.db.database}
              data={dbList}
              value={dbValue}
              onChange={setDb}
              allowDeselect={false}
              w={220}
              disabled={!dbList.length}
              rightSection={dbs.isFetching ? <Box className="boot-spin" w={14} h={14} /> : undefined}
            />
            <ApplyBadge applied={project.db_conf} conf={project.db_conf} />
            {isAdmin && project.db_conf.present && <ApplyButton project={project} />}
          </Group>
          {dbs.isError && <ErrorAlert error={dbs.error} onRetry={() => void dbs.refetch()} />}

          <Grid gap="md">
            <Grid.Col span={{ base: 12, md: 4, lg: 3 }}>
              {dbValue ? (
                <SchemaPanel folder={folder} db={dbValue} onInsert={(obj) => setSql(`SELECT *\nFROM ${obj}\nLIMIT 50`)} />
              ) : (
                <Text size="sm" c="dimmed">
                  {texts.db.selectFirst}
                </Text>
              )}
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 8, lg: 9 }}>
              <Stack gap="sm">
                <Textarea
                  className="sql-input"
                  label={texts.db.sql}
                  autosize
                  minRows={5}
                  maxRows={18}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={sql}
                  onChange={(e) => setSql(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (isRunShortcut(e)) {
                      e.preventDefault();
                      exec();
                    }
                  }}
                />
                <Group>
                  <Button leftSection={<IconPlayerPlay size={16} />} onClick={exec} disabled={!canRun} loading={run.isPending}>
                    {texts.db.run}
                  </Button>
                  {run.data && (
                    <Text size="sm" c="dimmed">
                      {texts.db.rows(run.data.rows.length)} · {texts.db.ms(run.data.ms)}
                    </Text>
                  )}
                </Group>
                {run.isError && <ErrorAlert error={run.error} />}
                {run.data?.truncated && <Alert color="yellow">{texts.db.truncated}</Alert>}
                {run.data ? <ResultTable data={run.data} /> : !run.isError && <Text size="sm" c="dimmed">{texts.db.noResult}</Text>}
              </Stack>
            </Grid.Col>
          </Grid>
        </>
      )}
    </Stack>
  );
}

function ResultTable({ data }: { data: Rows }) {
  if (data.rows.length === 0) return <Text size="sm">{texts.db.emptyResult}</Text>;
  return (
    <Paper withBorder>
      <ScrollArea.Autosize mah="65vh" type="auto">
        <Table className="result-table" striped highlightOnHover withColumnBorders stickyHeader>
          <Table.Thead>
            <Table.Tr>
              {data.columns.map((c, i) => (
                <Table.Th key={i}>{c}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.rows.map((row, ri) => (
              <Table.Tr key={ri}>
                {row.map((cell, ci) => (
                  <Table.Td key={ci} title={cell} className={cell === 'NULL' ? 'cell-null' : undefined}>
                    {cell}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </ScrollArea.Autosize>
    </Paper>
  );
}

function SchemaPanel({ folder, db, onInsert }: { folder: string; db: string; onInsert: (obj: string) => void }) {
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const q = useQuery({
    queryKey: ['db-schema', folder, db],
    queryFn: () => get<Rows>(`/projects/${seg(folder)}/db/schema?db=${seg(db)}`),
    staleTime: 5 * 60_000,
  });
  const objs = useMemo(() => (q.data ? groupSchema(q.data) : []), [q.data]);
  const shown = useMemo(() => filterSchema(objs, filter), [objs, filter]);

  return (
    <Paper withBorder p="xs">
      <Text size="sm" fw={600} mb={6}>
        {texts.db.schema}
      </Text>
      <TextInput
        size="xs"
        mb="xs"
        placeholder={texts.db.filter}
        leftSection={<IconSearch size={14} />}
        value={filter}
        onChange={(e) => setFilter(e.currentTarget.value)}
      />
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <ScrollArea.Autosize mah="60vh" type="auto">
          <Stack gap={2}>
            {shown.map((o) => (
              <SchemaNode
                key={o.obj}
                obj={o}
                open={!!open[o.obj] || filter.trim() !== ''}
                onToggle={() => setOpen((s) => ({ ...s, [o.obj]: !s[o.obj] }))}
                onInsert={() => onInsert(o.obj)}
              />
            ))}
          </Stack>
        </ScrollArea.Autosize>
      )}
    </Paper>
  );
}

function SchemaNode({ obj, open, onToggle, onInsert }: { obj: SchemaObject; open: boolean; onToggle: () => void; onInsert: () => void }) {
  return (
    <Box>
      <Group gap={4} wrap="nowrap">
        <UnstyledButton onClick={onToggle} flex={1} miw={0}>
          <Group gap={4} wrap="nowrap">
            {open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
            <Text size="xs" ff="monospace" truncate title={obj.obj}>
              {obj.obj}
            </Text>
            {obj.tur && obj.tur !== 'table' && (
              <Badge size="xs" variant="light" color="gray">
                {obj.tur}
              </Badge>
            )}
          </Group>
        </UnstyledButton>
        <Tooltip label={texts.db.insertSelect} withArrow>
          <ActionIcon size="sm" variant="subtle" color="gray" onClick={onInsert} aria-label={texts.db.insertSelect}>
            <IconTableImport size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {open && (
        <Stack gap={0} pl={20} pb={4}>
          {obj.columns.map((c) => (
            <Group key={c.name} gap={6} wrap="nowrap" title={[c.def && `default ${c.def}`, c.cmt].filter(Boolean).join(' · ') || undefined}>
              <Text size="xs" ff="monospace" truncate>
                {c.name}
              </Text>
              <Text size="xs" c="dimmed" ff="monospace" truncate>
                {c.typ}
                {c.nullable === 'NO' || c.nullable === 'false' ? ' not null' : ''}
              </Text>
            </Group>
          ))}
        </Stack>
      )}
    </Box>
  );
}
