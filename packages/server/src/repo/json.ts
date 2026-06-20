import fs from 'fs';
import path from 'path';
import { Repo, Project, Tag, User, UserWithHash, Item, ItemCreate, ItemUpdate, Status, UniqueError } from './types';

interface DataShape {
  org: { name: string };
  next_id: { user: number; project: number; tag: number; item: number };
  users: UserWithHash[];
  projects: Project[];
  tags: Tag[];
  items: Item[];
}

function emptyData(): DataShape {
  return {
    org: { name: 'My Organization' },
    next_id: { user: 1, project: 1, tag: 1, item: 1 },
    users: [],
    projects: [],
    tags: [],
    items: [],
  };
}

export class JsonRepo implements Repo {
  private file: string;
  private data: DataShape = emptyData();
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(file: string) {
    this.file = path.resolve(file);
  }

  async init() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    if (fs.existsSync(this.file)) {
      this.data = { ...emptyData(), ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
    } else {
      await this.flush();
    }
  }

  private async flush() {
    const tmp = this.file + '.tmp';
    const payload = JSON.stringify(this.data, null, 2);
    this.writeQueue = this.writeQueue.then(() =>
      fs.promises.writeFile(tmp, payload).then(() => fs.promises.rename(tmp, this.file))
    );
    await this.writeQueue;
  }

  private nextId(kind: keyof DataShape['next_id']): number {
    const id = this.data.next_id[kind];
    this.data.next_id[kind] = id + 1;
    return id;
  }

  async getOrg() { return { name: this.data.org.name }; }
  async setOrg(name: string) { this.data.org.name = name; await this.flush(); }

  async listUsers(): Promise<User[]> {
    return this.data.users
      .map(({ password_hash: _ph, ...u }) => u)
      .sort((a, b) => a.username.localeCompare(b.username));
  }
  async getUserByUsername(username: string) {
    return this.data.users.find((u) => u.username === username) ?? null;
  }
  async createUser(username: string, password_hash: string): Promise<User> {
    if (this.data.users.some((u) => u.username === username)) throw new UniqueError('username');
    const user: UserWithHash = {
      id: this.nextId('user'),
      username,
      password_hash,
      created_at: new Date().toISOString(),
    };
    this.data.users.push(user);
    await this.flush();
    const { password_hash: _ph, ...rest } = user;
    return rest;
  }
  async setUserPassword(id: number, password_hash: string) {
    const u = this.data.users.find((x) => x.id === id);
    if (u) { u.password_hash = password_hash; await this.flush(); }
  }
  async deleteUser(id: number) {
    this.data.users = this.data.users.filter((u) => u.id !== id);
    await this.flush();
  }

  async listProjects(): Promise<Project[]> {
    return [...this.data.projects].sort((a, b) => a.name.localeCompare(b.name));
  }
  async createProject(name: string, color: string): Promise<Project> {
    if (this.data.projects.some((p) => p.name === name)) throw new UniqueError('name');
    const p: Project = { id: this.nextId('project'), name, color };
    this.data.projects.push(p);
    await this.flush();
    return p;
  }
  async updateProject(id: number, patch: Partial<Pick<Project, 'name' | 'color'>>): Promise<Project | null> {
    const p = this.data.projects.find((x) => x.id === id);
    if (!p) return null;
    if (patch.name && patch.name !== p.name && this.data.projects.some((x) => x.name === patch.name)) {
      throw new UniqueError('name');
    }
    if (patch.name !== undefined) p.name = patch.name;
    if (patch.color !== undefined) p.color = patch.color;
    await this.flush();
    return p;
  }
  async deleteProject(id: number) {
    this.data.projects = this.data.projects.filter((p) => p.id !== id);
    for (const item of this.data.items) {
      if (item.project_id === id) item.project_id = null;
    }
    await this.flush();
  }

  async listTags(): Promise<Tag[]> {
    return [...this.data.tags].sort((a, b) => a.name.localeCompare(b.name));
  }
  async createTag(name: string, color: string): Promise<Tag> {
    if (this.data.tags.some((t) => t.name === name)) throw new UniqueError('name');
    const t: Tag = { id: this.nextId('tag'), name, color };
    this.data.tags.push(t);
    await this.flush();
    return t;
  }
  async updateTag(id: number, patch: Partial<Pick<Tag, 'name' | 'color'>>): Promise<Tag | null> {
    const t = this.data.tags.find((x) => x.id === id);
    if (!t) return null;
    if (patch.name && patch.name !== t.name && this.data.tags.some((x) => x.name === patch.name)) {
      throw new UniqueError('name');
    }
    if (patch.name !== undefined) t.name = patch.name;
    if (patch.color !== undefined) t.color = patch.color;
    await this.flush();
    return t;
  }
  async deleteTag(id: number) {
    this.data.tags = this.data.tags.filter((t) => t.id !== id);
    for (const item of this.data.items) {
      item.tag_ids = item.tag_ids.filter((tid) => tid !== id);
    }
    await this.flush();
  }

  async listItems(filter: { project_id?: number; status?: Status }): Promise<Item[]> {
    return this.data.items
      .filter((i) => (filter.project_id ? i.project_id === filter.project_id : true))
      .filter((i) => (filter.status ? i.status === filter.status : true))
      .sort((a, b) =>
        a.status.localeCompare(b.status) || a.position - b.position || a.id - b.id
      );
  }
  async createItem(data: ItemCreate): Promise<Item> {
    const status = data.status ?? 'backlog';
    const maxPos = this.data.items
      .filter((i) => i.status === status)
      .reduce((m, i) => Math.max(m, i.position), -1);
    const now = new Date().toISOString();
    const item: Item = {
      id: this.nextId('item'),
      title: data.title,
      description: data.description ?? '',
      status,
      project_id: data.project_id ?? null,
      position: maxPos + 1,
      tag_ids: data.tag_ids ?? [],
      created_at: now,
      updated_at: now,
    };
    this.data.items.push(item);
    await this.flush();
    return item;
  }
  async updateItem(id: number, patch: ItemUpdate): Promise<Item | null> {
    const item = this.data.items.find((x) => x.id === id);
    if (!item) return null;
    if (patch.title !== undefined) item.title = patch.title;
    if (patch.description !== undefined) item.description = patch.description;
    if (patch.status !== undefined) item.status = patch.status;
    if ('project_id' in patch) item.project_id = patch.project_id ?? null;
    if (patch.position !== undefined) item.position = patch.position;
    if (patch.tag_ids !== undefined) item.tag_ids = patch.tag_ids;
    item.updated_at = new Date().toISOString();
    await this.flush();
    return item;
  }
  async deleteItem(id: number) {
    this.data.items = this.data.items.filter((i) => i.id !== id);
    await this.flush();
  }
}
