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
import { filterSchema, groupSchema, isRunShortcut, type SchemaObject } from '@/lib/logic';
import type { ProjectDetail, QueryResult, Rows } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';
import { ApplyBadge, ApplyButton, TargetSelect, defaultTarget } from './common';

export function DbTab({ project, isAdmin }: { project: ProjectDetail; isAdmin: boolean }) {
  const folder = project.folder;
  const [target, setTarget] = useState<string | null>(() => defaultTarget(project));
  const [db, setDb] = useState<string | null>(null);
  const [sql, setSql] = useState('');

  const dbs = useQuery({
    queryKey: ['db-list', folder, target],
    queryFn: () => get<{ databases: string[] }>(`/projects/${seg(folder)}/db?target=${seg(target ?? '')}`),
    enabled: !!target && project.db_conf.present,
  });
  const dbList = dbs.data?.databases ?? [];
  const dbValue = db && dbList.includes(db) ? db : (dbList[0] ?? null);

  const run = useMutation({
    mutationFn: (v: { target: string; db: string; sql: string }) => post<QueryResult>(`/projects/${seg(folder)}/db/query`, v),
    meta: { silent: true },
  });
  const canRun = !!target && !!dbValue && sql.trim() !== '' && !run.isPending;
  const exec = () => {
    if (canRun && target && dbValue) run.mutate({ target, db: dbValue, sql });
  };

  if (project.targets.length === 0) return <Alert color="yellow">{texts.project.noTargets}</Alert>;
  const targetObj = project.targets.find((t) => t.name === target);

  return (
    <Stack>
      {!project.db_conf.present && <Alert color="yellow">{texts.db.noConf}</Alert>}
      {project.db_conf.error && (
        <Alert color="red" title={texts.db.confError}>
          <Text size="sm" className="mono-box">
            {project.db_conf.error}
          </Text>
        </Alert>
      )}
      <Group align="flex-end" gap="sm">
        <TargetSelect project={project} value={target} onChange={setTarget} />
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
        {targetObj && <ApplyBadge target={targetObj} conf={project.db_conf} />}
        {isAdmin && target && project.db_conf.present && !project.db_conf.error && <ApplyButton folder={folder} target={target} />}
      </Group>
      {dbs.isError && <ErrorAlert error={dbs.error} onRetry={() => void dbs.refetch()} />}

      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 4, lg: 3 }}>
          {target && dbValue ? (
            <SchemaPanel folder={folder} target={target} db={dbValue} onInsert={(obj) => setSql(`SELECT *\nFROM ${obj}\nLIMIT 50`)} />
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

function SchemaPanel({ folder, target, db, onInsert }: { folder: string; target: string; db: string; onInsert: (obj: string) => void }) {
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const q = useQuery({
    queryKey: ['db-schema', folder, target, db],
    queryFn: () => get<Rows>(`/projects/${seg(folder)}/db/schema?target=${seg(target)}&db=${seg(db)}`),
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
