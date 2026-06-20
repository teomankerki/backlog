import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { Repo, Project, Tag, User, UserWithHash, Item, ItemCreate, ItemUpdate, Status, UniqueError } from './types';

const ITEM_SELECT = `
  SELECT i.id, i.title, i.description, i.status, i.project_id, i.position,
         i.created_at, i.updated_at,
         COALESCE(
           (SELECT json_agg(it.tag_id) FROM item_tags it WHERE it.item_id = i.id),
           '[]'::json
         ) AS tag_ids
  FROM items i
`;

function unique<T>(fn: () => Promise<T>, field: string): Promise<T> {
  return fn().catch((e: any) => {
    if (e?.code === '23505') throw new UniqueError(field);
    throw e;
  });
}

export class PgRepo implements Repo {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  async init() {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    await this.pool.query(sql);
  }

  async getOrg() {
    const r = await this.pool.query('SELECT name FROM organization WHERE id = 1');
    return r.rows[0] ?? { name: '' };
  }
  async setOrg(name: string) {
    await this.pool.query('UPDATE organization SET name = $1 WHERE id = 1', [name]);
  }

  async listUsers(): Promise<User[]> {
    const r = await this.pool.query('SELECT id, username, created_at FROM users ORDER BY username');
    return r.rows;
  }
  async getUserByUsername(username: string): Promise<UserWithHash | null> {
    const r = await this.pool.query(
      'SELECT id, username, password_hash, created_at FROM users WHERE username = $1',
      [username]
    );
    return r.rows[0] ?? null;
  }
  async createUser(username: string, password_hash: string): Promise<User> {
    return unique(async () => {
      const r = await this.pool.query(
        'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username, created_at',
        [username, password_hash]
      );
      return r.rows[0];
    }, 'username');
  }
  async setUserPassword(id: number, password_hash: string) {
    await this.pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [password_hash, id]);
  }
  async deleteUser(id: number) {
    await this.pool.query('DELETE FROM users WHERE id = $1', [id]);
  }

  async listProjects(): Promise<Project[]> {
    const r = await this.pool.query('SELECT id, name, color FROM projects ORDER BY name');
    return r.rows;
  }
  async createProject(name: string, color: string): Promise<Project> {
    return unique(async () => {
      const r = await this.pool.query(
        'INSERT INTO projects (name, color) VALUES ($1, $2) RETURNING id, name, color',
        [name, color]
      );
      return r.rows[0];
    }, 'name');
  }
  async updateProject(id: number, patch: Partial<Pick<Project, 'name' | 'color'>>): Promise<Project | null> {
    return unique(async () => {
      const r = await this.pool.query(
        'UPDATE projects SET name = COALESCE($1, name), color = COALESCE($2, color) WHERE id = $3 RETURNING id, name, color',
        [patch.name ?? null, patch.color ?? null, id]
      );
      return r.rows[0] ?? null;
    }, 'name');
  }
  async deleteProject(id: number) {
    await this.pool.query('DELETE FROM projects WHERE id = $1', [id]);
  }

  async listTags(): Promise<Tag[]> {
    const r = await this.pool.query('SELECT id, name, color FROM tags ORDER BY name');
    return r.rows;
  }
  async createTag(name: string, color: string): Promise<Tag> {
    return unique(async () => {
      const r = await this.pool.query(
        'INSERT INTO tags (name, color) VALUES ($1, $2) RETURNING id, name, color',
        [name, color]
      );
      return r.rows[0];
    }, 'name');
  }
  async updateTag(id: number, patch: Partial<Pick<Tag, 'name' | 'color'>>): Promise<Tag | null> {
    return unique(async () => {
      const r = await this.pool.query(
        'UPDATE tags SET name = COALESCE($1, name), color = COALESCE($2, color) WHERE id = $3 RETURNING id, name, color',
        [patch.name ?? null, patch.color ?? null, id]
      );
      return r.rows[0] ?? null;
    }, 'name');
  }
  async deleteTag(id: number) {
    await this.pool.query('DELETE FROM tags WHERE id = $1', [id]);
  }

  async listItems(filter: { project_id?: number; status?: Status }): Promise<Item[]> {
    const where: string[] = [];
    const params: any[] = [];
    if (filter.project_id) { params.push(filter.project_id); where.push(`i.project_id = $${params.length}`); }
    if (filter.status) { params.push(filter.status); where.push(`i.status = $${params.length}`); }
    const sql = ITEM_SELECT + (where.length ? ` WHERE ${where.join(' AND ')}` : '') +
      ' ORDER BY i.status, i.position, i.id';
    const r = await this.pool.query(sql, params);
    return r.rows;
  }

  async createItem(data: ItemCreate): Promise<Item> {
    const status = data.status ?? 'backlog';
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const r = await client.query(
        `INSERT INTO items (title, description, status, project_id, created_by, position)
         VALUES ($1, $2, $3, $4, $5,
           COALESCE((SELECT MAX(position) + 1 FROM items WHERE status = $3), 0))
         RETURNING id`,
        [data.title, data.description ?? '', status, data.project_id ?? null, data.created_by ?? null]
      );
      const id = r.rows[0].id;
      if (data.tag_ids?.length) {
        const values = data.tag_ids.map((_, i) => `($1, $${i + 2})`).join(',');
        await client.query(`INSERT INTO item_tags (item_id, tag_id) VALUES ${values}`, [id, ...data.tag_ids]);
      }
      await client.query('COMMIT');
      const out = await this.pool.query(ITEM_SELECT + ' WHERE i.id = $1', [id]);
      return out.rows[0];
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  async updateItem(id: number, patch: ItemUpdate): Promise<Item | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const r = await client.query(
        `UPDATE items SET
           title = COALESCE($1, title),
           description = COALESCE($2, description),
           status = COALESCE($3, status),
           project_id = CASE WHEN $4::boolean THEN $5 ELSE project_id END,
           position = COALESCE($6, position),
           updated_at = NOW()
         WHERE id = $7 RETURNING id`,
        [
          patch.title ?? null,
          patch.description ?? null,
          patch.status ?? null,
          'project_id' in patch,
          patch.project_id ?? null,
          patch.position ?? null,
          id,
        ]
      );
      if (!r.rows[0]) {
        await client.query('ROLLBACK');
        return null;
      }
      if (patch.tag_ids !== undefined) {
        await client.query('DELETE FROM item_tags WHERE item_id = $1', [id]);
        if (patch.tag_ids.length) {
          const values = patch.tag_ids.map((_, i) => `($1, $${i + 2})`).join(',');
          await client.query(`INSERT INTO item_tags (item_id, tag_id) VALUES ${values}`, [id, ...patch.tag_ids]);
        }
      }
      await client.query('COMMIT');
      const out = await this.pool.query(ITEM_SELECT + ' WHERE i.id = $1', [id]);
      return out.rows[0];
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  async deleteItem(id: number) {
    await this.pool.query('DELETE FROM items WHERE id = $1', [id]);
  }
}
