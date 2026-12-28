const KEY = 'castline.recentQuickAdd';

export interface RecentQuickAddValues {
  diecast_manufacturer_id?: string;
  scale_id?: string;
  purchase_currency?: string;
}

export function loadRecentQuickAdd(): RecentQuickAddValues {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    return JSON.parse(raw) as RecentQuickAddValues;
  } catch {
    return {};
  }
}

export function saveRecentQuickAdd(patch: RecentQuickAddValues): void {
  try {
    const prev = loadRecentQuickAdd();
    localStorage.setItem(KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {
    // Ignore storage quota errors
  }
}
