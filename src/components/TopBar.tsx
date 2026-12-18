import { useEffect, useState } from 'react';
import Logo from './Logo';
import { aiStatus } from '../lib/ai';
import { dataMode } from '../lib/reviews';
import { initials, type User } from '../lib/users';

export default function TopBar({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [ai, setAi] = useState<{ configured: boolean; model: string | null } | null>(null);
  useEffect(() => { aiStatus().then(setAi); }, []);

  return (
    <header className="topbar">
      <div className="brand"><Logo /> Crystal People <small>Lite</small></div>
      <span className={`pill ${dataMode === 'supabase' ? 'pill-good' : 'pill-warn'}`} title={dataMode === 'supabase' ? 'Reviews are stored in Supabase' : 'Supabase not configured: reviews are stored in this browser'}>
        <span className="dot" /> {dataMode === 'supabase' ? 'Supabase' : 'Demo data'}
      </span>
      {ai && (
        <span className={`pill ${ai.configured ? 'pill-ai' : ''}`} title={ai.configured ? `Model: ${ai.model}` : 'AI_API_KEY not set on the server: rule-based checks only'}>
          <span className="dot" /> {ai.configured ? 'AI on' : 'AI off'}
        </span>
      )}
      <div className="spacer" />
      <div className="row">
        <div className="avatar">{initials(user.name)}</div>
        <div style={{ lineHeight: 1.2 }}>
          <div style={{ fontWeight: 600 }}>{user.name}</div>
          <div className="small muted">{user.kind === 'manager' ? 'Manager' : 'Employee'} · {user.role}</div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onLogout}>Sign out</button>
      </div>
    </header>
  );
}
