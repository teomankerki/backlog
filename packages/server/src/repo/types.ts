export type Status = 'backlog' | 'working' | 'done';

export interface Project { id: number; name: string; color: string; }
export interface Tag { id: number; name: string; color: string; }
export interface User { id: number; username: string; created_at: string; }
export interface UserWithHash extends User { password_hash: string; }

export interface Item {
  id: number;
  title: string;
  description: string;
  status: Status;
  project_id: number | null;
  position: number;
  tag_ids: number[];
  created_at: string;
  updated_at: string;
}

export interface ItemCreate {
  title: string;
  description?: string;
  status?: Status;
  project_id?: number | null;
  created_by?: number | null;
  tag_ids?: number[];
}

export interface ItemUpdate {
  title?: string;
  description?: string;
  status?: Status;
  project_id?: number | null;
  position?: number;
  tag_ids?: number[];
}

export class UniqueError extends Error {
  constructor(public field: string) { super(`${field} taken`); }
}

export interface Repo {
  init(): Promise<void>;

  getOrg(): Promise<{ name: string }>;
  setOrg(name: string): Promise<void>;

  listUsers(): Promise<User[]>;
  getUserByUsername(username: string): Promise<UserWithHash | null>;
  createUser(username: string, password_hash: string): Promise<User>;
  setUserPassword(id: number, password_hash: string): Promise<void>;
  deleteUser(id: number): Promise<void>;

  listProjects(): Promise<Project[]>;
  createProject(name: string, color: string): Promise<Project>;
  updateProject(id: number, patch: Partial<Pick<Project, 'name' | 'color'>>): Promise<Project | null>;
  deleteProject(id: number): Promise<void>;

  listTags(): Promise<Tag[]>;
  createTag(name: string, color: string): Promise<Tag>;
  updateTag(id: number, patch: Partial<Pick<Tag, 'name' | 'color'>>): Promise<Tag | null>;
  deleteTag(id: number): Promise<void>;

  listItems(filter: { project_id?: number; status?: Status }): Promise<Item[]>;
  createItem(data: ItemCreate): Promise<Item>;
  updateItem(id: number, patch: ItemUpdate): Promise<Item | null>;
  deleteItem(id: number): Promise<void>;
}
