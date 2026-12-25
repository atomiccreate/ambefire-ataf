import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Bell,
  ArrowRightLeft,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Lock,
  Settings,
  Search,
  Ban,
} from 'lucide-react';
import {
  auth,
  signOutAccount,
  testConnection,
  loadUserProfile,
  createUserProfile,
  saveUserProfileUpdates,
  incrementUserStat,
  loadSavedRoasts,
  saveRoastToFirestore,
  deleteSavedRoast,
  loadGameMatches,
  recordGameMatch,
  loadParentFamilies,
  createFamilyGroup,
  subscribeFamilyMembers,
  addMemberToFamily,
  updateFamilyMemberControls,
  removeFamilyMember,
  loadConnectedApps,
  saveConnectedAppToFirestore,
  deleteConnectedAppFromFirestore,
  loadAppActions,
  saveAppActionToFirestore,
  ATOMIC_PSD_ADMIN_EMAIL,
  isAtomicPsdAdmin,
  hasVerifiedGoogleAccount,
  createAtomicPsdReport,
  loadUserAtomicPsdReports,
  loadAllAtomicPsdReportsAdmin,
  reviewAtomicPsdReportAdmin,
  subscribeSecurityReportsAdmin,
  subscribeAdminChat,
  subscribeAdminShifts,
  subscribeSuspendedUsersAdmin,
  subscribeMySuspension,
  subscribeLeaderboard,
  upsertLeaderboardMatch,
} from './firebase';
import {
  calculateAge,
  getDefaultBirthDateForAge,
  getDefaultThemeForMode,
  getThemeById,
} from './themes';
import { LANGUAGE_OPTIONS, getLanguageOption, getTranslations } from './i18n';
import {
  AccountMode,
  AdminChatMessage,
  AdminShiftRecord,
  AppLanguage,
  AppSection,
  AppSettings,
  AtafActionRecord,
  AtomicPsdReport,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  AtomicPsdStatus,
  ConnectedAtafApp,
  FamilyGroup,
  FamilyMember,
  GameMatch,
  GameType,
  LeaderboardEntry,
  SavedRoast,
  SuspendedUserRecord,
  ThemeDefinition,
  UserProfile,
} from './types';
import {
  loadLocalAtomicPsdReports,
  saveLocalAtomicPsdReports,
} from './utils/atomicPsd';
import { setActiveAiRateUid } from './utils/userRateKey';
import { loadAppSettings, saveAppSettings } from './settings';
import {
  getDefaultAtafApps,
  loadLocalAppActions,
  loadLocalConnectedApps,
  mergeConnectedAppsWithDefaults,
  saveLocalAppActions,
  saveLocalConnectedApps,
} from './atafApps';
import { AtafBrandMark, AtafChannelLogo, MascotAvatar, VenexThunderboltLogo } from './components/Branding';
import { ChatPanel } from './components/ChatPanel';
import { AuthModal } from './components/AuthModal';
import type { SettingsTab } from './components/SettingsModal';
import type { PhaseOneTab } from './components/PhaseOneHub';
import { APP_RELEASE_LABEL } from './release';

const SettingsModal = React.lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const CodeStudio = React.lazy(() =>
  import('./components/CodeStudio').then((m) => ({ default: m.CodeStudio }))
);
const RoastStudio = React.lazy(() =>
  import('./components/RoastStudio').then((m) => ({ default: m.RoastStudio }))
);
const GamesArena = React.lazy(() =>
  import('./components/GamesArena').then((m) => ({ default: m.GamesArena }))
);
const FamilySafetyHub = React.lazy(() =>
  import('./components/FamilySafetyHub').then((m) => ({ default: m.FamilySafetyHub }))
);
const WorkWorkspace = React.lazy(() =>
  import('./components/WorkWorkspace').then((m) => ({ default: m.WorkWorkspace }))
);
const ThemeGallery = React.lazy(() =>
  import('./components/ThemeGallery').then((m) => ({ default: m.ThemeGallery }))
);
const GuestFeaturePreview = React.lazy(() =>
  import('./components/GuestFeaturePreview').then((m) => ({ default: m.GuestFeaturePreview }))
);
const ConnectedAppsHub = React.lazy(() =>
  import('./components/ConnectedAppsHub').then((m) => ({ default: m.ConnectedAppsHub }))
);
const CommandPalette = React.lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const AdminConsole = React.lazy(() =>
  import('./components/AdminConsole').then((m) => ({ default: m.AdminConsole }))
);
const PhaseOneHub = React.lazy(() =>
  import('./components/PhaseOneHub').then((m) => ({ default: m.PhaseOneHub }))
);

const LOCAL_PROFILE_KEY = 'vexel_ai_profile_v1';
const LOCAL_ROASTS_KEY = 'vexel_ai_roasts_v1';
const LOCAL_GAMES_KEY = 'vexel_ai_games_v1';
const LOCAL_LANG_KEY = 'vexel_ai_language_v1';
const WELCOME_SESSION_KEY = 'amberfire_guest_session_v1';
const LAST_ACTIVITY_STORAGE_KEY = 'venex_last_activity_ms_v1';
const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

const GUEST_LOCKED_SECTIONS: ReadonlyArray<AppSection> = [
  'code',
  'roasts',
  'games',
  'work',
  'connect',
  'family',
];

