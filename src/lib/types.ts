export interface Me {
  id: number;
  login: string;
  name: string;
  is_admin: boolean;
}

export interface Token {
  id: number;
  name: string;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
  /** OAuth ruxsati (Claude Code /mcp → Authenticate); nom — mijoz nomi. */
  oauth: boolean;
}

/** /api/oauth/check javobi. */
export interface OAuthClientInfo {
  client_id: string;
  client_name: string;
  redirect_uri: string;
}

export interface ProjectListItem {
  folder: string;
}

/** Proyektga biriktirilgan server (proyekt sahifasida). */
export interface ProjectServer {
  id: number;
  name: string;
  host: string;
  port: number;
  verified: boolean;
}

/** db-read.conf: git dagi (sha) va proyekt serverida qöllangan (applied_*). */
export interface DbConf {
  present: boolean;
  sha: string;
  error: string;
  dbs: string[];
  text: string;
  applied_sha: string | null;
  applied_at: string | null;
  /** Qöllangan matn — «Qöllaş» oynasida yangi matn bilan diff uçun. */
  applied_text: string | null;
}

/** log-read.conf: git dagi (project, sha) va admin qöllagan (applied_*); loglar faqat applied_project bilan. */
export interface LogConf {
  present: boolean;
  project: string;
  error: string;
  sha: string;
  text: string;
  applied_project: string | null;
  applied_sha: string | null;
  applied_at: string | null;
}

export interface ProjectDetail {
  folder: string;
  docs_repo: string;
  repos: string[];
  server: ProjectServer | null;
  db_conf: DbConf;
  log_conf: LogConf;
  devbox: { present: boolean; error: string };
  members?: { id: number; login: string; name: string }[];
}

export interface Rows {
  columns: string[];
  rows: string[][];
}

export interface QueryResult extends Rows {
  truncated: boolean;
  ms: number;
}

export interface LogSection {
  source: string;
  status: string;
  content: string;
  truncated: boolean;
}

export interface LogsResult {
  sections: LogSection[];
  ms: number;
}

export type DevState = 'none' | 'building' | 'stopped' | 'running' | 'error';

export interface DevInfo {
  state: DevState;
  ide_url?: string;
  ide_workspace_url?: string;
  started_at?: string;
  last_active_at?: string;
  stop_at?: string;
  error?: string;
  log_tail?: string;
}

export interface AdminUser {
  id: number;
  login: string;
  name: string;
  is_admin: boolean;
  blocked: boolean;
  created_at: string;
  projects: string[];
}

export interface ScanItem {
  folder: string;
  added: boolean;
}

export interface AdminDev {
  user_login: string;
  folder: string;
  state: DevState;
  ide_url: string;
  started_at: string;
  last_active_at: string;
}

export interface HealthCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export type ScriptFileStatus = 'ok' | 'differs' | 'missing' | 'extra';

export interface ScriptFile {
  name: string;
  role: string;
  status: ScriptFileStatus;
  diff: string;
}

/** «Skriptlar» rö'yxati (diff siz). */
export interface ScriptsList {
  dir: string;
  files: Pick<ScriptFile, 'name' | 'role' | 'status'>[];
  install_cmd: string;
  review_cmd: string;
}

/** Bitta skript: örnatilgan (papkadagi) va repodagi matn; yöq tomoni null. */
export interface ScriptDetail {
  name: string;
  role: string;
  status: ScriptFileStatus;
  installed: string | null;
  reference: string | null;
  diff: string;
}

/** Egasi örnatgan server skriptlari va repodagi versiya farqi. */
export interface ScriptsStatus {
  dir: string;
  files: ScriptFile[];
  install_cmd: string;
  review_cmd: string;
}

export interface AdminStatus {
  agent_ok: boolean;
  agent_error: string;
  files_ok: boolean;
  files_error: string;
  checks: HealthCheck[];
  scripts: ScriptsStatus | null;
}

export interface Server {
  id: number;
  name: string;
  host: string;
  port: number;
  note: string;
  verified: boolean;
  fingerprints: string[];
  /** Şu serverdagi proyektlar (papka nomlari). */
  projects: string[];
  created_at: string;
}

export interface ServerInput {
  name: string;
  host: string;
  port: number;
  note: string;
}

export interface HostKey {
  type: string;
  fingerprint: string;
}

export interface AuditItem {
  id: number;
  at: string;
  user_login: string;
  folder: string;
  action: string;
  ok: boolean;
  detail: unknown;
}

export interface FileEntry {
  name: string;
  dir: boolean;
  size: number;
  mtime: string;
}

export interface FilesList {
  entries: FileEntry[];
  usage: { bytes: number; files: number; max_file: number; max_project: number };
  can_edit: boolean;
}

// --- python_run işlari (admin) ---

export interface PythonMode {
  name: string;
  timeout_s: number;
  memory: string;
  cpus: string;
  max_queries: number;
  max_total_mb: number;
  statement_s: number;
  needs_grant: boolean;
}

export interface PythonModes {
  modes: PythonMode[];
  grant_hours: number[];
}

export interface PythonGrant {
  id: number;
  folder: string;
  mode: string;
  created_at: string;
  expires_at: string;
  granted_by: string;
}

export type PythonStatus = 'running' | 'ok' | 'error' | 'timeout' | 'oom' | 'killed' | 'lost';

export interface PythonJob {
  id: number;
  folder: string;
  user_login: string;
  mode: string;
  status: PythonStatus;
  exit_code: number | null;
  queries: number;
  rows: number;
  duration_ms: number | null;
  stopped_by: string;
  created_at: string;
  finished_at: string | null;
}

export interface PythonJobDetail extends PythonJob {
  code: string;
  has_log: boolean;
}

export type PythonStream = 'stdout' | 'stderr';

export interface PythonLogChunk {
  data: string;
  next: number;
  size: number;
  running: boolean;
  truncated: boolean;
}

// --- fayl ulaşiş ---

export interface FileShareCreated {
  id: number;
  url: string;
  expires_at: string;
}

export interface FileShare {
  id: number;
  path: string;
  created_at: string;
  expires_at: string;
  downloads: number;
  last_download_at: string | null;
  created_by: string;
}

export interface SharedFileInfo {
  name: string;
  size: number;
  expires_at: string;
}

export interface GitFile {
  path: string;
  old_path?: string;
  status: 'A' | 'M' | 'D' | 'R';
  add: number;
  del: number;
  binary?: boolean;
  hidden?: boolean;
}

export interface GitCommit {
  sha: string;
  author: string;
  time: number;
  subject: string;
}

export interface GitRepo {
  name: string;
  branch: string;
  head: string;
  files: GitFile[];
  commits: GitCommit[];
  truncated?: boolean;
  /** origin da yöq commitlar soni. */
  unpushed: number;
  can_push: boolean;
  error?: string;
}

export interface GitCommitFiles {
  files: GitFile[];
  truncated?: boolean;
}

export interface GitFileContent extends GitFile {
  old: string;
  new: string;
  too_large?: boolean;
}
