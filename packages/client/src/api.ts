export type Status = 'backlog' | 'working' | 'done';

export interface Project { id: number; name: string; color: string; }
export interface Tag { id: number; name: string; color: string; }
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
export interface User { id?: number; username: string; role: 'sysadmin' | 'user'; }

const TOKEN_KEY = 'backlog.token';
const USER_KEY = 'backlog.user';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function getUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}
export function setSession(token: string, user: User) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(method: string, path: string, body?: any): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    clearSession();
    location.reload();
    throw new Error('unauthorized');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error ?? 'request failed');
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('POST', '/api/auth/login', { username, password }),

  getOrg: () => request<{ name: string }>('GET', '/api/org'),
  setOrg: (name: string) => request<{ name: string }>('PUT', '/api/org', { name }),

  listUsers: () => request<{ id: number; username: string; created_at: string }[]>('GET', '/api/users'),
  createUser: (username: string, password: string) =>
    request('POST', '/api/users', { username, password }),
  setUserPassword: (id: number, password: string) =>
    request('PUT', `/api/users/${id}/password`, { password }),
  deleteUser: (id: number) => request('DELETE', `/api/users/${id}`),

  listProjects: () => request<Project[]>('GET', '/api/projects'),
  createProject: (name: string, color?: string) => request<Project>('POST', '/api/projects', { name, color }),
  updateProject: (id: number, patch: Partial<Project>) => request<Project>('PUT', `/api/projects/${id}`, patch),
  deleteProject: (id: number) => request('DELETE', `/api/projects/${id}`),

  listTags: () => request<Tag[]>('GET', '/api/tags'),
  createTag: (name: string, color?: string) => request<Tag>('POST', '/api/tags', { name, color }),
  updateTag: (id: number, patch: Partial<Tag>) => request<Tag>('PUT', `/api/tags/${id}`, patch),
  deleteTag: (id: number) => request('DELETE', `/api/tags/${id}`),

  listItems: (params: { project_id?: number; status?: Status } = {}) => {
    const q = new URLSearchParams();
    if (params.project_id) q.set('project_id', String(params.project_id));
    if (params.status) q.set('status', params.status);
    const qs = q.toString();
    return request<Item[]>('GET', `/api/items${qs ? '?' + qs : ''}`);
  },
  createItem: (data: Partial<Item>) => request<Item>('POST', '/api/items', data),
  updateItem: (id: number, patch: Partial<Item>) => request<Item>('PUT', `/api/items/${id}`, patch),
  deleteItem: (id: number) => request('DELETE', `/api/items/${id}`),
};