function createGuestProfile(): UserProfile {
  return {
    uid: 'guest',
    displayName: 'Guest',
    email: '',
    birthDate: getDefaultBirthDateForAge(22),
    accountMode: 'adult',
    themeId: 'amberfire',
    familyId: '',
    graduatedToAdult: true,
    linkedAccountName: '',
    linkedAccountEmail: '',
    linkedAccountBirthDate: '',
    linkedAccountMode: 'child',
    linkedAccountThemeId: 'ai-bunny',
    activeSlot: 1,
    gamesWon: 0,
    gamesPlayed: 0,
    roastsGenerated: 0,
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_PROFILE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserProfile;
        // Never restore legacy fake pre-signed-in profiles as signed-in accounts
        if (parsed.uid === 'guest') {
          return {
            ...createGuestProfile(),
            accountMode: parsed.accountMode === 'child' ? 'child' : 'adult',
            themeId: parsed.themeId || 'amberfire',
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return createGuestProfile();
  });

  const isSignedIn = Boolean(firebaseUser);
  const isAdminUser = isAtomicPsdAdmin(firebaseUser);
  const storageKey = firebaseUser?.uid || 'guest';

  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings(storageKey));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('ai');
  const [phaseHubOpen, setPhaseHubOpen] = useState(false);
  const [phaseHubTab, setPhaseHubTab] = useState<PhaseOneTab>('updates');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [clearChatsNonce, setClearChatsNonce] = useState(0);
  const [clearCodeNonce, setClearCodeNonce] = useState(0);
  const [initialGame, setInitialGame] = useState<GameType | undefined>(undefined);
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(WELCOME_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  const openSettings = useCallback(
    (tab: SettingsTab = 'ai') => {
      if (!isSignedIn) {
        setAuthModalOpen(true);
        return;
      }
      setSettingsTab(tab);
      setSettingsOpen(true);
    },
    [isSignedIn]
  );

  const openPhaseHub = useCallback((tab: PhaseOneTab = 'updates') => {
    setPhaseHubTab(tab);
    setPhaseHubOpen(true);
  }, []);

  useEffect(() => {
    if (!isSignedIn && settingsOpen) {
      setSettingsOpen(false);
    }
  }, [isSignedIn, settingsOpen]);

  const dismissWelcome = useCallback(() => {
    setWelcomeDismissed(true);
    try {
      window.sessionStorage.setItem(WELCOME_SESSION_KEY, '1');
    } catch {
      // ignore sessionStorage errors
    }
  }, []);

  const resetToSignInScreen = useCallback(() => {
    setWelcomeDismissed(false);
    try {
      window.sessionStorage.removeItem(WELCOME_SESSION_KEY);
    } catch {
      // ignore sessionStorage errors
    }
  }, []);

  const [section, setSection] = useState<AppSection>('chat');
  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_LANG_KEY) as AppLanguage | null;
      if (saved && LANGUAGE_OPTIONS.some((l) => l.code === saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'en';
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [childPromptBanner, setChildPromptBanner] = useState(false);
  const [idleSignedOutNotice, setIdleSignedOutNotice] = useState(false);
  const [graduationNotice, setGraduationNotice] = useState<{
    type: 'auto' | 'member' | 'self';
    name?: string;
  } | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const prevSignedInUidRef = useRef<string | null>(null);
  const idleSigningOutRef = useRef(false);

  const [savedRoasts, setSavedRoasts] = useState<SavedRoast[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_ROASTS_KEY);
      return raw ? (JSON.parse(raw) as SavedRoast[]) : [];
    } catch {
      return [];
    }
  });

  const [recentMatches, setRecentMatches] = useState<GameMatch[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_GAMES_KEY);
      return raw ? (JSON.parse(raw) as GameMatch[]) : [];
    } catch {
      return [];
    }
  });

  const [familyGroup, setFamilyGroup] = useState<FamilyGroup | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [previewChildId, setPreviewChildId] = useState<string | null>(null);
  const [connectedApps, setConnectedApps] = useState<ConnectedAtafApp[]>(() =>
    loadLocalConnectedApps(storageKey)
  );
  const [appActions, setAppActions] = useState<AtafActionRecord[]>(() =>
    loadLocalAppActions(storageKey)
  );
  const [securityReports, setSecurityReports] = useState<AtomicPsdReport[]>(() =>
    loadLocalAtomicPsdReports(storageKey)
  );
  const [adminChatMessages, setAdminChatMessages] = useState<AdminChatMessage[]>([]);
  const [adminShifts, setAdminShifts] = useState<AdminShiftRecord[]>([]);
  const [suspendedUsers, setSuspendedUsers] = useState<SuspendedUserRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [mySuspension, setMySuspension] = useState<SuspendedUserRecord | null>(null);
  const lastPsdSignalAtRef = useRef<Record<string, number>>({});
  const [pendingAtafPrompt, setPendingAtafPrompt] = useState<{ id: number; prompt: string } | null>(
    null
  );

  const activeChildMember = useMemo(() => {
    if (previewChildId) {
      return familyMembers.find((m) => m.memberId === previewChildId) ?? null;
    }
    if (firebaseUser) {
      return familyMembers.find((m) => m.childUid && m.childUid === firebaseUser.uid) ?? null;
    }
    return null;
  }, [previewChildId, familyMembers, firebaseUser]);

  // Resolve active account slot or previewed child profile
  const activeState = useMemo(() => {
    if (activeChildMember) {
      const age = calculateAge(activeChildMember.birthDate);
      const isMemberAdult = age >= 18 && !activeChildMember.forceChildMode;
      const memberTheme = getThemeById(activeChildMember.themeId);
      const mode: AccountMode = isMemberAdult
        ? !activeChildMember.workModeBlocked && memberTheme.category === 'work'
          ? 'work'
          : activeChildMember.mode
        : 'child';
      return {
        name: activeChildMember.displayName,
        birthDate: activeChildMember.birthDate,
        age,
        mode,
        themeId: activeChildMember.themeId,
        isAdult: isMemberAdult,
      };
    }

    if (profile.activeSlot === 2 && profile.linkedAccountName) {
      const bday = profile.linkedAccountBirthDate || getDefaultBirthDateForAge(10);
      const age = calculateAge(bday);
      const mode: AccountMode = age < 18 ? 'child' : profile.linkedAccountMode || 'adult';
      return {
        name: profile.linkedAccountName,
        birthDate: bday,
        age,
        mode,
        themeId: profile.linkedAccountThemeId || getDefaultThemeForMode(mode),
        isAdult: age >= 18,
      };
    }

    const age = calculateAge(profile.birthDate);
    const mode: AccountMode = age < 18 ? 'child' : profile.accountMode;
    return {
      name: profile.displayName,
      birthDate: profile.birthDate,
      age,
      mode,
      themeId: profile.themeId,
      isAdult: age >= 18,
    };
  }, [activeChildMember, profile]);

  const activeTheme: ThemeDefinition = useMemo(
    () => getThemeById(activeState.themeId),
    [activeState.themeId]
  );

  const activeAgeGroup = useMemo(() => {
    if (!isSignedIn) return 'Guest (18+)';
    if (activeState.age < 13) return `Child (Under 13 · Age ${activeState.age})`;
    if (activeState.age < 18) return `Teen (13-17 · Age ${activeState.age})`;
    if (activeState.mode === 'work') return `Adult (Work 18+ · Age ${activeState.age})`;
    return `Adult (18+ · Age ${activeState.age})`;
  }, [isSignedIn, activeState.age, activeState.mode]);

  const langOpt = useMemo(() => getLanguageOption(language), [language]);
  const t = useMemo(() => getTranslations(language), [language]);

  // Sync Tailwind dark class, reduce-motion class & language attributes on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', activeTheme.isDark);
    document.documentElement.classList.toggle('venex-reduce-motion', settings.reduceMotion);
    document.documentElement.lang = langOpt.code;
    document.documentElement.dir = langOpt.dir || 'ltr';
  }, [activeTheme.isDark, settings.reduceMotion, langOpt]);

  useEffect(() => {
    setSettings(loadAppSettings(storageKey));
    setConnectedApps(loadLocalConnectedApps(storageKey));
    setAppActions(loadLocalAppActions(storageKey));
    setSecurityReports(loadLocalAtomicPsdReports(storageKey));
  }, [storageKey]);

  const handleUpdateSettings = useCallback(
    (next: AppSettings) => {
      setSettings(next);
      saveAppSettings(storageKey, next);
    },
    [storageKey]
  );

  const handleClearSavedChats = useCallback(() => {
    try {
      localStorage.removeItem(`vexel_ai_chats_v1_${storageKey}`);
    } catch {
      // ignore
    }
    setClearChatsNonce((n) => n + 1);
  }, [storageKey]);

  const handleClearCodeHistory = useCallback(() => {
    try {
      localStorage.removeItem('vexel_ai_code_history_v1');
    } catch {
      // ignore
    }
    setClearCodeNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    setConnectedApps(loadLocalConnectedApps(storageKey));
    setAppActions(loadLocalAppActions(storageKey));
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_LANG_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  // Persist local cache
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ROASTS_KEY, JSON.stringify(savedRoasts.slice(0, 25)));
    } catch {
      // ignore
    }
  }, [savedRoasts]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify(recentMatches.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [recentMatches]);

  // Global Ctrl+K / Cmd+K Quick Command Palette hotkey
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  // Startup Firestore connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setFamilyGroup(null);
        setFamilyMembers([]);
        setPreviewChildId(null);
        setProfile((prev) =>
          prev.uid === 'guest'
            ? prev
            : createGuestProfile()
        );
        setConnectedApps(loadLocalConnectedApps('guest'));
        setAppActions(loadLocalAppActions('guest'));
        setSection((prev) => (GUEST_LOCKED_SECTIONS.includes(prev) ? 'chat' : prev));
        return;
      }

      if (!user.emailVerified) {
        return;
      }

      try {
        const existing = await loadUserProfile(user.uid);
        if (existing) {
          // Check automatic age-18 graduation on load
          const age = calculateAge(existing.birthDate);
          if (age >= 18 && existing.accountMode === 'child' && !existing.graduatedToAdult) {
            const upgraded: UserProfile = {
              ...existing,
              accountMode: 'adult',
              themeId: 'amberfire',
              graduatedToAdult: true,
            };
            await saveUserProfileUpdates(user.uid, {
              accountMode: 'adult',
              themeId: 'amberfire',
              graduatedToAdult: true,
            });
            setProfile(upgraded);
            setGraduationNotice({ type: 'auto' });
          } else {
            setProfile(existing);
          }
        } else {
          const fresh: UserProfile = {
            ...createGuestProfile(),
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Amberfire User',
            email: user.email || 'user@amberfire.ai',
          };
          await createUserProfile(fresh);
          setProfile(fresh);
        }

        const isAdminUser = isAtomicPsdAdmin(user);
        const [roasts, matches, families, cloudApps, cloudActions, cloudReports] = await Promise.all([
          loadSavedRoasts(user.uid),
          loadGameMatches(user.uid),
          loadParentFamilies(user.uid),
          loadConnectedApps(user.uid),
          loadAppActions(user.uid),
          isAdminUser
            ? loadAllAtomicPsdReportsAdmin()
            : loadUserAtomicPsdReports(user.uid),
        ]);
        if (roasts.length > 0) setSavedRoasts(roasts);
        if (matches.length > 0) setRecentMatches(matches);
        if (families.length > 0) setFamilyGroup(families[0]);
        const defaults = getDefaultAtafApps(user.uid);
        const mergedApps = mergeConnectedAppsWithDefaults(defaults, cloudApps, user.uid);
        setConnectedApps(mergedApps);
        saveLocalConnectedApps(user.uid, mergedApps);

        // Ensure built-in ATAF apps & default Bridge URLs are synced in Firestore
        const cloudById = new Map(cloudApps.map((c) => [c.id, c]));
        const appsNeedingSync = mergedApps.filter((app) => {
          const cloudRec = cloudById.get(app.id);
          return (
            !cloudRec ||
            cloudRec.bridgeUrl !== app.bridgeUrl ||
            cloudRec.userHandle !== app.userHandle ||
            (cloudRec.statsText || '') !== app.statsText ||
            (cloudRec.contacts || []).join(',') !== app.contacts.join(',')
          );
        });
        if (appsNeedingSync.length > 0) {
          void Promise.allSettled(
            appsNeedingSync.map((app) =>
              saveConnectedAppToFirestore(user.uid, app, cloudById.has(app.id))
            )
          );
        }
        if (cloudActions.length > 0) {
          setAppActions(cloudActions);
          saveLocalAppActions(user.uid, cloudActions);
        }
        if (cloudReports.length > 0) {
          setSecurityReports(cloudReports);
          saveLocalAtomicPsdReports(user.uid, cloudReports);
        }
      } catch (err) {
        console.error('Bootstrap error:', err);
      }
    });
    return unsub;
  }, []);

  // Auto sign-out after 15 minutes of inactivity while signed in
  useEffect(() => {
    const uid = firebaseUser?.uid ?? null;
    if (!uid) {
      prevSignedInUidRef.current = null;
      idleSigningOutRef.current = false;
      return;
    }

    setIdleSignedOutNotice(false);
    idleSigningOutRef.current = false;

    const now = Date.now();
    const isAccountSwitch =
      prevSignedInUidRef.current !== null && prevSignedInUidRef.current !== uid;
    prevSignedInUidRef.current = uid;

    let initialActivityMs = now;
    if (!isAccountSwitch) {
      try {
        const stored = Number(window.sessionStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) || '0');
        if (Number.isFinite(stored) && stored > 0) {
          initialActivityMs = stored;
        } else {
          window.sessionStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
        }
      } catch {
        // ignore storage errors
      }
    } else {
      try {
        window.sessionStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      } catch {
        // ignore storage errors
      }
    }

    lastActivityRef.current = initialActivityMs;
    let idleTimer: number | null = null;

    const triggerIdleSignOut = () => {
      if (idleSigningOutRef.current) return;
      idleSigningOutRef.current = true;
      setIdleSignedOutNotice(true);
      void signOutAccount();
    };

    const checkIdleExpiry = (): boolean => {
      const elapsed = Date.now() - lastActivityRef.current;
      if (elapsed >= IDLE_TIMEOUT_MS) {
        triggerIdleSignOut();
        return true;
      }
      return false;
    };

    const scheduleIdleTimer = () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      const remaining = Math.max(0, IDLE_TIMEOUT_MS - (Date.now() - lastActivityRef.current));
      idleTimer = window.setTimeout(() => {
        checkIdleExpiry();
      }, remaining + 250);
    };

    if (checkIdleExpiry()) {
      return;
    }
    scheduleIdleTimer();

    let lastRecordedMs = lastActivityRef.current;
    const handleUserActivity = () => {
      if (checkIdleExpiry()) return;
      const tNow = Date.now();
      if (tNow - lastRecordedMs < 5000) return;
      lastRecordedMs = tNow;
      lastActivityRef.current = tNow;
      try {
        window.sessionStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(tNow));
      } catch {
        // ignore storage errors
      }
      scheduleIdleTimer();
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkIdleExpiry();
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'wheel',
      'pointerdown',
      'click',
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    }
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const intervalId = window.setInterval(checkIdleExpiry, 15_000);

    return () => {
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      window.clearInterval(intervalId);
      for (const evt of activityEvents) {
        window.removeEventListener(evt, handleUserActivity);
      }
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [firebaseUser?.uid]);

  // Sync active Firebase UID into AI rate-limit / telemetry header helper
  useEffect(() => {
    setActiveAiRateUid(firebaseUser?.emailVerified ? firebaseUser.uid : null);
  }, [firebaseUser?.uid, firebaseUser?.emailVerified]);

  // Guard Admin Console route if signed-out or non-admin
  useEffect(() => {
    if (!isAdminUser && section === 'admin') {
      setSection('chat');
    }
  }, [isAdminUser, section]);

  // Real-time Firestore subscriptions for Leaderboard, Suspension Status, and Admin Console
  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified) {
      setAdminChatMessages([]);
      setSuspendedUsers([]);
      setMySuspension(null);
      return;
    }

    const unsubs: Array<() => void> = [];
    unsubs.push(
      subscribeLeaderboard(
        (entries) => setLeaderboard(entries),
        (err) => console.error('Leaderboard subscription error:', err)
      )
    );
    unsubs.push(
      subscribeMySuspension(firebaseUser.uid, (rec) => setMySuspension(rec))
    );

    if (isAdminUser) {
      unsubs.push(
        subscribeSecurityReportsAdmin((reports) => {
          setSecurityReports(reports);
          saveLocalAtomicPsdReports(storageKey, reports);
        })
      );
      unsubs.push(subscribeAdminChat(setAdminChatMessages));
      unsubs.push(subscribeAdminShifts(setAdminShifts));
      unsubs.push(subscribeSuspendedUsersAdmin(setSuspendedUsers));
    }

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [authReady, firebaseUser?.uid, firebaseUser?.emailVerified, isAdminUser, storageKey]);

  // Subscribe to family members when familyGroup is active and verified
  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified || !familyGroup?.familyId) return;
    const unsub = subscribeFamilyMembers(
      familyGroup.familyId,
      (members) => setFamilyMembers(members),
      (err) => console.error('Family members subscription error:', err)
    );
    return unsub;
  }, [authReady, firebaseUser?.uid, firebaseUser?.emailVerified, familyGroup?.familyId]);

  const updateProfileBoth = useCallback(
    async (next: UserProfile) => {
      setProfile(next);
      if (firebaseUser?.emailVerified) {
        await saveUserProfileUpdates(firebaseUser.uid, next);
      }
    },
    [firebaseUser]
  );

  const handleLogAtomicPsdSignal = useCallback(
    async (input: {
      sourceArea: AtomicPsdSourceArea;
      signalType: AtomicPsdSignalType;
      severity: AtomicPsdSeverity;
      summary: string;
      evidence?: string;
      ageGroup?: string;
      userQuery?: string;
      aiResponse?: string;
      manual?: boolean;
    }): Promise<void> => {
      if (!firebaseUser || !hasVerifiedGoogleAccount(firebaseUser)) {
        return;
      }
      if (!input.manual) {
        const dedupeKey = `${input.sourceArea}:${input.signalType}`;
        const lastMs = lastPsdSignalAtRef.current[dedupeKey] || 0;
        if (Date.now() - lastMs < 30_000) return;
        lastPsdSignalAtRef.current[dedupeKey] = Date.now();
      }
      const reporterUid = firebaseUser.uid;
      const reporterName = isSignedIn ? activeState.name : t.app.guest;
      const saved = await createAtomicPsdReport(reporterUid, reporterName, {
        sourceArea: input.sourceArea,
        signalType: input.signalType,
        severity: input.severity,
        summary: input.summary,
        evidence: input.evidence,
        ageGroup: input.ageGroup || activeAgeGroup,
        userQuery: input.userQuery || '',
        aiResponse: input.aiResponse || '',
      });
      setSecurityReports((prev) => {
        const next = [saved, ...prev.filter((r) => r.id !== saved.id)].slice(0, 30);
        saveLocalAtomicPsdReports(storageKey, next);
        return next;
      });
    },
    [firebaseUser, storageKey, isSignedIn, activeState.name, t.app.guest, activeAgeGroup]
  );

  const handleRefreshSecurityReports = useCallback(async () => {
    if (!firebaseUser || !hasVerifiedGoogleAccount(firebaseUser)) return;
    const loaded = isAtomicPsdAdmin(firebaseUser)
      ? await loadAllAtomicPsdReportsAdmin()
      : await loadUserAtomicPsdReports(firebaseUser.uid);
    setSecurityReports(loaded);
    saveLocalAtomicPsdReports(storageKey, loaded);
  }, [firebaseUser, storageKey]);

  const handleReviewSecurityReport = useCallback(
    async (reportId: string, status: AtomicPsdStatus, adminNote: string) => {
      await reviewAtomicPsdReportAdmin(reportId, status, adminNote);
      const reviewerEmail = firebaseUser?.email || ATOMIC_PSD_ADMIN_EMAIL;
      setSecurityReports((prev) => {
        const next = prev.map((rep) =>
          rep.id === reportId
            ? {
                ...rep,
                status,
                adminNote,
                reviewedBy: reviewerEmail,
                updatedAtMs: Date.now(),
              }
            : rep
        );
        saveLocalAtomicPsdReports(storageKey, next);
        return next;
      });
    },
    [firebaseUser?.email, storageKey]
  );

  const handleModeSwitch = async (targetMode: AccountMode) => {
    if (!isSignedIn && targetMode === 'work') {
      setAuthModalOpen(true);
      return;
    }
    if (activeChildMember?.forceChildMode && targetMode !== 'child') {
      setChildPromptBanner(true);
      void handleLogAtomicPsdSignal({
        sourceArea: 'family',
        signalType: 'unauthorized_access',
        severity: 'medium',
        summary: 'Blocked mode change under parent-locked Child Mode.',
        evidence: `Attempted mode=${targetMode}`,
      });
      return;
    }
    if (targetMode === 'work' && activeChildMember?.workModeBlocked) {
      setChildPromptBanner(true);
      void handleLogAtomicPsdSignal({
        sourceArea: 'work',
        signalType: 'unauthorized_access',
        severity: 'medium',
        summary: 'Blocked Work Mode access on restricted family profile.',
        evidence: `Member=${activeChildMember.displayName}`,
      });
      return;
    }
    if (!activeState.isAdult && targetMode !== 'child') {
      setChildPromptBanner(true);
      void handleLogAtomicPsdSignal({
        sourceArea: 'family',
        signalType: 'child_safety',
        severity: 'low',
        summary: 'Under-18 account blocked from switching out of Child Mode.',
        evidence: `Age=${activeState.age}, requested=${targetMode}`,
      });
      return;
    }

    const nextThemeId =
      targetMode === 'child'
        ? activeTheme.category === 'child'
          ? activeTheme.id
          : 'ai-bunny'
        : targetMode === 'work'
        ? 'executive-slate'
        : activeTheme.category === 'adult'
        ? activeTheme.id
        : 'amberfire';

    if (activeChildMember) {
      const memberDbMode: 'child' | 'adult' = targetMode === 'child' ? 'child' : 'adult';
      if (firebaseUser?.emailVerified && familyGroup) {
        await updateFamilyMemberControls(familyGroup.familyId, activeChildMember.memberId, {
          mode: memberDbMode,
          themeId: nextThemeId,
        });
      } else {
        setFamilyMembers((prev) =>
          prev.map((m) =>
            m.memberId === activeChildMember.memberId
              ? { ...m, mode: memberDbMode, themeId: nextThemeId }
              : m
          )
        );
      }
    } else if (profile.activeSlot === 2 && profile.linkedAccountName) {
      await updateProfileBoth({
        ...profile,
        linkedAccountMode: targetMode,
        linkedAccountThemeId: nextThemeId,
      });
    } else {
      await updateProfileBoth({
        ...profile,
        accountMode: targetMode,
        themeId: nextThemeId,
      });
    }

    if (targetMode === 'work') {
      setSection('work');
    } else if (section === 'work') {
      setSection('chat');
    }
  };

  const handleThemeSelect = async (selected: ThemeDefinition) => {
    if (activeState.age < 18 && selected.category !== 'child') {
      setChildPromptBanner(true);
      return;
    }

    if (activeChildMember) {
      if (selected.category === 'work' && activeChildMember.workModeBlocked) {
        setChildPromptBanner(true);
        return;
      }
      if (firebaseUser?.emailVerified && familyGroup) {
        await updateFamilyMemberControls(familyGroup.familyId, activeChildMember.memberId, {
          themeId: selected.id,
        });
      } else {
        setFamilyMembers((prev) =>
          prev.map((m) =>
            m.memberId === activeChildMember.memberId ? { ...m, themeId: selected.id } : m
          )
        );
      }
      return;
    }

    const nextMode: AccountMode =
      selected.category === 'child'
        ? 'child'
        : selected.category === 'work'
        ? 'work'
        : 'adult';

    if (profile.activeSlot === 2 && profile.linkedAccountName) {
      await updateProfileBoth({
        ...profile,
        linkedAccountMode: nextMode,
        linkedAccountThemeId: selected.id,
      });
    } else {
      await updateProfileBoth({
        ...profile,
        accountMode: nextMode,
        themeId: selected.id,
      });
    }
  };

  const handleSimulateTurn18 = async () => {
    const eighteenBirthDate = getDefaultBirthDateForAge(18);
    if (activeChildMember) {
      if (firebaseUser?.emailVerified && familyGroup) {
        await updateFamilyMemberControls(familyGroup.familyId, activeChildMember.memberId, {
          birthDate: eighteenBirthDate,
          mode: 'adult',
          themeId: 'amberfire',
          forceChildMode: false,
          graduatedAt18: true,
        });
      } else {
        setFamilyMembers((prev) =>
          prev.map((m) =>
            m.memberId === activeChildMember.memberId
              ? {
                  ...m,
                  birthDate: eighteenBirthDate,
                  mode: 'adult',
                  themeId: 'amberfire',
                  forceChildMode: false,
                  graduatedAt18: true,
                }
              : m
          )
        );
      }
      setGraduationNotice({ type: 'member', name: activeChildMember.displayName });
      return;
    }

    if (profile.activeSlot === 2 && profile.linkedAccountName) {
      await updateProfileBoth({
        ...profile,
        linkedAccountBirthDate: eighteenBirthDate,
        linkedAccountMode: 'adult',
        linkedAccountThemeId: 'amberfire',
      });
    } else {
      await updateProfileBoth({
        ...profile,
        birthDate: eighteenBirthDate,
        accountMode: 'adult',
        themeId: 'amberfire',
        graduatedToAdult: true,
      });
    }
    setGraduationNotice({ type: 'self' });
  };

  const handleSaveRoast = async (roast: Omit<SavedRoast, 'id' | 'ownerUid' | 'createdAt'>) => {
    if (firebaseUser?.emailVerified) {
      const saved = await saveRoastToFirestore(firebaseUser.uid, roast);
      await incrementUserStat(firebaseUser.uid, 'roastsGenerated');
      setSavedRoasts((prev) => [saved, ...prev]);
    } else {
      const local: SavedRoast = {
        id: `local_r_${Date.now()}`,
        ownerUid: profile.uid,
        ...roast,
      };
      setSavedRoasts((prev) => [local, ...prev]);
    }
  };

  const handleDeleteRoast = async (id: string) => {
    setSavedRoasts((prev) => prev.filter((r) => r.id !== id));
    if (firebaseUser?.emailVerified && !id.startsWith('local_')) {
      await deleteSavedRoast(firebaseUser.uid, id);
    }
  };

  const handleRecordMatch = useCallback(
    async (match: Omit<GameMatch, 'id' | 'ownerUid' | 'createdAt'>) => {
      const localMatch: GameMatch = {
        id: `match_${Date.now()}`,
        ownerUid: profile.uid,
        ...match,
      };
      setRecentMatches((prev) => [localMatch, ...prev]);
      if (firebaseUser?.emailVerified) {
        await recordGameMatch(firebaseUser.uid, match);
        await incrementUserStat(firebaseUser.uid, 'gamesPlayed');
        if (match.result === 'win') {
          await incrementUserStat(firebaseUser.uid, 'gamesWon');
        }
        await upsertLeaderboardMatch(firebaseUser.uid, activeState.name, match);
      }
    },
    [profile.uid, firebaseUser, activeState.name]
  );

  const handleLogMinutes = useCallback(
    (mins: number) => {
      if (!activeChildMember) return;
      const nextMins = Math.min(1440, activeChildMember.minutesUsedToday + mins);
      if (firebaseUser?.emailVerified && familyGroup) {
        void updateFamilyMemberControls(familyGroup.familyId, activeChildMember.memberId, {
          minutesUsedToday: nextMins,
        });
      } else {
        setFamilyMembers((prev) =>
          prev.map((m) =>
            m.memberId === activeChildMember.memberId ? { ...m, minutesUsedToday: nextMins } : m
          )
        );
      }
    },
    [activeChildMember, firebaseUser?.emailVerified, familyGroup]
  );

  const handleCreateFamily = async (name: string) => {
    if (firebaseUser?.emailVerified) {
      const created = await createFamilyGroup(firebaseUser.uid, profile.displayName, name);
      setFamilyGroup(created);
      await updateProfileBoth({ ...profile, familyId: created.familyId });
    } else {
      setFamilyGroup({
        familyId: `local_fam_${Date.now()}`,
        name,
        parentUid: profile.uid,
        parentName: profile.displayName,
        inviteCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
      });
    }
  };

  const handleAddChild = async (input: {
    displayName: string;
    birthDate: string;
    themeId: string;
    memberType: 'child' | 'adult';
    childUid?: string;
    dailyLimitMinutes: number;
  }) => {
    if (!familyGroup) return;
    const isAdultMember = input.memberType === 'adult';
    if (firebaseUser?.emailVerified) {
      await addMemberToFamily(familyGroup.familyId, firebaseUser.uid, input);
    } else {
      const member: FamilyMember = {
        memberId: `${isAdultMember ? 'adult' : 'kid'}_${Date.now()}`,
        familyId: familyGroup.familyId,
        parentUid: profile.uid,
        childUid: input.childUid || '',
        displayName: input.displayName,
        birthDate: input.birthDate,
        mode: isAdultMember ? 'adult' : 'child',
        themeId: input.themeId,
        forceChildMode: !isAdultMember,
        roastsAllowed: 'kid-safe',
        dailyLimitMinutes: input.dailyLimitMinutes,
        minutesUsedToday: 0,
        allowTicTacToe: true,
        allowChess: true,
        allowConnectFour: true,
        workModeBlocked: !isAdultMember,
        graduatedAt18: isAdultMember,
      };
      setFamilyMembers((prev) => [...prev, member]);
    }
  };

  const handleUpdateMember = async (memberId: string, updates: Partial<FamilyMember>) => {
    if (!familyGroup) return;
    if (firebaseUser?.emailVerified) {
      await updateFamilyMemberControls(familyGroup.familyId, memberId, updates);
    } else {
      setFamilyMembers((prev) =>
        prev.map((m) => (m.memberId === memberId ? { ...m, ...updates } : m))
      );
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!familyGroup) return;
    if (firebaseUser?.emailVerified) {
      await removeFamilyMember(familyGroup.familyId, memberId);
    } else {
      setFamilyMembers((prev) => prev.filter((m) => m.memberId !== memberId));
    }
  };

  const handleSaveAtafApp = async (app: ConnectedAtafApp) => {
    const normalized: ConnectedAtafApp = {
      ...app,
      ownerUid: firebaseUser?.emailVerified ? firebaseUser.uid : storageKey,
    };
    setConnectedApps((prev) => {
      const exists = prev.some((item) => item.id === normalized.id);
      const next = exists
        ? prev.map((item) => (item.id === normalized.id ? normalized : item))
        : [...prev, normalized];
      saveLocalConnectedApps(storageKey, next);
      return next;
    });
    if (firebaseUser?.emailVerified) {
      await saveConnectedAppToFirestore(firebaseUser.uid, normalized, true);
    }
  };

  const handleDeleteAtafApp = async (appId: string) => {
    setConnectedApps((prev) => {
      const next = prev.filter((item) => item.id !== appId || item.isBuiltIn);
      saveLocalConnectedApps(storageKey, next);
      return next;
    });
    if (firebaseUser?.emailVerified) {
      await deleteConnectedAppFromFirestore(firebaseUser.uid, appId);
    }
  };

  const handleRecordAtafActions = (newActions: AtafActionRecord[]) => {
    if (!Array.isArray(newActions) || newActions.length === 0) return;
    setAppActions((prev) => {
      const seen = new Set(newActions.map((a) => a.id));
      const next = [...newActions, ...prev.filter((a) => !seen.has(a.id))].slice(0, 30);
      saveLocalAppActions(storageKey, next);
      return next;
    });
    if (firebaseUser?.emailVerified) {
      for (const act of newActions) {
        void saveAppActionToFirestore(firebaseUser.uid, act).catch((err) =>
          console.error('Save ATAF action error:', err)
        );
      }
    }
  };

  const handleRunAtafPrompt = (prompt: string) => {
    setPendingAtafPrompt({ id: Date.now(), prompt });
    setSection('chat');
  };

  const hideWorkNav =
    activeState.mode === 'child' || Boolean(activeChildMember?.workModeBlocked);

  const navItems: Array<{ id?: AppSection; label: string; href?: string }> = [
    { id: 'chat', label: t.nav.chat },
    { id: 'code', label: t.nav.code },
    { id: 'roasts', label: t.nav.roasts },
    { id: 'games', label: t.nav.games },
    ...(!hideWorkNav ? [{ id: 'work' as AppSection, label: t.nav.work }] : []),
    { id: 'themes', label: t.nav.themes },
    { label: 'ATAF Support', href: 'https://sites.google.com/view/ataf-atomic-sup/our-websites?authuser=0' },
    { id: 'family', label: t.nav.family },
    ...(isAdminUser ? [{ id: 'admin' as AppSection, label: t.nav.admin }] : []),
  ];

  if (!authReady) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${activeTheme.bgPage} ${activeTheme.textPrimary}`}>
        <div className="amber-bolt-float">
          <VenexThunderboltLogo className="w-12 h-12" />
        </div>
      </div>
    );
  }

  const showEntrySignIn = !firebaseUser && !welcomeDismissed;

  return (
    <div
      data-ataf-theme={activeTheme.id}
      className={`min-h-screen flex flex-col transition-colors duration-200 ${activeTheme.bgPage} ${activeTheme.textPrimary}`}
    >
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className={`border-b ${activeTheme.border} ${activeTheme.bgSurface} backdrop-blur-md sticky top-0 z-30 ataf-fire-header`}>
        <div className="max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setSection('chat')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus:outline-none"
          >
            <VenexThunderboltLogo className="w-8 h-8 shrink-0" />
            <span className="text-lg font-extrabold font-display tracking-tight whitespace-nowrap shrink-0">
              Amberfire
            </span>
          </button>

          {/* Zone 3: Quick Palette, Settings & Account / Guest Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className={`px-2.5 py-2 text-xs font-semibold rounded-lg border ${activeTheme.border} ${activeTheme.bgSubtle} ${activeTheme.textSecondary} hover:opacity-100 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5`}
              title="Ctrl+K / ⌘K"
            >
              <Search className={`w-3.5 h-3.5 ${activeTheme.accentText}`} />
              <span className="hidden sm:inline">{t.commandPalette.triggerBtn}</span>
              <kbd className={`hidden lg:inline px-1 py-0.5 text-[10px] font-mono rounded border ${activeTheme.border}`}>
                ⌘K
              </kbd>
            </button>
            {isSignedIn && (
              <button
                type="button"
                onClick={() => openSettings('ai')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border ${activeTheme.border} ${activeTheme.bgSubtle} ${activeTheme.textPrimary} hover:opacity-90 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5`}
                title={t.app.settingsTooltip}
              >
                <Settings className={`w-3.5 h-3.5 ${activeTheme.accentText}`} />
                <span>{t.nav.settings}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg ${activeTheme.accentBg} ${activeTheme.accentHover} text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-2`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="truncate max-w-[160px]">
                {firebaseUser ? activeState.name : t.app.guestSignIn}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className={`md:hidden border-b ${activeTheme.border} ${activeTheme.bgSurface} px-4 py-2 flex items-center gap-4 overflow-x-auto`}>
        {navItems.map((item) => {
          const lockedForGuest = item.id
            ? !isSignedIn && GUEST_LOCKED_SECTIONS.includes(item.id)
            : false;
          if (item.href) {
            return (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-xs font-semibold whitespace-nowrap shrink-0 pb-1 border-b-2 border-transparent ${activeTheme.textSecondary}`}
              >
                {item.label}
              </a>
            );
          }
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id) setSection(item.id);
              }}
              className={`text-xs font-semibold whitespace-nowrap shrink-0 pb-1 border-b-2 inline-flex items-center gap-1 ${
                section === item.id ? 'border-amber-500' : `border-transparent ${activeTheme.textSecondary}`
              }`}
            >
              {item.id === 'admin' && <ShieldAlert className="w-3 h-3 text-red-500" />}
              {item.label}
              {lockedForGuest && <Lock className="w-3 h-3 opacity-60" />}
            </button>
          );
        })}
      </div>

      <aside className={`hidden md:flex fixed z-20 left-0 top-[68px] bottom-0 w-64 flex-col border-r ${activeTheme.border} ${activeTheme.bgSurface} px-3 py-4`}>
        <div className={`px-3 pb-3 text-[11px] font-semibold uppercase tracking-wider ${activeTheme.textSecondary}`}>
          Workspace
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const lockedForGuest = item.id
              ? !isSignedIn && GUEST_LOCKED_SECTIONS.includes(item.id)
              : false;
            if (item.href) {
              return (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block rounded-lg px-3 py-2.5 text-sm ${activeTheme.textSecondary} hover:opacity-90`}
                >
                  {item.label}
                </a>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (
                    item.id === 'work' &&
                    isSignedIn &&
                    (activeState.mode === 'child' || Boolean(activeChildMember?.workModeBlocked))
                  ) {
                    setChildPromptBanner(true);
                    return;
                  }
                  if (item.id) setSection(item.id);
                }}
                className={`w-full rounded-lg px-3 py-2.5 text-left text-sm inline-flex items-center justify-between gap-2 transition-colors ${
                  section === item.id
                    ? `${activeTheme.accentBg} text-white`
                    : `${activeTheme.textSecondary} hover:opacity-100`
                }`}
              >
                <span className="inline-flex min-w-0 items-center gap-2 truncate">
                  {item.id === 'admin' && <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />}
                  <span className="truncate">{item.label}</span>
                </span>
                {lockedForGuest && <Lock className="w-3 h-3 shrink-0 opacity-70" />}
              </button>
            );
          })}
        </nav>
        <div className={`mt-3 border-t ${activeTheme.border} pt-3 space-y-1`}>
          <button
            type="button"
            onClick={() => openPhaseHub('updates')}
            className={`w-full rounded-lg px-3 py-2.5 text-left text-sm inline-flex items-center gap-2 ${activeTheme.textSecondary} hover:opacity-100`}
          >
            <Sparkles className={`w-4 h-4 ${activeTheme.accentText}`} />
            Updates & Guide
          </button>
          {isSignedIn && (
            <button
              type="button"
              onClick={() => openSettings('ai')}
              className={`w-full rounded-lg px-3 py-2.5 text-left text-sm inline-flex items-center gap-2 ${activeTheme.textSecondary} hover:opacity-100`}
            >
              <Settings className={`w-4 h-4 ${activeTheme.accentText}`} />
              {t.nav.settings}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5 md:ml-64 md:mx-0 md:max-w-none md:w-[calc(100%-16rem)]">
        {/* Notifications: Idle Sign-Out, Child Mode Prompt, 18+ Graduation, Email Verification, Child Preview */}
        {idleSignedOutNotice && !firebaseUser && (
          <div className={`rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs`}>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                <strong>{t.app.idleSignedOutTitle}</strong> {t.app.idleSignedOutDesc}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIdleSignedOutNotice(false);
                  setAuthModalOpen(true);
                }}
                className={`px-3 py-1.5 rounded-lg ${activeTheme.accentBg} ${activeTheme.accentHover} text-white font-semibold whitespace-nowrap`}
              >
                {t.app.signBackIn}
              </button>
              <button
                type="button"
                onClick={() => setIdleSignedOutNotice(false)}
                className={`px-2.5 py-1.5 rounded-lg border ${activeTheme.border}`}
              >
                {t.app.dismiss}
              </button>
            </div>
          </div>
        )}

        {firebaseUser && !firebaseUser.emailVerified && (
          <div className={`rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs`}>
            <span>{t.app.verifyBanner}</span>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className={`px-3 py-1.5 rounded-lg ${activeTheme.accentBg} ${activeTheme.accentHover} text-white font-semibold whitespace-nowrap`}
            >
              {t.app.openAccounts}
            </button>
          </div>
        )}

        {childPromptBanner && (
          <div className={`rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs`}>
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                <strong>{t.app.childBannerTitle}</strong>{' '}
                {activeState.age < 18
                  ? t.app.childBannerUnder18
                  : t.app.childBannerAdult}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void handleModeSwitch('child');
                  setSection('themes');
                  setChildPromptBanner(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold whitespace-nowrap"
              >
                {t.app.switchToChildMode}
              </button>
              <button
                type="button"
                onClick={() => setChildPromptBanner(false)}
                className={`px-2.5 py-1.5 rounded-lg border ${activeTheme.border}`}
              >
                {t.app.dismiss}
              </button>
            </div>
          </div>
        )}

        {graduationNotice && (
          <div className={`rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs`}>
            <div className="flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                {graduationNotice.type === 'auto'
                  ? t.app.turn18Auto
                  : graduationNotice.type === 'member'
                  ? t.app.turn18Member(graduationNotice.name || '')
                  : t.app.turn18Self}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGraduationNotice(null)}
              className={`px-2.5 py-1 rounded-lg border ${activeTheme.border}`}
            >
              {t.app.gotIt}
            </button>
          </div>
        )}

        {activeChildMember && previewChildId && (
          <div className={`rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                {t.app.viewingAs} <strong>{activeChildMember.displayName}</strong>{' '}
                {activeState.isAdult ? t.app.adultFamilyMember : t.app.parentSupervisedChild}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewChildId(null)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold whitespace-nowrap"
            >
              {t.app.returnOwnerAccount}
            </button>
          </div>
        )}

        {/* Workspace Toolbar: Active Profile, Mode Switcher, 2-Account Switcher, Theme Drawer */}
        <section className={`rounded-xl border ${activeTheme.border} ${activeTheme.bgSurface} ataf-fire-panel p-4 flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex items-center gap-3 min-w-0">
            <MascotAvatar theme={activeTheme} sizeClass="w-11 h-11" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold font-display truncate">
                  {isSignedIn ? activeState.name : t.app.guest}
                </h1>
              </div>
              <p className={`text-xs truncate ${activeTheme.textSecondary}`}>
                {isSignedIn
                  ? `${activeTheme.name} · ${t.modes[activeState.mode].toUpperCase()} ${t.nav.mode} · ${t.nav.age} ${activeState.age}`
                  : `${activeTheme.name} · ${t.app.guestChatStatus}`}
              </p>
              <p className={`text-[11px] truncate opacity-80 ${activeTheme.textSecondary}`}>
                {t.app.modeSummary[activeState.mode]}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick 2-Account Slot Switcher (Signed-in only) */}
            {isSignedIn && !activeChildMember && profile.linkedAccountName && (
              <button
                type="button"
                onClick={() =>
                  void updateProfileBoth({
                    ...profile,
                    activeSlot: profile.activeSlot === 1 ? 2 : 1,
                  })
                }
                className={`px-3 py-2 text-xs font-semibold rounded-lg border ${activeTheme.border} ${activeTheme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap shrink-0`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                {t.nav.switchTo} {profile.activeSlot === 1 ? profile.linkedAccountName : profile.displayName}
              </button>
            )}

            {isSignedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => openSettings('ai')}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border ${activeTheme.border} ${activeTheme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90`}
                >
                  <Settings className={`w-3.5 h-3.5 ${activeTheme.accentText}`} />
                  <span>
                    {t.settings.tabs.ai} · {t.modes[activeState.mode].toUpperCase()}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => openSettings('display')}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border ${activeTheme.border} ${activeTheme.bgSubtle} flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90`}
                >
                  <span>{t.settings.tabs.display}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openSettings('workspace')}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg ${activeTheme.accentBg} ${activeTheme.accentHover} text-white flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                >
                  <span>{t.settings.tabs.workspace}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${activeTheme.accentBg} ${activeTheme.accentHover} text-white flex items-center gap-1.5 whitespace-nowrap shrink-0`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{t.preview.signInCreateBtn}</span>
              </button>
            )}
          </div>
        </section>

        {/* Active Feature Viewport */}
        {mySuspension && !isAdminUser ? (
          <div className={`rounded-xl border border-red-500/50 bg-red-500/10 p-8 text-center max-w-xl mx-auto space-y-4`}>
            <Ban className="w-10 h-10 text-red-500 mx-auto" />
            <h2 className="text-xl font-bold font-display">Account Access Shut Down by Amberfire Admin</h2>
            <p className={`text-sm ${activeTheme.textSecondary}`}>
              {mySuspension.reason || 'Suspicious activity or AI usage limit violation was flagged by Atomic PSD.'}
            </p>
            <div className={`text-xs font-mono ${activeTheme.textSecondary}`}>
              Reviewed by {mySuspension.updatedByEmail}
            </div>
            <button
              type="button"
              onClick={() => {
                void signOutAccount().then(() => resetToSignInScreen());
              }}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              Sign Out
            </button>
          </div>
        ) : (
        <div key={section} className="amber-section-enter">
        {section === 'chat' && (
          <ChatPanel
            mode={activeState.mode}
            theme={activeTheme}
            userName={isSignedIn ? activeState.name : t.app.guest}
            ageGroup={activeAgeGroup}
            language={language}
            storageKey={storageKey}
            cloudUid={firebaseUser?.emailVerified ? firebaseUser.uid : null}
            isSignedIn={isSignedIn}
            settings={settings}
            atafApps={connectedApps}
            pendingAtafPrompt={pendingAtafPrompt}
            onConsumePendingPrompt={() => setPendingAtafPrompt(null)}
            onRecordAtafActions={handleRecordAtafActions}
            onOpenConnectHub={() => setSection('connect')}
            onUpdateSettings={handleUpdateSettings}
            onOpenSettings={openSettings}
            onOpenPhaseHub={openPhaseHub}
            onOpenAuth={() => setAuthModalOpen(true)}
            clearChatsNonce={clearChatsNonce}
            onLogActivityMinutes={handleLogMinutes}
            onLogAtomicPsdSignal={handleLogAtomicPsdSignal}
          />
        )}

        <React.Suspense
          fallback={
            section !== 'chat' ? (
              <div className={`rounded-xl border ${activeTheme.border} ${activeTheme.bgSurface} p-8 text-xs ${activeTheme.textSecondary}`}>
                Amberfire...
              </div>
            ) : null
          }
        >
          {!isSignedIn && GUEST_LOCKED_SECTIONS.includes(section) && (
            <GuestFeaturePreview
              section={section}
              theme={activeTheme}
              language={language}
              onSignIn={() => setAuthModalOpen(true)}
              onGoToChat={() => setSection('chat')}
            />
          )}

          {isSignedIn && section === 'code' && (
            <CodeStudio
              mode={activeState.mode}
              theme={activeTheme}
              userName={activeState.name}
              language={language}
              defaultModel={settings.defaultModel}
              defaultThinkMode={settings.defaultThinkMode}
              behavior={settings.behavior}
              completionDing={settings.completionDing}
              clearHistoryNonce={clearCodeNonce}
              onOpenSettings={openSettings}
            />
          )}

          {isSignedIn && section === 'roasts' && (
            <RoastStudio
              mode={activeState.mode}
              theme={activeTheme}
              language={language}
              roastsAllowedByParent={activeChildMember?.roastsAllowed ?? 'kid-safe'}
              savedRoasts={savedRoasts}
              completionDing={settings.completionDing}
              onSaveRoast={handleSaveRoast}
              onDeleteRoast={handleDeleteRoast}
            />
          )}

          {isSignedIn && section === 'games' && (
            <GamesArena
              mode={activeState.mode}
              theme={activeTheme}
              language={language}
              childControls={activeChildMember}
              recentMatches={recentMatches}
              leaderboard={leaderboard}
              currentUserUid={firebaseUser?.uid}
              defaultSoundOn={settings.gameSounds}
              initialGame={initialGame}
              onRecordMatch={handleRecordMatch}
              onLogActivityMinutes={handleLogMinutes}
            />
          )}

          {isSignedIn && section === 'work' && (
            <WorkWorkspace
              theme={activeTheme}
              userName={activeState.name}
              language={language}
              defaultModel={settings.defaultModel}
              defaultThinkMode={settings.defaultThinkMode}
              behavior={settings.behavior}
              completionDing={settings.completionDing}
              onOpenSettings={openSettings}
            />
          )}

          {isSignedIn && section === 'family' && (
            <FamilySafetyHub
              theme={activeTheme}
              language={language}
              isAdult={activeState.isAdult}
              isVerifiedCloudUser={Boolean(firebaseUser?.emailVerified)}
              isGoogleVerifiedUser={hasVerifiedGoogleAccount(firebaseUser)}
              userUid={firebaseUser?.uid || profile.uid}
              userName={profile.displayName}
              familyGroup={familyGroup}
              members={familyMembers}
              onCreateFamily={handleCreateFamily}
              onAddChild={handleAddChild}
              onUpdateMember={handleUpdateMember}
              onRemoveMember={handleRemoveMember}
              onPreviewChildProfile={(member) => setPreviewChildId(member.memberId)}
              onSimulateTurn18={handleSimulateTurn18}
              onOpenAuth={() => setAuthModalOpen(true)}
              isAtomicPsdAdmin={isAtomicPsdAdmin(firebaseUser)}
              securityReports={securityReports}
              onSubmitSecurityReport={(input) =>
                handleLogAtomicPsdSignal({ ...input, manual: true })
              }
              onRefreshSecurityReports={handleRefreshSecurityReports}
            />
          )}

          {isSignedIn && section === 'connect' && (
            <ConnectedAppsHub
              theme={activeTheme}
              language={language}
              apps={connectedApps}
              actions={appActions}
              isCloudSynced={Boolean(firebaseUser?.emailVerified)}
              defaultHandle={activeState.name}
              onSaveApp={handleSaveAtafApp}
              onDeleteApp={handleDeleteAtafApp}
              onRunPrompt={handleRunAtafPrompt}
              onRecordAction={(act) => handleRecordAtafActions([act])}
            />
          )}

          {isAdminUser && section === 'admin' && (
            <AdminConsole
              theme={activeTheme}
              adminEmail={firebaseUser?.email || ''}
              adminName={activeState.name}
              securityReports={securityReports}
              adminChatMessages={adminChatMessages}
              adminShifts={adminShifts}
              suspendedUsers={suspendedUsers}
              leaderboard={leaderboard}
              completionDing={settings.completionDing}
              onReviewReport={handleReviewSecurityReport}
              onSwitchToRealApp={(sec) => setSection(sec || 'chat')}
            />
          )}

          {section === 'themes' && (
            <ThemeGallery
              activeTheme={activeTheme}
              language={language}
              mode={activeState.mode}
              birthDate={activeState.birthDate}
              onSelectTheme={handleThemeSelect}
              onSimulateTurn18={handleSimulateTurn18}
            />
          )}
        </React.Suspense>
        </div>
        )}
      </main>

      {/* Editorial Footer with ATAF (Atomic Tech and Film) Copyright, Sponsors & YouTube Channels */}
      <footer className={`border-t ${activeTheme.border} ${activeTheme.bgSurface} py-5 px-6 mt-8 md:ml-64 md:w-[calc(100%-16rem)]`}>
        <div className="max-w-[1680px] mx-auto flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <VenexThunderboltLogo className="w-5 h-5" />
              <span className="font-semibold">Amberfire</span>
              <span className={activeTheme.textSecondary}>{t.app.by}</span>
              <AtafBrandMark size="md" />
              <a
                href="https://www.youtube.com/@ACAFAtomic1"
                target="_blank"
                rel="noopener noreferrer"
                title="ATAF (@ACAFAtomic1)"
                className="inline-flex items-center hover:opacity-90 transition-opacity"
              >
                <AtafChannelLogo className="w-6 h-6" />
              </a>
              <span className={activeTheme.textSecondary}>{t.app.atafFullName}</span>
              <span className={activeTheme.textSecondary} aria-hidden="true">·</span>
              <span className={`font-medium ${activeTheme.textSecondary}`}>
                {t.app.copyright}
              </span>
              <span className={activeTheme.textSecondary} aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => openPhaseHub('updates')}
                className={`font-mono font-semibold ${activeTheme.accentText} hover:underline`}
              >
                {APP_RELEASE_LABEL}
              </button>
            </div>
            <div className={`flex items-center gap-3 ${activeTheme.textSecondary}`}>
              <span>{t.app.kidSafeThemes}</span>
              <span aria-hidden="true">·</span>
              <span>{t.app.familySafetyGroups}</span>
              <span aria-hidden="true">·</span>
              <span>{t.app.workModeLabel}</span>
            </div>
          </div>

          <div className={`pt-2 border-t ${activeTheme.border} flex flex-col gap-1.5 ${activeTheme.textSecondary}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-semibold">{t.app.sponsorsLabel}</span>
                <a
                  href="https://chatterchap.netlify.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${activeTheme.accentText} hover:underline`}
                >
                  chatterchap.netlify.app
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://v0-janisland.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${activeTheme.accentText} hover:underline`}
                >
                  v0-janisland.vercel.app
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://atomic-typing.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${activeTheme.accentText} hover:underline`}
                >
                  atomic-typing.vercel.app
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-semibold">{t.app.youtubeLabel}</span>
                <a
                  href="https://www.youtube.com/@ACAFAtomic1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${activeTheme.accentText} hover:underline`}
                >
                  @ACAFAtomic1
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="https://www.youtube.com/@ATAFAtomicTech"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${activeTheme.accentText} hover:underline`}
                >
                  @ATAFAtomicTech
                </a>
              </div>
            </div>
            <p className="text-[11px] opacity-90">{t.app.sponsorsChatterbotNote}</p>
          </div>
        </div>
      </footer>

      {(showEntrySignIn || authModalOpen) && (
        <AuthModal
          isOpen={true}
          isEntryScreen={showEntrySignIn && !authModalOpen}
          onContinueGuest={dismissWelcome}
          onSignedOut={resetToSignInScreen}
          onClose={() => setAuthModalOpen(false)}
          firebaseUser={firebaseUser}
          profile={profile}
          theme={activeTheme}
          language={language}
          onProfileChange={(next) => void updateProfileBoth(next)}
          onAgeCheckPrompt={(isMinor) => {
            if (isMinor) {
              setChildPromptBanner(true);
            }
          }}
          onLogAtomicPsdSignal={(input) => void handleLogAtomicPsdSignal(input)}
        />
      )}

      <React.Suspense fallback={null}>
        {isSignedIn && settingsOpen && (
          <SettingsModal
            isOpen={settingsOpen}
            initialTab={settingsTab}
            onClose={() => setSettingsOpen(false)}
            theme={activeTheme}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            language={language}
            onChangeLanguage={setLanguage}
            isSignedIn={isSignedIn}
            userName={isSignedIn ? activeState.name : t.app.guest}
            userEmail={profile.email}
            activeMode={activeState.mode}
            isAdultAccount={activeState.age >= 18 && !Boolean(activeChildMember?.forceChildMode)}
            hideWorkMode={hideWorkNav}
            onSwitchMode={(m) => void handleModeSwitch(m)}
            onOpenThemes={() => setSection('themes')}
            onNavigateSection={(sec) => setSection(sec)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenPhaseHub={() => openPhaseHub('updates')}
            onClearSavedChats={handleClearSavedChats}
            onClearCodeHistory={handleClearCodeHistory}
          />
        )}

        {phaseHubOpen && (
          <PhaseOneHub
            isOpen={phaseHubOpen}
            initialTab={phaseHubTab}
            onClose={() => setPhaseHubOpen(false)}
            theme={activeTheme}
            isSignedIn={isSignedIn}
            isAdmin={isAdminUser}
            onNavigateSection={(sec) => setSection(sec)}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {paletteOpen && (
          <CommandPalette
            isOpen={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            theme={activeTheme}
            language={language}
            mode={activeState.mode}
            isSignedIn={isSignedIn}
            isAdmin={isAdminUser}
            activeModel={settings.defaultModel}
            thinkMode={settings.defaultThinkMode}
            onNavigate={(sec, game) => {
              if (game) setInitialGame(game);
              setSection(sec);
            }}
            onSelectThinkMode={(tm) => handleUpdateSettings({ ...settings, defaultThinkMode: tm })}
            onOpenSettings={openSettings}
            onOpenPhaseHub={openPhaseHub}
          />
        )}
      </React.Suspense>
    </div>
  );
}
