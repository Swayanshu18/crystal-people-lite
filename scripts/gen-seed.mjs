// Generates realistic demo review history for the 20 hardcoded employees.
// Output: src/data/seed.json (Demo mode) and supabase/seed.sql (Supabase).
// Deterministic: re-running produces identical files.
import { readFileSync, writeFileSync } from 'node:fs';

const users = JSON.parse(readFileSync(new URL('../src/data/users.json', import.meta.url), 'utf8'));
const MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];

// ── seeded PRNG ────────────────────────────────────────────────────
let s = 20261218;
const rand = () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const clamp = (n) => Math.max(1, Math.min(5, Math.round(n)));

// ── topics by role ─────────────────────────────────────────────────
const TOPICS = {
  eng: ['the payments API refactor', 'the checkout service', 'the reporting module', 'the auth migration', 'the notification service', 'the search indexing job'],
  fe: ['the dashboard rebuild', 'the accessibility fixes', 'the new settings pages', 'the component library upgrade', 'the checkout UI'],
  mobile: ['the offline-sync feature', 'the Android release', 'the push-notification rework', 'crash-rate fixes'],
  qa: ['the regression suite', 'release testing for v2.4', 'the test-automation backlog', 'bug triage for the mobile app'],
  devops: ['the CI pipeline', 'the Kubernetes migration', 'alerting and on-call runbooks', 'the cloud cost-reduction work'],
  design: ['the onboarding redesign', 'the design system tokens', 'the mobile checkout flow', 'the usability study'],
  data: ['the monthly KPI dashboard', 'the churn analysis', 'the data-quality checks', 'the sales forecast model'],
  support: ['the ticket backlog', 'enterprise escalations', 'the help-centre articles', 'first-response times'],
};
const topicKey = (role) => {
  const r = role.toLowerCase();
  if (r.includes('qa')) return 'qa';
  if (r.includes('devops')) return 'devops';
  if (r.includes('design')) return 'design';
  if (r.includes('data')) return 'data';
  if (r.includes('support')) return 'support';
  if (r.includes('mobile')) return 'mobile';
  if (r.includes('frontend')) return 'fe';
  return 'eng';
};

// ── phrase banks (dimension × score) ───────────────────────────────
const OUTPUT = {
  5: ['Outstanding work on {t} — shipped ahead of schedule with almost no rework.', 'Exceptional quality on {t}; reviewers had very few comments.'],
  4: ['Solid delivery on {t}, with only minor follow-ups needed.', 'Good, dependable output on {t} this month.'],
  3: ['Delivered {t}, but it needed a couple of rounds of fixes before it was ready.', 'Output on {t} was acceptable, though attention to detail slipped in places.'],
  2: ['{T} slipped and needed significant rework after review.', 'Quality on {t} was below what we need — several defects reached QA.'],
  1: ['{T} was not delivered to an acceptable standard and had to be reassigned.'],
};
const ATTEND = {
  5: ['Fully present all month and always on time for standups.', 'Perfect attendance and very punctual.'],
  4: ['Attendance was good — one planned leave, communicated well in advance.', 'Reliable attendance overall.'],
  3: ['Missed a few standups without notice; please flag absences earlier.', 'Attendance was patchy in the second half of the month.'],
  2: ['Several unplanned absences and late log-ins this month affected sprint planning.', 'Attendance has become a concern — four unplanned absences this month.'],
  1: ['Frequent unexplained absences this month — we need to discuss this directly.'],
};
const TEAM = {
  5: ['A real multiplier for the team — mentored {p} and ran a great knowledge-sharing session.', 'Goes out of the way to unblock others; {p} credited them for help on a tricky issue.'],
  4: ['Collaborates well and is responsive in reviews and handoffs.', 'Good team player; keeps others in the loop.'],
  3: ['Helpful when asked, but could be more proactive in sharing context with the team.', 'Collaboration is fine, though status updates could be more regular.'],
  2: ['Some friction in handoffs this month; updates to the team were sparse.', 'Tends to work in isolation — {p} was blocked waiting on answers twice.'],
  1: ['Has been working in isolation and not responding to teammates\u2019 requests.'],
};
const VAGUE = ['Good month overall. Keep it up.', 'Fine work this month.', 'Doing okay, no major concerns.'];

