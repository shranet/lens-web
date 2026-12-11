import { useState, type FormEvent } from 'react';
import { Alert, Badge, Button, Checkbox, Group, NumberInput, Paper, ScrollArea, Select, Stack, Text, TextInput } from '@mantine/core';
import { IconEye } from '@tabler/icons-react';
import { useMutation } from '@tanstack/react-query';
import { post, seg } from '@/lib/api';
import { clampLines, logSources, sinceOptions } from '@/lib/logic';
import type { LogSection, LogsResult, ProjectDetail } from '@/lib/types';
import { ErrorAlert } from '@/lib/ui';
import { texts } from '@/texts';
import { TargetSelect, defaultTarget } from './common';

export function LogsTab({ project, isAdmin }: { project: ProjectDetail; isAdmin: boolean }) {
  const folder = project.folder;
  const [target, setTarget] = useState<string | null>(() => defaultTarget(project));
  const [sources, setSources] = useState<string[]>(['overview']);
  const [app, setApp] = useState('');
  const [since, setSince] = useState('1h');
  const [lines, setLines] = useState<number>(200);
  const [grep, setGrep] = useState('');
  const [fullPii, setFullPii] = useState(false);

  const m = useMutation({
    mutationFn: () =>
      post<LogsResult>(`/projects/${seg(folder)}/logs`, {
        target,
        sources,
        app: app.trim(),
        since,
        lines: clampLines(lines),
        grep,
        full_pii: isAdmin && fullPii,
      }),
    meta: { silent: true },
  });

  if (project.targets.length === 0) return <Alert color="yellow">{texts.project.noTargets}</Alert>;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (target && sources.length) m.mutate();
  };

  return (
    <Stack>
      {!project.log_conf.present && <Alert color="yellow">{texts.logs.noLogConf}</Alert>}
      {project.log_conf.error && <Alert color="red">{project.log_conf.error}</Alert>}
      {project.log_conf.present && !project.log_conf.applied_sha && <Alert color="yellow">{texts.info.logNotAppliedHint}</Alert>}
      {project.log_conf.applied_sha && project.log_conf.sha && project.log_conf.applied_sha !== project.log_conf.sha && (
        <Alert color="orange">{texts.info.logChangedHint}</Alert>
      )}
      <Paper withBorder p="sm">
        <form onSubmit={submit}>
          <Stack gap="sm">
            <Checkbox.Group label={texts.logs.sources} value={sources} onChange={setSources}>
              <Group gap="md" mt={6}>
                {logSources.map((s) => (
                  <Checkbox key={s} value={s} label={texts.logs.sourceNames[s] ?? s} />
                ))}
              </Group>
            </Checkbox.Group>
            <Group align="flex-end" gap="sm">
              <TargetSelect project={project} value={target} onChange={setTarget} />
              <TextInput
                label={texts.logs.app}
                description={texts.logs.appHint}
                value={app}
                onChange={(e) => setApp(e.currentTarget.value)}
                w={200}
              />
              <Select label={texts.logs.since} data={sinceOptions} value={since} onChange={(v) => v && setSince(v)} allowDeselect={false} w={110} />
              <NumberInput
                label={texts.logs.lines}
                min={1}
                max={1000}
                value={lines}
                onChange={(v) => setLines(clampLines(v))}
                w={110}
              />
              <TextInput label={texts.logs.grep} maxLength={200} value={grep} onChange={(e) => setGrep(e.currentTarget.value)} w={220} />
            </Group>
            {isAdmin && (
              <Checkbox label={texts.logs.fullPii} color="red" checked={fullPii} onChange={(e) => setFullPii(e.currentTarget.checked)} />
            )}
            <Group>
              <Button type="submit" leftSection={<IconEye size={16} />} loading={m.isPending} disabled={!target || !sources.length}>
                {texts.logs.show}
              </Button>
              {m.data && (
                <Text size="sm" c="dimmed">
                  {texts.db.ms(m.data.ms)}
                </Text>
              )}
            </Group>
          </Stack>
        </form>
      </Paper>
      {m.isError && <ErrorAlert error={m.error} />}
      {m.data?.sections.map((s, i) => <Section key={`${s.source}-${i}`} section={s} />)}
    </Stack>
  );
}

function Section({ section }: { section: LogSection }) {
  const ok = section.status === 'ok' || section.status === '';
  return (
    <Paper withBorder>
      <Group gap="xs" px="sm" py={6}>
        <Text fw={600} size="sm">
          {texts.logs.sourceNames[section.source] ?? section.source}
        </Text>
        {section.status && (
          <Badge size="sm" variant="light" color={ok ? 'green' : 'red'}>
            {section.status}
          </Badge>
        )}
        {section.truncated && (
          <Badge size="sm" variant="light" color="yellow">
            {texts.logs.truncated}
          </Badge>
        )}
      </Group>
      <ScrollArea.Autosize mah={420} type="auto">
        <pre className="log-box">{section.content || texts.logs.empty}</pre>
      </ScrollArea.Autosize>
    </Paper>
  );
}
