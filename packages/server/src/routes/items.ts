import { Router } from 'express';
import { repo, Status } from '../repo';
import { requireAuth } from '../auth';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const filter: { project_id?: number; status?: Status } = {};
  if (req.query.project_id) filter.project_id = Number(req.query.project_id);
  if (req.query.status) filter.status = req.query.status as Status;
  res.json(await repo().listItems(filter));
});

router.post('/', async (req, res) => {
  const { title, description, status, project_id, tag_ids } = req.body ?? {};
  if (!title) return res.status(400).json({ error: 'title required' });
  const createdBy = req.auth!.role === 'user' ? Number(req.auth!.sub) : null;
  const item = await repo().createItem({
    title,
    description,
    status,
    project_id: project_id ?? null,
    tag_ids,
    created_by: createdBy,
  });
  res.status(201).json(item);
});

router.put('/:id', async (req, res) => {
  const patch: any = {};
  for (const key of ['title', 'description', 'status', 'position', 'tag_ids'] as const) {
    if (key in req.body) patch[key] = req.body[key];
  }
  if ('project_id' in req.body) patch.project_id = req.body.project_id ?? null;
  const updated = await repo().updateItem(Number(req.params.id), patch);
  if (!updated) return res.status(404).json({ error: 'not found' });
  res.json(updated);
});

router.delete('/:id', async (req, res) => {
  await repo().deleteItem(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
