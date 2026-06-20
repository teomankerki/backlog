import { useEffect, useMemo, useState } from 'react';
import { api, Item, Project, Status, Tag } from './api';
import ItemModal from './ItemModal';

const COLUMNS: { key: Status; label: string }[] = [
  { key: 'backlog', label: 'Backlog' },
  { key: 'working', label: 'Working' },
  { key: 'done', label: 'Done' },
];
const DELETE_COLUMN = 'deleted';
type DropTarget = Status | typeof DELETE_COLUMN;

export default function Board() {
  const [items, setItems] = useState<Item[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [projectFilter, setProjectFilter] = useState<number | ''>('');
  const [tagFilter, setTagFilter] = useState<number | ''>('');
  const [editing, setEditing] = useState<Item | null>(null);
  const [creating, setCreating] = useState(false);
  const [dragOver, setDragOver] = useState<DropTarget | null>(null);

  async function reload() {
    const [i, p, t] = await Promise.all([
      api.listItems(projectFilter ? { project_id: Number(projectFilter) } : {}),
      api.listProjects(),
      api.listTags(),
    ]);
    setItems(i);
    setProjects(p);
    setTags(t);
  }

  useEffect(() => { reload(); }, [projectFilter]);

  const filtered = useMemo(() => {
    if (!tagFilter) return items;
    return items.filter((i) => i.tag_ids.includes(Number(tagFilter)));
  }, [items, tagFilter]);

  function projectFor(id: number | null) {
    return projects.find((p) => p.id === id) ?? null;
  }
  function tagsFor(ids: number[]) {
    return tags.filter((t) => ids.includes(t.id));
  }

  async function moveItem(item: Item, status: Status) {
    if (item.status === status) return;
    setItems((prev) => prev.map((i) => i.id === item.id ? { ...i, status } : i));
    await api.updateItem(item.id, { status });
  }

  async function deleteDroppedItem(item: Item) {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    await api.deleteItem(item.id);
  }

  async function handleDrop(target: DropTarget, id: number) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (target === DELETE_COLUMN) {
      await deleteDroppedItem(item);
    } else {
      await moveItem(item, target);
    }
  }

  return (
    <>
      <div className="toolbar">
        <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value === '' ? '' : Number(e.target.value))}>
          <option value="">All projects</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select value={tagFilter} onChange={(e) => setTagFilter(e.target.value === '' ? '' : Number(e.target.value))}>
          <option value="">All tags</option>
          {tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <button className="primary" onClick={() => setCreating(true)}>+ New item</button>
      </div>

      <div className="board">
        {COLUMNS.map((col) => (
          <div
            key={col.key}
            className={`column ${dragOver === col.key ? 'drag-over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(col.key); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const id = Number(e.dataTransfer.getData('text/plain'));
              handleDrop(col.key, id);
            }}
          >
            <h2>
              <span>{col.label}</span>
              <span>{filtered.filter((i) => i.status === col.key).length}</span>
            </h2>
            <div className="column-body">
              {filtered.filter((i) => i.status === col.key).map((item) => {
                const proj = projectFor(item.project_id);
                const itemTags = tagsFor(item.tag_ids);
                return (
                  <div
                    key={item.id}
                    className="card"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', String(item.id))}
                    onClick={() => setEditing(item)}
                  >
                    <div className="title">{item.title}</div>
                    {(proj || itemTags.length > 0) && (
                      <div className="meta">
                        {proj && (
                          <span className="chip" style={{ background: proj.color + '33', color: proj.color }}>
                            {proj.name}
                          </span>
                        )}
                        {itemTags.map((t) => (
                          <span key={t.id} className="chip">
                            <span className="tag-dot" style={{ background: t.color }} />{t.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div
          className={`column delete-column ${dragOver === DELETE_COLUMN ? 'drag-over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(DELETE_COLUMN); }}
          onDragLeave={() => setDragOver(null)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(null);
            const id = Number(e.dataTransfer.getData('text/plain'));
            handleDrop(DELETE_COLUMN, id);
          }}
        >
          <h2>
            <span>Deleted</span>
          </h2>
          <div className="column-body delete-column-body">
            <span>Drop here to delete</span>
          </div>
        </div>
      </div>

      {creating && (
        <ItemModal
          projects={projects}
          tags={tags}
          onClose={() => setCreating(false)}
          onSave={async (data) => { await api.createItem(data); await reload(); }}
        />
      )}
      {editing && (
        <ItemModal
          initial={editing}
          projects={projects}
          tags={tags}
          onClose={() => setEditing(null)}
          onSave={async (data) => { await api.updateItem(editing.id, data); await reload(); }}
          onDelete={async () => { await api.deleteItem(editing.id); await reload(); }}
        />
      )}
    </>
  );
}
