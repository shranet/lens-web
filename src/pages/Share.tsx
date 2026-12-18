import { Alert, Button, Center, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconDownload, IconFile } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { ApiError, get, seg } from '@/lib/api';
import { fmtSize } from '@/lib/files';
import { fmtTime } from '@/lib/logic';
import type { SharedFileInfo } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

// Ulaşilgan fayl (login siz): nomi, hajmi, muddati va «Yuklab oliş». Token faqat şu faylni beradi.

const t = texts.share;

export default function SharePage() {
  const token = useParams().token ?? '';
  const q = useQuery({ queryKey: ['share', token], queryFn: () => get<SharedFileInfo>(`/share/${seg(token)}`), retry: false });

  return (
    <Center mih="100vh" p="md">
      <Paper withBorder p="lg" w="100%" maw={480}>
        <Title order={4} mb="md">
          {t.pageTitle}
        </Title>
        {q.isPending ? (
          <PageLoader />
        ) : q.isError ? (
          q.error instanceof ApiError && q.error.status === 404 ? (
            <Alert color="red">{t.invalid}</Alert>
          ) : (
            <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
          )
        ) : (
          <Stack>
            <Group gap="xs" wrap="nowrap">
              <IconFile size={20} />
              <Text fw={600} style={{ wordBreak: 'break-all' }}>
                {q.data.name}
              </Text>
            </Group>
            <Text size="sm" c="dimmed">
              {t.size}: {fmtSize(q.data.size)}
            </Text>
            <Button component="a" href={`/api/share/${seg(token)}/download`} leftSection={<IconDownload size={16} />}>
              {t.download}
            </Button>
            <Text size="xs" c="dimmed">
              {t.pageUntil(fmtTime(q.data.expires_at))}
            </Text>
          </Stack>
        )}
      </Paper>
    </Center>
  );
}
