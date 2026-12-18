// Data access for the `reviews` table. Uses Supabase when configured, otherwise a
// localStorage store seeded with the same demo history (so the app works out of the box).
import type { Review, ReviewInput } from '../../shared/types';
import seed from '../data/seed.json';
import { supabase } from './supabase';

export const dataMode: 'supabase' | 'demo' = supabase ? 'supabase' : 'demo';

const COLUMNS =
  'id, employee_id, employee_name, manager_id, manager_name, review_month, output_quality, attendance, teamwork, comment, ai_assisted, created_at, updated_at';

// ── demo store ─────────────────────────────────────────────────────
const LS_KEY = 'crystal.reviews.v1';
function loadLocal(): Review[] {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) {
    try { return JSON.parse(raw) as Review[]; } catch { /* fall through to seed */ }
  }
  localStorage.setItem(LS_KEY, JSON.stringify(seed));
  return seed as Review[];
}
const saveLocal = (rows: Review[]) => localStorage.setItem(LS_KEY, JSON.stringify(rows));
export const resetDemoData = () => localStorage.removeItem(LS_KEY);

const byMonthDesc = (a: Review, b: Review) => b.review_month.localeCompare(a.review_month);

// ── API ────────────────────────────────────────────────────────────

export async function listAllReviews(): Promise<Review[]> {
  if (!supabase) return loadLocal().sort(byMonthDesc);
  const { data, error } = await supabase.from('reviews').select(COLUMNS).order('review_month', { ascending: false });
  if (error) throw new Error(error.message);
  return data as Review[];
}

export async function listReviewsForEmployee(employeeId: string): Promise<Review[]> {
  if (!supabase) return loadLocal().filter((r) => r.employee_id === employeeId).sort(byMonthDesc);
  const { data, error } = await supabase
    .from('reviews')
    .select(COLUMNS)
    .eq('employee_id', employeeId)
    .order('review_month', { ascending: false });
  if (error) throw new Error(error.message);
  return data as Review[];
}

/** Insert, or update the existing review for the same employee + month. */
export async function saveReview(input: ReviewInput): Promise<Review> {
  if (!supabase) {
    const rows = loadLocal();
    const now = new Date().toISOString();
    const i = rows.findIndex((r) => r.employee_id === input.employee_id && r.review_month === input.review_month);
    const row: Review =
      i >= 0 ? { ...rows[i], ...input, updated_at: now } : { ...input, id: crypto.randomUUID(), created_at: now, updated_at: now };
    if (i >= 0) rows[i] = row; else rows.push(row);
    saveLocal(rows);
    return row;
  }
  const { data, error } = await supabase
    .from('reviews')
    .upsert(input, { onConflict: 'employee_id,review_month' })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return data as Review;
}
