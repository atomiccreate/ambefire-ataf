import { AtafActionRecord, ConnectedAtafApp } from './types';

export function getDefaultBridgeUrl(siteUrl: string): string {
  const safe = normalizeSafeHttpUrl(siteUrl);
  return safe ? `${safe}/api/amber-bridge` : '';
}

export function getDefaultAtafApps(ownerUid = 'guest'): ConnectedAtafApp[] {
  return [
    {
      id: 'chatterchap',
      ownerUid,
      name: 'ChatterChap',
      url: 'https://chatterchap.netlify.app',
      category: 'chat',
      description: 'Real-time ATAF chat app for texting friends and rooms.',
      userHandle: '',
      contacts: ['ATAF'],
      statsText: '',
      bridgeUrl: '',
      connected: true,
      isBuiltIn: true,
    },
    {
      id: 'janisland',
      ownerUid,
      name: 'Janisland',
      url: 'https://v0-janisland.vercel.app',
      category: 'game',
      description: 'A Fighting Saga by ATAF — story paths, heroes, and Hall of Champions ranks.',
      userHandle: '',
      contacts: ['ATAF'],
      statsText: '',
      bridgeUrl: '',
      connected: true,
      isBuiltIn: true,
    },
    {
      id: 'atomic-typing',
      ownerUid,
      name: 'Atomic Typing',
      url: 'https://atomic-typing.vercel.app',
      category: 'typing',
      description: 'Type faster, talk smarter — WPM lessons, races, certificates, and classrooms.',
      userHandle: '',
      contacts: ['ATAF'],
      statsText: '',
      bridgeUrl: '',
      connected: true,
      isBuiltIn: true,
    },
  ];
}

const LEGACY_EXAMPLE_CONTACT_RE = /^@?leena$/i;
const LEGACY_EXAMPLE_WORD_RE = /\b@?leena\b/gi;

export function replaceLegacyLeenaWithAtaf(text: string): string {
  return String(text || '').replace(LEGACY_EXAMPLE_WORD_RE, 'ATAF');
}

export function sanitizeLegacyAtafAction(action: AtafActionRecord): AtafActionRecord {
  const cleanRecipient = LEGACY_EXAMPLE_CONTACT_RE.test(String(action.recipient || '').trim())
    ? 'ATAF'
    : replaceLegacyLeenaWithAtaf(action.recipient || '');
  const cleanSender = action.sender
    ? LEGACY_EXAMPLE_CONTACT_RE.test(String(action.sender).trim())
      ? 'ATAF'
      : replaceLegacyLeenaWithAtaf(action.sender)
    : action.sender;
  const cleanLaunchUrl = String(action.launchUrl || '').replace(
    /([?&](?:to|recipient|username)=)(?:%40|@)?leena\b/gi,
    '$1ATAF'
  );
  return {
    ...action,
    sender: cleanSender,
    recipient: cleanRecipient,
    payload: replaceLegacyLeenaWithAtaf(action.payload || ''),
    summary: replaceLegacyLeenaWithAtaf(action.summary || ''),
    launchUrl: cleanLaunchUrl,
  };
}

export function mergeConnectedAppsWithDefaults(
  defaults: ConnectedAtafApp[],
  existingList: ConnectedAtafApp[],
  ownerUid: string
): ConnectedAtafApp[] {
  const map = new Map<string, ConnectedAtafApp>();
  for (const def of defaults) {
    map.set(def.id, { ...def, ownerUid });
  }
  for (const item of existingList) {
    if (!item || typeof item.id !== 'string' || typeof item.url !== 'string') continue;
    const def = map.get(item.id);
    const trimmedBridge = typeof item.bridgeUrl === 'string' ? item.bridgeUrl.trim() : '';
    const isLegacyBuiltInBridge =
      Boolean(def) && /\/api\/(?:vexel|venex)-bridge\/?$/i.test(trimmedBridge);
    const migratedCustomBridge =
      !def && /\/api\/(?:vexel|venex)-bridge\/?$/i.test(trimmedBridge)
        ? trimmedBridge.replace(/\/api\/(?:vexel|venex)-bridge\/?$/i, '/api/amber-bridge')
        : trimmedBridge;
    const resolvedBridgeUrl =
      migratedCustomBridge && !isLegacyBuiltInBridge
        ? migratedCustomBridge
        : def?.bridgeUrl || '';

    const rawContacts = Array.isArray(item.contacts) ? item.contacts.slice(0, 25) : [];
    const seen = new Set<string>();
    const filteredContacts: string[] = [];
    for (const rawContact of rawContacts) {
      const cleaned = LEGACY_EXAMPLE_CONTACT_RE.test(String(rawContact).trim())
        ? 'ATAF'
        : replaceLegacyLeenaWithAtaf(String(rawContact).trim());
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        filteredContacts.push(cleaned);
      }
    }
    const migratedContacts =
      def && filteredContacts.length === 0 && def.contacts.length > 0
        ? def.contacts
        : filteredContacts;

    const rawHandle = typeof item.userHandle === 'string' ? item.userHandle.trim() : '';
    const migratedHandle = LEGACY_EXAMPLE_CONTACT_RE.test(rawHandle)
      ? ''
      : replaceLegacyLeenaWithAtaf(rawHandle);
    const migratedStats =
      typeof item.statsText === 'string' ? replaceLegacyLeenaWithAtaf(item.statsText) : '';

    map.set(item.id, {
      ...item,
      ownerUid,
      userHandle: migratedHandle,
      contacts: migratedContacts,
      statsText: migratedStats,
      bridgeUrl: resolvedBridgeUrl,
      isBuiltIn: Boolean(def),
    });
  }
  return Array.from(map.values());
}

export function loadLocalConnectedApps(storageKey: string): ConnectedAtafApp[] {
  const defaults = getDefaultAtafApps(storageKey);
  try {
    const raw =
      localStorage.getItem(`venex_ataf_apps_v1_${storageKey}`) ||
      localStorage.getItem(`vexel_ataf_apps_v1_${storageKey}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    const merged = mergeConnectedAppsWithDefaults(defaults, parsed as ConnectedAtafApp[], storageKey);
    if (/\bleena\b|\/api\/(?:vexel|venex)-bridge/i.test(raw)) {
      saveLocalConnectedApps(storageKey, merged);
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveLocalConnectedApps(storageKey: string, apps: ConnectedAtafApp[]): void {
  try {
    localStorage.setItem(`venex_ataf_apps_v1_${storageKey}`, JSON.stringify(apps));
  } catch {
    // ignore storage limits
  }
}

export function loadLocalAppActions(storageKey: string): AtafActionRecord[] {
  try {
    const raw =
      localStorage.getItem(`venex_ataf_actions_v1_${storageKey}`) ||
      localStorage.getItem(`vexel_ataf_actions_v1_${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = (parsed as AtafActionRecord[]).slice(0, 30).map(sanitizeLegacyAtafAction);
    if (/\bleena\b/i.test(raw)) {
      saveLocalAppActions(storageKey, cleaned);
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveLocalAppActions(storageKey: string, actions: AtafActionRecord[]): void {
  try {
    localStorage.setItem(`venex_ataf_actions_v1_${storageKey}`, JSON.stringify(actions.slice(0, 30)));
  } catch {
    // ignore storage limits
  }
}

export function normalizeSafeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return '';
  }
}
