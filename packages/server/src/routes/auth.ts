import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { repo } from '../repo';
import { sign } from '../auth';

const router = Router();

router.post('/login', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    return res.status(400).json({ error: 'username and password required' });
  }

  if (username === 'sysadmin') {
    const expected = process.env.SYSADMIN_PASSWORD;
    if (!expected || password !== expected) {
      return res.status(401).json({ error: 'invalid credentials' });
    }
    const token = sign({ sub: 'sysadmin', role: 'sysadmin', username: 'sysadmin' });
    return res.json({ token, user: { username: 'sysadmin', role: 'sysadmin' } });
  }

  const user = await repo().getUserByUsername(username);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'invalid credentials' });
  }
  const token = sign({ sub: String(user.id), role: 'user', username: user.username });
  res.json({ token, user: { id: user.id, username: user.username, role: 'user' } });
});

export default router;
