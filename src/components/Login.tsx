import { useState, type FormEvent } from 'react';
import Logo from './Logo';
import { DEMO_PASSWORD, EMPLOYEES, MANAGER, findUser, type User } from '../lib/users';

export default function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [userId, setUserId] = useState(MANAGER.id);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const u = findUser(userId);
    if (!u || password !== DEMO_PASSWORD) return setError('Incorrect password.');
    onLogin(u);
  }

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={submit}>
        <div className="brand"><Logo size={32} /> Crystal People</div>
        <h1>Sign in</h1>
        <p className="muted" style={{ marginTop: 4 }}>Monthly performance check-ins for the team.</p>

        <div className="stack" style={{ marginTop: 22 }}>
          <label className="field">
            User
            <select className="select" value={userId} onChange={(e) => { setUserId(e.target.value); setError(''); }}>
              <optgroup label="Manager">
                <option value={MANAGER.id}>{MANAGER.name} — {MANAGER.role}</option>
              </optgroup>
              <optgroup label="Employees">
                {EMPLOYEES.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.role}</option>)}
              </optgroup>
            </select>
          </label>
          <label className="field">
            Password
            <input className="input" type="password" value={password} autoComplete="current-password"
              onChange={(e) => { setPassword(e.target.value); setError(''); }} placeholder="••••••••" />
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button className="btn btn-primary" type="submit" style={{ height: 40 }}>Sign in</button>
        </div>

        <div className="demo-box">
          <b>Prototype login.</b> Users are hardcoded; every account uses the password <code>{DEMO_PASSWORD}</code>.
          <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => onLogin(MANAGER)}>Enter as manager</button>
            <button type="button" className="btn btn-sm" onClick={() => onLogin(findUser('e03')!)}>Enter as an employee</button>
          </div>
        </div>
      </form>
    </div>
  );
}
