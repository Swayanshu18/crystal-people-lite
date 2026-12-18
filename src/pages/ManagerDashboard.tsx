import { useCallback, useEffect, useMemo, useState } from 'react';
import { DIMENSIONS, type Review } from '../../shared/types';
import ReviewForm from '../components/ReviewForm';
import { OverallBadge, Sparkline } from '../components/Scores';
import { overall } from '../lib/analysis';
import { aiStatus } from '../lib/ai';
import { currentMonth, fmt1, monthLabel } from '../lib/format';
import { listAllReviews } from '../lib/reviews';
import { EMPLOYEES, initials, type User } from '../lib/users';

export default function ManagerDashboard({ manager }: { manager: User }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [month, setMonth] = useState(currentMonth());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'attention'>('all');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    try {
      setReviews(await listAllReviews());
      setLoadError('');
    } catch (e) {
      setLoadError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); aiStatus().then((s) => setAiEnabled(s.configured)); }, [load]);

  // Reviews grouped per employee, newest first.
  const byEmp = useMemo(() => {
    const m = new Map<string, Review[]>();
    EMPLOYEES.forEach((e) => m.set(e.id, []));
    reviews.forEach((r) => m.get(r.employee_id)?.push(r));
    m.forEach((list) => list.sort((a, b) => b.review_month.localeCompare(a.review_month)));
    return m;
  }, [reviews]);

  const monthKey = `${month}-01`;
  const reviewedIds = new Set(reviews.filter((r) => r.review_month === monthKey).map((r) => r.employee_id));
  const latestBefore = (id: string) => byEmp.get(id)!.find((r) => r.review_month <= monthKey);
  const needsAttention = (id: string) => {
    const r = latestBefore(id);
    return !!r && DIMENSIONS.some((d) => r[d] <= 2);
  };

  const prevMonthKey = (() => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    return d.toISOString().slice(0, 10);
  })();
  const lastMonthRows = reviews.filter((r) => r.review_month === prevMonthKey);
  const teamAvg = lastMonthRows.length ? lastMonthRows.reduce((a, r) => a + overall(r), 0) / lastMonthRows.length : null;
  const attentionCount = EMPLOYEES.filter((e) => needsAttention(e.id)).length;
  const aiAssistedCount = reviews.filter((r) => r.ai_assisted).length;

  const visible = EMPLOYEES.filter((e) => {
    if (query && !`${e.name} ${e.role}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === 'pending') return !reviewedIds.has(e.id);
    if (filter === 'attention') return needsAttention(e.id);
    return true;
  });

  // Default selection: first employee still pending for this month.
  useEffect(() => {
    if (!loading && !selectedId) setSelectedId((EMPLOYEES.find((e) => !reviewedIds.has(e.id)) ?? EMPLOYEES[0]).id);
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = EMPLOYEES.find((e) => e.id === selectedId);
  const selHistory = selected ? byEmp.get(selected.id)!.filter((r) => r.review_month < monthKey) : [];
  const selExisting = selected ? byEmp.get(selected.id)!.find((r) => r.review_month === monthKey) : undefined;

  function onSaved(r: Review) {
    setReviews((rs) => [...rs.filter((x) => x.id !== r.id && !(x.employee_id === r.employee_id && x.review_month === r.review_month)), r]);
    setToast(`Review saved for ${r.employee_name}`);
    setTimeout(() => setToast(''), 2600);
    const next = EMPLOYEES.find((e) => e.id !== r.employee_id && !reviewedIds.has(e.id));
    if (next) setSelectedId(next.id);
  }

  const doneCount = reviewedIds.size;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Team check-ins</h1>
          <p className="muted">Score each team member for the month and leave feedback they can act on.</p>
        </div>
        <div className="spacer" />
        <label className="field" style={{ fontWeight: 500 }}>
          <span className="small muted">Review month</span>
          <input className="input" type="month" value={month} max={currentMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} style={{ width: 180 }} />
        </label>
      </div>

      {loadError && <div className="error" style={{ marginBottom: 14 }}>Could not load reviews: {loadError}</div>}

      <div className="stats">
        <div className="card stat">
          <div className="label">Reviewed for {monthLabel(month)}</div>
          <div className="value">{doneCount}<span className="muted" style={{ fontSize: 15, fontWeight: 500 }}> / {EMPLOYEES.length}</span></div>
          <div className="progress"><div style={{ width: `${(doneCount / EMPLOYEES.length) * 100}%` }} /></div>
        </div>
        <div className="card stat">
          <div className="label">Team average · {monthLabel(prevMonthKey)}</div>
          <div className="value">{teamAvg === null ? '—' : fmt1(teamAvg)}</div>
          <div className="sub">mean of all three scores</div>
        </div>
        <div className="card stat">
          <div className="label">Needs attention</div>
          <div className="value" style={{ color: attentionCount ? 'var(--bad)' : undefined }}>{attentionCount}</div>
          <div className="sub">a score of 2 or less in their latest review</div>
        </div>
        <div className="card stat">
          <div className="label">AI-assisted reviews</div>
          <div className="value">{aiAssistedCount}</div>
          <div className="sub">coach rewrite applied before submitting</div>
        </div>
      </div>

      <div className="mgr-grid">
        <aside className="card" style={{ overflow: 'hidden' }}>
          <div className="team-filter">
            <input className="input" placeholder="Search team…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className="select" style={{ width: 128 }} value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
              <option value="all">All ({EMPLOYEES.length})</option>
              <option value="pending">Pending ({EMPLOYEES.length - doneCount})</option>
              <option value="attention">Attention ({attentionCount})</option>
            </select>
          </div>
          <div className="team-list">
            {loading && <p className="card-pad muted">Loading…</p>}
            {!loading && visible.length === 0 && <p className="card-pad muted">No one matches.</p>}
            {!loading && visible.map((e) => {
              const list = byEmp.get(e.id)!;
              const latest = list[0];
              const done = reviewedIds.has(e.id);
              return (
                <button key={e.id} className={`team-item ${e.id === selectedId ? 'active' : ''}`} onClick={() => setSelectedId(e.id)}>
                  <div className="avatar">{initials(e.name)}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <span className="name">{e.name}</span>
                      {needsAttention(e.id) && <span title="Latest review has a score of 2 or less" style={{ color: 'var(--bad)', fontSize: 12 }}>●</span>}
                    </div>
                    <div className="meta">{e.role}</div>
                  </div>
                  <Sparkline values={list.slice(0, 6).reverse().map(overall)} />
                  {done ? <span className="pill pill-good">Done</span> : latest ? <OverallBadge scores={latest} /> : <span className="pill">New</span>}
                </button>
              );
            })}
          </div>
        </aside>

        <section className="card">
          {selected ? (
            <>
              <div className="card-head">
                <div className="avatar avatar-lg">{initials(selected.name)}</div>
                <div>
                  <h2>{selected.name}</h2>
                  <div className="muted small">{selected.role} · {selHistory.length} previous review{selHistory.length === 1 ? '' : 's'}</div>
                </div>
                <div className="spacer" />
                <span className={`pill ${selExisting ? 'pill-good' : 'pill-warn'}`}>{selExisting ? 'Reviewed' : 'Pending'} · {monthLabel(month)}</span>
              </div>
              <div className="card-pad">
                <ReviewForm
                  key={`${selected.id}-${month}-${selExisting?.updated_at ?? 'new'}`}
                  employee={selected}
                  manager={manager}
                  month={month}
                  existing={selExisting}
                  history={selHistory}
                  aiEnabled={aiEnabled}
                  onSaved={onSaved}
                />
              </div>
            </>
          ) : (
            <p className="card-pad muted">Select a team member.</p>
          )}
        </section>
      </div>

      {toast && <div className="toast" role="status">✓ {toast}</div>}
    </main>
  );
}
