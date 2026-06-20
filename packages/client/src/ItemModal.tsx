import { useState } from 'react';
import type { Item, Project, Status, Tag } from './api';

interface Props {
  initial?: Partial<Item>;
  projects: Project[];
  tags: Tag[];
  onSave: (data: Partial<Item>) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}

export default function ItemModal({ initial, projects, tags, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<Status>(initial?.status ?? 'backlog');
  const [projectId, setProjectId] = useState<number | ''>(initial?.project_id ?? '');
  const [tagIds, setTagIds] = useState<number[]>(initial?.tag_ids ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function toggleTag(id: number) {
    setTagIds((prev) => prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      await onSave({
        title, description, status,
        project_id: projectId === '' ? null : Number(projectId),
        tag_ids: tagIds,
      });
      onClose();
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{initial?.id ? 'Edit item' : 'New item'}</h2>
        <label>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </label>
        <label>
          Description
          <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            <option value="backlog">Backlog</option>
            <option value="working">Working</option>
            <option value="done">Done</option>
          </select>
        </label>
        <label>
          Project
          <select value={projectId} onChange={(e) => setProjectId(e.target.value === '' ? '' : Number(e.target.value))}>
            <option value="">— none —</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>
          Tags
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {tags.length === 0 && <span style={{ color: 'var(--muted)' }}>no tags yet</span>}
            {tags.map((t) => (
              <button
                key={t.id}
                type="button"
                className={tagIds.includes(t.id) ? 'primary' : ''}
                onClick={() => toggleTag(t.id)}
              >
                <span className="tag-dot" style={{ background: t.color }} />{t.name}
              </button>
            ))}
          </div>
        </label>
        {error && <div className="error">{error}</div>}
        <div className="actions">
          {onDelete && (
            <button className="danger" onClick={async () => { setBusy(true); await onDelete(); onClose(); }} disabled={busy}>
              Delete
            </button>
          )}
          <div style={{ flex: 1 }} />
          <button onClick={onClose} disabled={busy}>Cancel</button>
          <button className="primary" onClick={save} disabled={busy || !title}>Save</button>
        </div>
      </div>
    </div>
  );
}
