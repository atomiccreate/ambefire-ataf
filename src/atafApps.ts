import { AtafActionRecord, ConnectedAtafApp } from './types';

export function getDefaultBridgeUrl(siteUrl: string): string {
  const safe = normalizeSafeHttpUrl(siteUrl);
  return safe ? `${safe}/api/venex-bridge` : '';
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
      bridgeUrl: 'https://chatterchap.netlify.app/api/venex-bridge',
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
      bridgeUrl: 'https://v0-janisland.vercel.app/api/venex-bridge',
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
      bridgeUrl: 'https://atomic-typing.vercel.app/api/venex-bridge',
      connected: true,
      isBuiltIn: true,
    },
  ];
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
      Boolean(def) && /\/api\/vexel-bridge\/?$/i.test(trimmedBridge);
    const resolvedBridgeUrl =
      trimmedBridge && !isLegacyBuiltInBridge
        ? trimmedBridge
        : def?.bridgeUrl || getDefaultBridgeUrl(item.url);

    const rawContacts = Array.isArray(item.contacts) ? item.contacts.slice(0, 25) : [];
    const migratedContacts =
      def && rawContacts.length === 1 && /^leena$/i.test(String(rawContacts[0]).trim())
        ? def.contacts
        : def && rawContacts.length === 0 && def.contacts.length > 0
        ? def.contacts
        : rawContacts;

    map.set(item.id, {
      ...item,
      ownerUid,
      contacts: migratedContacts,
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
    return mergeConnectedAppsWithDefaults(defaults, parsed as ConnectedAtafApp[], storageKey);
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
    return Array.isArray(parsed) ? (parsed as AtafActionRecord[]).slice(0, 30) : [];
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
