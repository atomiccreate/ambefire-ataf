const CLIENT_RATE_KEY_STORAGE = 'amberfire_ai_user_key_v1';

let activeAiRateUid: string | null = null;

export function setActiveAiRateUid(uid: string | null) {
  activeAiRateUid = uid && uid.trim() && uid !== 'guest' ? uid.trim().slice(0, 64) : null;
}

export function getAiClientUserKey(explicitKey?: string): string {
  if (activeAiRateUid) {
    return `uid:${activeAiRateUid}`;
  }

  if (explicitKey && explicitKey.trim() && explicitKey !== 'guest') {
    return `uid:${explicitKey.trim().slice(0, 64)}`;
  }

  try {
    let browserId = window.localStorage.getItem(CLIENT_RATE_KEY_STORAGE);
    if (!browserId) {
      browserId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `usr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(CLIENT_RATE_KEY_STORAGE, browserId);
    }
    return `dev:${browserId}`;
  } catch {
    return 'dev:session';
  }
}

export function getAiUserHeaders(explicitKey?: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-amberfire-user': getAiClientUserKey(explicitKey),
  };
}
