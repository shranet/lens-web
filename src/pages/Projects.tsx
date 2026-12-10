import { Badge, Card, Group, SimpleGrid, Text, Title } from '@mantine/core';
import { IconFolder } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { get, seg } from '@/lib/api';
import type { ProjectListItem } from '@/lib/types';
import { ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

export default function Projects() {
  const q = useQuery({ queryKey: ['projects'], queryFn: () => get<ProjectListItem[]>('/projects') });

  return (
    <>
      <Title order={3} mb="md">
        {texts.projects.title}
      </Title>
      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.length === 0 ? (
        <Text c="dimmed">{texts.projects.empty}</Text>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
          {q.data.map((p) => (
            <Card key={p.folder} withBorder component={Link} to={`/p/${seg(p.folder)}`} padding="md">
              <Group gap="xs" wrap="nowrap" mb="xs">
                <IconFolder size={18} />
                <Text fw={600} truncate>
                  {p.folder}
                </Text>
              </Group>
              <Group gap={4}>
                {p.targets.length === 0 ? (
                  <Text size="xs" c="dimmed">
                    {texts.projects.noTargets}
                  </Text>
                ) : (
                  p.targets.map((t) => (
                    <Badge key={t} variant="light" size="sm">
                      {t}
                    </Badge>
                  ))
                )}
              </Group>
            </Card>
          ))}
        </SimpleGrid>
      )}
    </>
  );
}
