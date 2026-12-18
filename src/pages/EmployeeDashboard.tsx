import { useEffect, useState } from 'react';
import type { Review } from '../../shared/types';
import GrowthDigest from '../components/GrowthDigest';
import { OverallBadge, ScorePills } from '../components/Scores';
import TrendChart from '../components/TrendChart';
import { overall } from '../lib/analysis';
import { dateTime, fmt1, monthLabel } from '../lib/format';
import { listReviewsForEmployee } from '../lib/reviews';
import { initials, type User } from '../lib/users';

export default function EmployeeDashboard({ employee }: { employee: User }) {
  const [reviews, setReviews] = useState<Review[] | null>(null); // newest first
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    listReviewsForEmployee(employee.id).then(setReviews).catch((e) => setError((e as Error).message));
  }, [employee.id]);

  function jumpTo(month: string) {
    document.getElementById(`review-${month}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setFlash(month);
    setTimeout(() => setFlash(null), 1700);
  }

  if (error) return <main className="page"><div className="error">Could not load your reviews: {error}</div></main>;
  if (!reviews) return <main className="page"><p className="muted">Loading…</p></main>;

  const oldestFirst = [...reviews].reverse();
  const latest = reviews[0];
  const avg = reviews.length ? reviews.reduce((a, r) => a + overall(r), 0) / reviews.length : 0;

  return (
    <main className="page">
      <div className="card card-pad" style={{ marginBottom: 18 }}>
        <div className="profile">
          <div className="avatar avatar-lg">{initials(employee.name)}</div>
          <div>
            <h1>{employee.name}</h1>
            <p className="muted">{employee.role} · reviewed by your manager each month</p>
          </div>
          <div className="spacer" />
          {latest && (
            <div className="row" style={{ gap: 28 }}>
              <div><div className="small muted">Latest ({monthLabel(latest.review_month)})</div><OverallBadge scores={latest} /></div>
              <div><div className="small muted">Average</div><div style={{ fontSize: 20, fontWeight: 700 }}>{fmt1(avg)}</div></div>
              <div><div className="small muted">Reviews</div><div style={{ fontSize: 20, fontWeight: 700 }}>{reviews.length}</div></div>
            </div>
          )}
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="card card-pad"><h2>No reviews yet</h2><p className="muted">Your monthly check-ins will appear here once your manager submits them.</p></div>
      ) : (
        <div className="emp-grid">
          <div className="stack" style={{ gap: 18 }}>
            <div className="card card-pad"><TrendChart reviews={oldestFirst} /></div>

            <div>
              <h2 style={{ marginBottom: 12 }}>Feedback timeline</h2>
              <div className="timeline">
                {reviews.map((r, i) => {
                  const prev = reviews[i + 1];
                  const m = r.review_month.slice(0, 7);
                  return (
                    <article id={`review-${m}`} key={r.id} className={`tl-item ${flash === m ? 'flash' : ''}`}>
                      <div className="card card-pad">
                        <div className="row">
                          <h3 style={{ fontSize: 15 }}>{monthLabel(r.review_month, true)}</h3>
                          {i === 0 && <span className="pill pill-brand">Latest</span>}
                          <div className="spacer" />
                          <OverallBadge scores={r} />
                        </div>
                        <ScorePills scores={r} prev={prev} />
                        <p className="quote">{r.comment}</p>
                        <p className="small muted" style={{ marginTop: 10 }}>
                          {r.manager_name} · {dateTime(r.created_at)}
                          {r.updated_at !== r.created_at && ` · edited ${dateTime(r.updated_at)}`}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          <aside style={{ position: 'sticky', top: 76 }}>
            <GrowthDigest employee={employee} reviews={oldestFirst} onJump={jumpTo} />
          </aside>
        </div>
      )}
    </main>
  );
}
