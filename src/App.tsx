import { useEffect, useState } from 'react';
import Login from './components/Login';
import TopBar from './components/TopBar';
import ManagerDashboard from './pages/ManagerDashboard';
import EmployeeDashboard from './pages/EmployeeDashboard';
import { findUser, type User } from './lib/users';
import { dataMode, resetDemoData } from './lib/reviews';

const SESSION_KEY = 'crystal.session';

export default function App() {
  const [user, setUser] = useState<User | null>(() => findUser(localStorage.getItem(SESSION_KEY) ?? '') ?? null);

  useEffect(() => {
    if (user) localStorage.setItem(SESSION_KEY, user.id);
    else localStorage.removeItem(SESSION_KEY);
  }, [user]);

  if (!user) return <Login onLogin={setUser} />;

  return (
    <>
      <TopBar user={user} onLogout={() => setUser(null)} />
      {user.kind === 'manager' ? <ManagerDashboard manager={user} /> : <EmployeeDashboard employee={user} />}
      <footer className="footer">
        Crystal People (Lite) · data: {dataMode === 'supabase' ? 'Supabase' : 'demo (this browser only)'}
        {dataMode === 'demo' && (
          <>
            {' · '}
            <button className="link" onClick={() => { resetDemoData(); location.reload(); }}>Reset demo data</button>
          </>
        )}
      </footer>
    </>
  );
}
