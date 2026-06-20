import { useEffect, useState } from 'react';
import { api, getUser, Project, Tag } from './api';

interface AdminUser { id: number; username: string; created_at: string; }

export default function Admin() {
  const me = getUser();
  const [orgName, setOrgName] = useState('');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  const [newUser, setNewUser] = useState({ username: '', password: '' });
  const [newProject, setNewProject] = useState({ name: '', color: '#6366f1' });
  const [newTag, setNewTag] = useState({ name: '', color: '#94a3b8' });
  const [error, setError] = useState('');

  const isSysadmin = me?.role === 'sysadmin';

  async function reload() {
    const [org, proj, tg] = await Promise.all([api.getOrg(), api.listProjects(), api.listTags()]);
    setOrgName(org.name);
    setProjects(proj);
    setTags(tg);
    if (isSysadmin) setUsers(await api.listUsers());
  }
  useEffect(() => { reload(); }, []);

  async function run(fn: () => Promise<unknown>) {
    setError('');
    try { await fn(); await reload(); } catch (e: any) { setError(e.message); }
  }

  return (
    <div className="admin">
      {error && <div className="error">{error}</div>}

      <section>
        <h2>Organization</h2>
        <div className="row">
          <input
            value={orgName}
            disabled={!isSysadmin}
            onChange={(e) => setOrgName(e.target.value)}
            style={{ flex: 1 }}
          />
          {isSysadmin && (
            <button onClick={() => run(() => api.setOrg(orgName))}>Save</button>
          )}
        </div>
      </section>

      {isSysadmin && (
        <section>
          <h2>Users</h2>
          {users.map((u) => (
            <div key={u.id} className="row">
              <span className="name">{u.username}</span>
              <button onClick={() => {
                const pw = prompt(`New password for ${u.username}:`);
                if (pw) run(() => api.setUserPassword(u.id, pw));
              }}>Reset password</button>
              <button className="danger" onClick={() => {
                if (confirm(`Delete user ${u.username}?`)) run(() => api.deleteUser(u.id));
              }}>Delete</button>
            </div>
          ))}
          <div className="row">
            <input placeholder="username" value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} />
            <input placeholder="password" type="password" value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
            <button className="primary" onClick={() => run(async () => {
              await api.createUser(newUser.username, newUser.password);
              setNewUser({ username: '', password: '' });
            })}>Add user</button>
          </div>
        </section>
      )}

      <section>
        <h2>Projects</h2>
        {projects.map((p) => (
          <div key={p.id} className="row">
            <input type="color" value={p.color}
              onChange={(e) => run(() => api.updateProject(p.id, { color: e.target.value }))} />
            <input className="name" value={p.name}
              onChange={(e) => setProjects(projects.map((x) => x.id === p.id ? { ...x, name: e.target.value } : x))}
              onBlur={() => run(() => api.updateProject(p.id, { name: p.name }))} />
            <button className="danger" onClick={() => {
              if (confirm(`Delete project ${p.name}?`)) run(() => api.deleteProject(p.id));
            }}>Delete</button>
          </div>
        ))}
        <div className="row">
          <input type="color" value={newProject.color}
            onChange={(e) => setNewProject({ ...newProject, color: e.target.value })} />
          <input placeholder="new project name" value={newProject.name} className="name"
            onChange={(e) => setNewProject({ ...newProject, name: e.target.value })} />
          <button className="primary" onClick={() => run(async () => {
            await api.createProject(newProject.name, newProject.color);
            setNewProject({ name: '', color: '#6366f1' });
          })}>Add</button>
        </div>
      </section>

      <section>
        <h2>Tags</h2>
        {tags.map((t) => (
          <div key={t.id} className="row">
            <input type="color" value={t.color}
              onChange={(e) => run(() => api.updateTag(t.id, { color: e.target.value }))} />
            <input className="name" value={t.name}
              onChange={(e) => setTags(tags.map((x) => x.id === t.id ? { ...x, name: e.target.value } : x))}
              onBlur={() => run(() => api.updateTag(t.id, { name: t.name }))} />
            <button className="danger" onClick={() => {
              if (confirm(`Delete tag ${t.name}?`)) run(() => api.deleteTag(t.id));
            }}>Delete</button>
          </div>
        ))}
        <div className="row">
          <input type="color" value={newTag.color}
            onChange={(e) => setNewTag({ ...newTag, color: e.target.value })} />
          <input placeholder="new tag name" value={newTag.name} className="name"
            onChange={(e) => setNewTag({ ...newTag, name: e.target.value })} />
          <button className="primary" onClick={() => run(async () => {
            await api.createTag(newTag.name, newTag.color);
            setNewTag({ name: '', color: '#94a3b8' });
          })}>Add</button>
        </div>
      </section>
    </div>
  );
}
