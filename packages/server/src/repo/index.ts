import { Repo } from './types';
import { PgRepo } from './pg';
import { JsonRepo } from './json';

let instance: Repo | null = null;

export async function initRepo(): Promise<Repo> {
  if (process.env.DATABASE_URL) {
    instance = new PgRepo(process.env.DATABASE_URL);
    console.log('using Postgres backend');
  } else {
    const file = process.env.DATA_FILE ?? 'data/backlog.json';
    instance = new JsonRepo(file);
    console.log(`using JSON file backend at ${file}`);
  }
  await instance.init();
  return instance;
}

export function repo(): Repo {
  if (!instance) throw new Error('repo not initialized');
  return instance;
}

export * from './types';