// ── per-employee arcs: [base, slopePerMonth] per dimension, start month index ──
const ARCS = {
  e01: { oq: [5, 0], at: [5, 0], tw: [5, 0] },             // consistent top performer, mentor
  e02: { oq: [2.8, 0.42], at: [4, 0], tw: [4, 0.1] },       // output clearly improving
  e03: { oq: [4, 0], at: [5, -0.6], tw: [4, -0.1] },        // attendance declining sharply
  e04: { oq: [4, 0], at: [4, 0], tw: [4, 0] },              // steady
  e05: { oq: [4.6, 0], at: [4, 0], tw: [2.4, 0] },          // great output, recurring isolation theme
  e07: { oq: [3, 0.25], at: [3.5, 0.1], tw: [3.5, 0.1] },
  e10: { oq: [4, -0.25], at: [4, 0], tw: [4.5, 0] },        // output slipping
  e13: { oq: [3.4, 0], at: [2.6, 0.3], tw: [3.6, 0] },      // attendance recovering
  e19: { oq: [2.4, 0.5], at: [4.4, 0], tw: [3.2, 0.3], start: 3 }, // junior, joined Sep
  e20: { oq: [2.8, 0.3], at: [4.5, 0], tw: [3.6, 0.2], start: 2 }, // junior, joined Aug
};

const fill = (tpl, topic, peer) =>
  tpl.replace('{t}', topic).replace('{T}', topic[0].toUpperCase() + topic.slice(1)).replace('{p}', peer);

const rows = [];
const firstNames = users.employees.map((e) => e.name.split(' ')[0]);

for (const emp of users.employees) {
  const arc = ARCS[emp.id] ?? {
    oq: [3 + rand() * 1.6, (rand() - 0.5) * 0.2],
    at: [3.2 + rand() * 1.6, (rand() - 0.5) * 0.2],
    tw: [3 + rand() * 1.6, (rand() - 0.5) * 0.2],
  };
  const start = arc.start ?? 0;
  const topics = TOPICS[topicKey(emp.role)];
  const peers = firstNames.filter((n) => n !== emp.name.split(' ')[0]);

  for (let i = start; i < MONTHS.length; i++) {
    const k = i - start;
    const noise = () => (rand() - 0.5) * 0.7;
    const oq = clamp(arc.oq[0] + arc.oq[1] * k + noise());
    const at = clamp(arc.at[0] + arc.at[1] * k + noise());
    const tw = clamp(arc.tw[0] + arc.tw[1] * k + noise());
    const topic = pick(topics);
    const peer = pick(peers);

    let comment;
    if (rand() < 0.07 && !['e03', 'e05'].includes(emp.id)) {
      comment = pick(VAGUE);
    } else {
      const parts = [fill(pick(OUTPUT[oq]), topic, peer), fill(pick(ATTEND[at]), topic, peer), fill(pick(TEAM[tw]), topic, peer)];
      if (k === 0 && start > 0) parts.unshift('First review since joining.');
      if (oq <= 3 && rand() < 0.6) parts.push('Next month: write a short test plan before starting each task.');
      if (at <= 3 && rand() < 0.6) parts.push('Please post in the team channel by 10am if you will be out.');
      if (tw <= 3 && rand() < 0.6) parts.push('Try pairing with a teammate at least once a week.');
      comment = parts.join(' ');
    }

    const [y, m] = MONTHS[i].split('-').map(Number);
    const created = new Date(Date.UTC(y, m, 2 + Math.floor(rand() * 4), 9 + Math.floor(rand() * 8), Math.floor(rand() * 60)));
    rows.push({
      id: `seed-${emp.id}-${MONTHS[i]}`,
      employee_id: emp.id,
      employee_name: emp.name,
      manager_id: users.manager.id,
      manager_name: users.manager.name,
      review_month: `${MONTHS[i]}-01`,
      output_quality: oq,
      attendance: at,
      teamwork: tw,
      comment,
      ai_assisted: false,
      created_at: created.toISOString(),
      updated_at: created.toISOString(),
    });
  }
}

writeFileSync(new URL('../src/data/seed.json', import.meta.url), JSON.stringify(rows, null, 1) + '\n');

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const sql = [
  '-- Demo history generated by scripts/gen-seed.mjs. Safe to re-run.',
  'insert into public.reviews (employee_id, employee_name, manager_id, manager_name, review_month, output_quality, attendance, teamwork, comment, ai_assisted, created_at, updated_at) values',
  rows
    .map((r) => `  (${[r.employee_id, r.employee_name, r.manager_id, r.manager_name, r.review_month].map(q).join(', ')}, ${r.output_quality}, ${r.attendance}, ${r.teamwork}, ${q(r.comment)}, false, ${q(r.created_at)}, ${q(r.updated_at)})`)
    .join(',\n'),
  'on conflict (employee_id, review_month) do nothing;',
  '',
].join('\n');
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), sql);

console.log(`Wrote ${rows.length} reviews for ${users.employees.length} employees.`);
