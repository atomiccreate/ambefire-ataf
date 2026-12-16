export const GUEST_DAILY_LIMIT = 50;

const GUEST_QUOTA_STORAGE_KEY = 'amberfire_guest_daily_quota_v1';

export interface GuestQuotaState {
  day: string;
  used: number;
  remaining: number;
  limit: number;
}

function getTodayUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getLocalGuestQuota(): GuestQuotaState {
  const today = getTodayUtcDay();
  try {
    const raw = window.localStorage.getItem(GUEST_QUOTA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { day?: string; used?: number };
      if (parsed.day === today && typeof parsed.used === 'number' && Number.isFinite(parsed.used)) {
        const used = Math.max(0, Math.min(GUEST_DAILY_LIMIT, Math.floor(parsed.used)));
        return {
          day: today,
          used,
          remaining: Math.max(0, GUEST_DAILY_LIMIT - used),
          limit: GUEST_DAILY_LIMIT,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    day: today,
    used: 0,
    remaining: GUEST_DAILY_LIMIT,
    limit: GUEST_DAILY_LIMIT,
  };
}

export function saveLocalGuestQuota(used: number, day: string = getTodayUtcDay()): GuestQuotaState {
  const clamped = Math.max(0, Math.min(GUEST_DAILY_LIMIT, Math.floor(used)));
  const state: GuestQuotaState = {
    day,
    used: clamped,
    remaining: Math.max(0, GUEST_DAILY_LIMIT - clamped),
    limit: GUEST_DAILY_LIMIT,
  };
  try {
    window.localStorage.setItem(GUEST_QUOTA_STORAGE_KEY, JSON.stringify({ day, used: clamped }));
  } catch {
    // ignore storage errors
  }
  return state;
}

export function incrementLocalGuestQuota(): GuestQuotaState {
  const cur = getLocalGuestQuota();
  return saveLocalGuestQuota(cur.used + 1, cur.day);
}
