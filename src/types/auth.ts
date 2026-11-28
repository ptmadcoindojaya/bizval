export type UserRole = 'admin' | 'user';

export interface LocalUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  passwordHash: string;
  passwordSalt: string;
  isActive: boolean;
  isDefaultAdmin?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface SessionMetadata {
  sessionId: string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  loggedInAt: string;
  lastActivityAt: string;
  activeProjectId?: string;
  browserInfo: string;
}

export type ActivityCategory =
  | 'auth'
  | 'user_management'
  | 'project'
  | 'stage_tool'
  | 'agent_run'
  | 'checkpoint'
  | 'export';

export interface ActivityLog {
  id: string;
  timestamp: string;
  sessionId: string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  category: ActivityCategory;
  stageId?: number;
  action: string;
  details: string;
}

export interface UserExportPayload {
  schemaVersion: '1.0';
  exportedAt: string;
  exportedBy: string;
  users: LocalUser[];
}
