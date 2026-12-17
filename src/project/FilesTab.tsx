import { useRef, useState, type DragEvent } from 'react';
import {
  ActionIcon,
  Alert,
  Anchor,
  Breadcrumbs,
  Button,
  Group,
  Menu,
  Paper,
  Progress,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import {
  IconDots,
  IconDownload,
  IconEye,
  IconFile,
  IconFolder,
  IconFolderPlus,
  IconPencil,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { errorMessage, get, post, seg } from '@/lib/api';
import { canView, cleanDir, crumbs, fmtSize, joinPath, nameError, parentPath, rawUrl, uploadFile } from '@/lib/files';
import { fmtTime } from '@/lib/logic';
import { notifyError, notifyOk } from '@/lib/session';
import type { FileEntry, FilesList, ProjectDetail } from '@/lib/types';
import { confirmAction, ErrorAlert, PageLoader } from '@/lib/ui';
import { texts } from '@/texts';

const filesKey = (folder: string, dir: string) => ['files', folder, dir] as const;

interface UploadState {
  name: string;
  sent: number;
  total: number;
  index: number;
  count: number;
}

// Proyekt fayllari: hamma aʼzo köradi va yuklab oladi; yuklaş, papka, nom, öçiriş — faqat admin (backend tekşiradi).
export function FilesTab({ project }: { project: ProjectDetail }) {
  const folder = project.folder;
  const [params, setParams] = useSearchParams();
  const dir = cleanDir(params.get('path'));
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: filesKey(folder, dir),
    queryFn: () => get<FilesList>(`/projects/${seg(folder)}/files?${new URLSearchParams({ path: dir }).toString()}`),
  });
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const canEdit = !!q.data?.can_edit;

  const go = (path: string) => setParams(path ? { tab: 'files', path } : { tab: 'files' });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['files', folder] });

  const op = useMutation({
    mutationFn: ({ action, body }: { action: 'mkdir' | 'rename' | 'delete'; body: Record<string, string> }) =>
      post(`/projects/${seg(folder)}/files/${action}`, body),
    onSuccess: refresh,
    onError: notifyError,
  });

  async function uploadAll(list: FileList | File[]) {
    const all = Array.from(list);
    if (!all.length || upload) return;
    const saved: string[] = [];
    try {
      for (const [i, f] of all.entries()) {
        const err = nameError(f.name);
        if (err) throw new Error(`${f.name}: ${err}`);
        setUpload({ name: f.name, sent: 0, total: f.size, index: i + 1, count: all.length });
        saved.push(await uploadFile(folder, joinPath(dir, f.name), f, (sent) => setUpload((u) => (u ? { ...u, sent } : u))));
      }
      notifyOk(texts.files.uploaded(saved.length));
    } catch (e) {
      notifyError(new Error(`${saved.length ? texts.files.uploadedBefore(saved.length) : ''}${errorMessage(e)}`));
    } finally {
      setUpload(null);
      refresh();
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    if (canEdit && e.dataTransfer.files.length) void uploadAll(e.dataTransfer.files);
  };

  const askName = (title: string, initial: string, onOk: (name: string) => void) =>
    modals.open({ title, children: <NameForm initial={initial} onOk={onOk} /> });

  const mkdir = () => askName(texts.files.newFolder, '', (name) => op.mutate({ action: 'mkdir', body: { path: joinPath(dir, name) } }));
  const rename = (e: FileEntry) =>
    askName(texts.files.rename, e.name, (name) =>
      op.mutate({ action: 'rename', body: { from: joinPath(dir, e.name), to: joinPath(dir, name) } }),
    );
  const remove = (e: FileEntry) =>
    confirmAction({
      title: texts.files.deleteTitle,
      text: e.dir ? texts.files.deleteDir(e.name) : texts.files.deleteFile(e.name),
      label: texts.common.del,
      danger: true,
      onConfirm: () => op.mutate({ action: 'delete', body: { path: joinPath(dir, e.name) } }),
    });

  return (
    <Stack
      onDragOver={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
    >
      <Group justify="space-between">
        <Breadcrumbs>
          <Anchor component="button" type="button" onClick={() => go('')}>
            {texts.files.root}
          </Anchor>
          {crumbs(dir).map((c) => (
            <Anchor key={c.path} component="button" type="button" onClick={() => go(c.path)}>
              {c.name}
            </Anchor>
          ))}
        </Breadcrumbs>
        {canEdit && (
          <Group gap="xs">
            <Button size="xs" variant="light" leftSection={<IconFolderPlus size={16} />} onClick={mkdir} disabled={!!upload}>
              {texts.files.newFolder}
            </Button>
            <Button size="xs" leftSection={<IconUpload size={16} />} onClick={() => input.current?.click()} loading={!!upload}>
              {texts.files.upload}
            </Button>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                if (e.currentTarget.files) void uploadAll(e.currentTarget.files);
                e.currentTarget.value = '';
              }}
            />
          </Group>
        )}
      </Group>

      {upload && (
        <Paper withBorder p="sm">
          <Text size="sm" mb={4}>
            {texts.files.uploading(upload.name, upload.index, upload.count)} — {fmtSize(upload.sent)} / {fmtSize(upload.total)}
          </Text>
          <Progress value={upload.total ? (upload.sent / upload.total) * 100 : 0} animated />
        </Paper>
      )}

      {q.isPending ? (
        <PageLoader />
      ) : q.isError ? (
        <ErrorAlert error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Paper withBorder className={drag ? 'files-drop active' : 'files-drop'}>
          {q.data.entries.length === 0 ? (
            <Text size="sm" c="dimmed" p="md">
              {canEdit ? texts.files.emptyAdmin : texts.files.empty}
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={520}>
              <Table highlightOnHover verticalSpacing={6}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{texts.files.name}</Table.Th>
                    <Table.Th w={100}>{texts.files.size}</Table.Th>
                    <Table.Th w={150}>{texts.files.mtime}</Table.Th>
                    <Table.Th w={90} />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dir && (
                    <Table.Tr>
                      <Table.Td colSpan={4}>
                        <Anchor component="button" type="button" size="sm" onClick={() => go(parentPath(dir))}>
                          ..
                        </Anchor>
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {q.data.entries.map((e) => (
                    <Row key={e.name} folder={folder} dir={dir} entry={e} canEdit={canEdit} onOpen={go} onRename={rename} onDelete={remove} />
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Paper>
      )}

      {q.data && (
        <Text size="xs" c="dimmed">
          {texts.files.usage(fmtSize(q.data.usage.bytes), fmtSize(q.data.usage.max_project), q.data.usage.files, fmtSize(q.data.usage.max_file))}
          {canEdit && ` ${texts.files.dropHint}`}
        </Text>
      )}
      {!canEdit && <Alert color="gray">{texts.files.readOnly}</Alert>}
    </Stack>
  );
}

function Row(props: {
  folder: string;
  dir: string;
  entry: FileEntry;
  canEdit: boolean;
  onOpen: (path: string) => void;
  onRename: (e: FileEntry) => void;
  onDelete: (e: FileEntry) => void;
}) {
  const { folder, dir, entry: e, canEdit } = props;
  const path = joinPath(dir, e.name);
  return (
    <Table.Tr>
      <Table.Td>
        <Group gap={6} wrap="nowrap">
          {e.dir ? <IconFolder size={16} color="var(--mantine-color-yellow-6)" /> : <IconFile size={16} color="var(--mantine-color-gray-6)" />}
          {e.dir ? (
            <Anchor component="button" type="button" size="sm" onClick={() => props.onOpen(path)}>
              {e.name}
            </Anchor>
          ) : (
            <Anchor size="sm" href={rawUrl(folder, path, canView(e.name))} target="_blank" rel="noopener noreferrer">
              {e.name}
            </Anchor>
          )}
        </Group>
      </Table.Td>
      <Table.Td>
        <Text size="sm" c="dimmed">
          {e.dir ? '' : fmtSize(e.size)}
        </Text>
      </Table.Td>
      <Table.Td>
        <Text size="sm" c="dimmed">
          {fmtTime(e.mtime)}
        </Text>
      </Table.Td>
      <Table.Td>
        <Group gap={2} justify="flex-end" wrap="nowrap">
          {!e.dir && canView(e.name) && (
            <Tooltip label={texts.files.view} withArrow>
              <ActionIcon variant="subtle" component="a" href={rawUrl(folder, path, true)} target="_blank" rel="noopener noreferrer" aria-label={texts.files.view}>
                <IconEye size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          {!e.dir && (
            <Tooltip label={texts.files.download} withArrow>
              <ActionIcon variant="subtle" component="a" href={rawUrl(folder, path, false)} download={e.name} aria-label={texts.files.download}>
                <IconDownload size={16} />
              </ActionIcon>
            </Tooltip>
          )}
          {canEdit && (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" aria-label={texts.common.more}>
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => props.onRename(e)}>
                  {texts.files.rename}
                </Menu.Item>
                <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => props.onDelete(e)}>
                  {texts.common.del}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}

function NameForm({ initial, onOk }: { initial: string; onOk: (name: string) => void }) {
  const [name, setName] = useState(initial);
  const [touched, setTouched] = useState(false);
  const err = nameError(name);
  const submit = () => {
    setTouched(true);
    if (err) return;
    modals.closeAll();
    onOk(name);
  };
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        submit();
      }}
    >
      <Stack>
        <TextInput
          data-autofocus
          label={texts.files.name}
          value={name}
          onChange={(ev) => setName(ev.currentTarget.value)}
          error={touched ? err : null}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => modals.closeAll()}>
            {texts.common.cancel}
          </Button>
          <Button type="submit">{texts.common.save}</Button>
        </Group>
      </Stack>
    </form>
  );
}
