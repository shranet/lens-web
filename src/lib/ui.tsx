import { ActionIcon, Alert, Button, Code, CopyButton, Group, ScrollArea, Stack, Text, Tooltip } from '@mantine/core';
import { modals } from '@mantine/modals';
import { IconAlertTriangle, IconCheck, IconCopy } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { browser, errorMessage } from './api';
import { texts } from '@/texts';

/** index.html dagi yuklagiçning ózi (sakraşsiz). */
export function PageLoader() {
  return (
    <div className="boot" role="status" aria-label={texts.common.loading}>
      <div className="boot-spin" />
    </div>
  );
}

export function ErrorAlert({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Alert color="red" icon={<IconAlertTriangle size={18} />} title={texts.common.errorTitle}>
      <Stack gap="xs" align="flex-start">
        <Text size="sm">{errorMessage(error)}</Text>
        {onRetry && (
          <Button size="xs" variant="light" color="red" onClick={onRetry}>
            {texts.common.retry}
          </Button>
        )}
      </Stack>
    </Alert>
  );
}

export function ChunkErrorScreen() {
  return (
    <Alert color="red" icon={<IconAlertTriangle size={18} />} title={texts.chunk.title} m="md">
      <Stack gap="xs" align="flex-start">
        <Text size="sm">{texts.chunk.text}</Text>
        <Button size="xs" variant="light" onClick={() => browser.reload()}>
          {texts.common.retry}
        </Button>
      </Stack>
    </Alert>
  );
}

export function CopyIcon({ value }: { value: string }) {
  return (
    <CopyButton value={value} timeout={1500}>
      {({ copied, copy }) => (
        <Tooltip label={copied ? texts.common.copied : texts.common.copy} withArrow>
          <ActionIcon variant="subtle" color={copied ? 'teal' : 'gray'} onClick={copy} aria-label={texts.common.copy}>
            {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
          </ActionIcon>
        </Tooltip>
      )}
    </CopyButton>
  );
}

/** Monospace blok va nusxa tugmasi. */
export function CopyBlock({ label, value }: { label?: ReactNode; value: string }) {
  return (
    <Stack gap={4}>
      {label && (
        <Text size="sm" fw={500}>
          {label}
        </Text>
      )}
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <Code block className="mono-box">
          {value}
        </Code>
        <CopyIcon value={value} />
      </Group>
    </Stack>
  );
}

export function confirmAction(opts: { title: string; text: string; label?: string; danger?: boolean; onConfirm: () => void }) {
  modals.openConfirmModal({
    title: opts.title,
    children: <Text size="sm">{opts.text}</Text>,
    labels: { confirm: opts.label ?? texts.common.confirm, cancel: texts.common.cancel },
    confirmProps: { color: opts.danger ? 'red' : undefined },
    onConfirm: opts.onConfirm,
  });
}

/** Serverdagi buyruq natijasi (monospace, aylantiriladigan). */
export function openOutputModal(opts: { title: string; ok: boolean; output: string }) {
  modals.open({
    title: opts.title,
    size: 'xl',
    children: (
      <Stack gap="xs">
        <Text size="sm" c={opts.ok ? 'green' : 'red'}>
          {texts.project.applyOutput}
        </Text>
        <ScrollArea.Autosize mah="60vh">
          <Code block className="log-box">
            {opts.output || texts.common.none}
          </Code>
        </ScrollArea.Autosize>
      </Stack>
    ),
  });
}
