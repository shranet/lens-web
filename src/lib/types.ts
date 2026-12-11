export interface Me {
  id: number;
  login: string;
  name: string;
  is_admin: boolean;
}

export interface SshKey {
  id: number;
  fingerprint: string;
  comment: string;
  created_at: string;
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

/** db-read.conf: git dagi (sha) va proyekt serverida qóllangan (applied_*). */
export interface DbConf {
  present: boolean;
  sha: string;
  error: string;
  dbs: string[];
  text: string;
  applied_sha: string | null;
  applied_at: string | null;
}

/** log-read.conf: git dagi (project, sha) va admin qóllagan (applied_*); loglar faqat applied_project bilan. */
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
  ssh_host?: string;
  ssh_port?: number;
  ssh_config?: string;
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

/** «Skriptlar» ró'yxati (diff siz). */
export interface ScriptsList {
  dir: string;
  files: Pick<ScriptFile, 'name' | 'role' | 'status'>[];
  install_cmd: string;
  review_cmd: string;
}

/** Bitta skript: órnatilgan (papkadagi) va repodagi matn; yóq tomoni null. */
export interface ScriptDetail {
  name: string;
  role: string;
  status: ScriptFileStatus;
  installed: string | null;
  reference: string | null;
  diff: string;
}

/** Egasi órnatgan server skriptlari va repodagi versiya farqi. */
export interface ScriptsStatus {
  dir: string;
  files: ScriptFile[];
  install_cmd: string;
  review_cmd: string;
}

export interface AdminStatus {
  agent_ok: boolean;
  agent_error: string;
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
