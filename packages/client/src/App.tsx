import { useEffect, useState } from 'react';
import { api, clearSession, getToken, getUser } from './api';
import Login from './Login';
import Board from './Board';
import Admin from './Admin';

type View = 'board' | 'admin';

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  const [view, setView] = useState<View>('board');
  const [orgName, setOrgName] = useState('');
  const me = getUser();

  useEffect(() => {
    if (authed) api.getOrg().then((o) => setOrgName(o.name)).catch(() => {});
  }, [authed]);

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  return (
    <>
      <div className="topbar">
        <h1>{orgName || 'backlog'}</h1>
        <div className="spacer" />
        <a href="#" onClick={(e) => { e.preventDefault(); setView('board'); }}>Board</a>
        <a href="#" onClick={(e) => { e.preventDefault(); setView('admin'); }}>Admin</a>
        <span style={{ color: 'var(--muted)', fontSize: 12 }}>{me?.username}</span>
        <button className="ghost" onClick={() => { clearSession(); setAuthed(false); }}>Sign out</button>
      </div>
      {view === 'board' ? <Board /> : <Admin />}
    </>
  );
}
