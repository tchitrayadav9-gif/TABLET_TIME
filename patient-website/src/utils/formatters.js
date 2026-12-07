export const MEAL_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  custom: 'Custom',
};

export const FOOD_TIMING_LABELS = {
  before_food: 'Before food',
  after_food: 'After food',
  with_food: 'With food',
  anytime: 'Anytime',
};

export const FREQUENCY_LABELS = {
  once_daily: 'Once daily',
  twice_daily: 'Twice daily',
  thrice_daily: 'Thrice daily',
  weekly: 'Weekly',
  custom: 'Custom',
  as_needed: 'As needed',
};

export const STATUS_STYLES = {
  taken: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-sky-50 text-sky-700 border-sky-200',
  snoozed: 'bg-amber-50 text-amber-700 border-amber-200',
  skipped: 'bg-slate-100 text-slate-600 border-slate-200',
  missed: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function formatTime12h(time24) {
  if (!time24 || !time24.includes(':')) return time24 || '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
