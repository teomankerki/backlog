import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { repo, UniqueError } from '../repo';
import { requireAuth, requireSysadmin } from '../auth';

const router = Router();

router.get('/org', requireAuth, async (_req, res) => {
  res.json(await repo().getOrg());
});

router.put('/org', requireAuth, requireSysadmin, async (req, res) => {
  const { name } = req.body ?? {};
  if (!name) return res.status(400).json({ error: 'name required' });
  await repo().setOrg(name);
  res.json({ name });
});

router.get('/users', requireAuth, requireSysadmin, async (_req, res) => {
  res.json(await repo().listUsers());
});

router.post('/users', requireAuth, requireSysadmin, async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });
  if (username === 'sysadmin') return res.status(400).json({ error: 'reserved username' });
  const hash = await bcrypt.hash(password, 10);
  try {
    res.status(201).json(await repo().createUser(username, hash));
  } catch (e) {
    if (e instanceof UniqueError) return res.status(409).json({ error: 'username taken' });
    throw e;
  }
});

router.put('/users/:id/password', requireAuth, requireSysadmin, async (req, res) => {
  const { password } = req.body ?? {};
  if (!password) return res.status(400).json({ error: 'password required' });
  const hash = await bcrypt.hash(password, 10);
  await repo().setUserPassword(Number(req.params.id), hash);
  res.json({ ok: true });
});

router.delete('/users/:id', requireAuth, requireSysadmin, async (req, res) => {
  await repo().deleteUser(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
