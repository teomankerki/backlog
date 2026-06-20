import { Router } from 'express';
import { repo, UniqueError } from '../repo';
import { requireAuth } from '../auth';

const router = Router();
router.use(requireAuth);

router.get('/', async (_req, res) => {
  res.json(await repo().listProjects());
});

router.post('/', async (req, res) => {
  const { name, color } = req.body ?? {};
  if (!name) return res.status(400).json({ error: 'name required' });
  try {
    res.status(201).json(await repo().createProject(name, color ?? '#6366f1'));
  } catch (e) {
    if (e instanceof UniqueError) return res.status(409).json({ error: 'name taken' });
    throw e;
  }
});

router.put('/:id', async (req, res) => {
  const { name, color } = req.body ?? {};
  try {
    const updated = await repo().updateProject(Number(req.params.id), { name, color });
    if (!updated) return res.status(404).json({ error: 'not found' });
    res.json(updated);
  } catch (e) {
    if (e instanceof UniqueError) return res.status(409).json({ error: 'name taken' });
    throw e;
  }
});

router.delete('/:id', async (req, res) => {
  await repo().deleteProject(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
