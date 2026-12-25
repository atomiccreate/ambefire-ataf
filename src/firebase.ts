import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  setPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  AccountMode,
  AdminChatMessage,
  AdminChatTag,
  AdminShiftFocusArea,
  AdminShiftRecord,
  AdminShiftStatus,
  AtafActionRecord,
  AtomicPsdReport,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  AtomicPsdStatus,
  ChatMessage,
  ChatSession,
  ConnectedAtafApp,
  FamilyGroup,
  FamilyMember,
  GameMatch,
  GameType,
  LeaderboardEntry,
  SavedRoast,
  SuspendedUserRecord,
  UserProfile,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Clear any legacy localStorage Firebase Auth tokens so deleted/closed tabs never auto-restore old sessions
if (typeof window !== 'undefined') {
  try {
    const keysToClear: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('firebase:authUser:')) {
        keysToClear.push(k);
      }
    }
    for (const k of keysToClear) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage access errors
  }
}

function createTabScopedAuth() {
  try {
    return initializeAuth(app, {
      persistence: browserSessionPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    const existing = getAuth(app);
    void setPersistence(existing, browserSessionPersistence);
    return existing;
  }
}

export const auth = createTabScopedAuth();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // permission-denied means Firestore is online and reachable
    return true;
  }
}

function markFreshSessionActivity(): void {
  try {
    window.sessionStorage.setItem('venex_last_activity_ms_v1', String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  await setPersistence(auth, browserSessionPersistence);
  const result = await signInWithPopup(auth, googleProvider);
  markFreshSessionActivity();
  return result.user;
}

export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  await setPersistence(auth, browserSessionPersistence);
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: displayName.slice(0, 80) });
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Non-fatal if verification email dispatch fails
  }
  markFreshSessionActivity();
  return cred.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  await setPersistence(auth, browserSessionPersistence);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  markFreshSessionActivity();
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  try {
    window.sessionStorage.removeItem('venex_last_activity_ms_v1');
  } catch {
    // ignore storage errors
  }
  await signOut(auth);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function sanitizeUserProfilePayload(profile: UserProfile): UserProfile {
  return {
    uid: sanitizeId(profile.uid),
    displayName: (profile.displayName || 'Player').trim().slice(0, 80),
    email: (profile.email || 'user@amberfire.local').trim().slice(0, 160),
    birthDate: /^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate) ? profile.birthDate : '2000-01-01',
    accountMode: profile.accountMode,
    themeId: profile.themeId.replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'amberfire',
    familyId: profile.familyId ? sanitizeId(profile.familyId) : '',
    graduatedToAdult: Boolean(profile.graduatedToAdult),
    linkedAccountName: (profile.linkedAccountName || '').trim().slice(0, 80),
    linkedAccountEmail: (profile.linkedAccountEmail || '').trim().slice(0, 160),
    linkedAccountBirthDate:
      profile.linkedAccountBirthDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.linkedAccountBirthDate)
        ? profile.linkedAccountBirthDate
        : '',
    linkedAccountMode: profile.linkedAccountMode || 'child',
    linkedAccountThemeId:
      (profile.linkedAccountThemeId || 'ai-bunny').replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'ai-bunny',
    activeSlot: profile.activeSlot === 2 ? 2 : 1,
    gamesWon: Math.max(0, Math.min(1000000, Math.floor(profile.gamesWon || 0))),
    gamesPlayed: Math.max(0, Math.min(1000000, Math.floor(profile.gamesPlayed || 0))),
    roastsGenerated: Math.max(0, Math.min(1000000, Math.floor(profile.roastsGenerated || 0))),
  };
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(profile: UserProfile): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const clean = sanitizeUserProfilePayload(profile);
  const path = `users/${clean.uid}`;
  try {
    await setDoc(doc(db, 'users', clean.uid), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveUserProfileUpdates(
  uid: string,
  updates: Partial<UserProfile>
): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `users/${uid}`;
  const cleanUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) cleanUpdates.displayName = updates.displayName.trim().slice(0, 80);
  if (updates.email !== undefined) cleanUpdates.email = updates.email.trim().slice(0, 160);
  if (updates.birthDate !== undefined) cleanUpdates.birthDate = updates.birthDate;
  if (updates.accountMode !== undefined) cleanUpdates.accountMode = updates.accountMode;
  if (updates.themeId !== undefined) cleanUpdates.themeId = updates.themeId;
  if (updates.familyId !== undefined) cleanUpdates.familyId = updates.familyId;
  if (updates.graduatedToAdult !== undefined) cleanUpdates.graduatedToAdult = updates.graduatedToAdult;
  if (updates.linkedAccountName !== undefined)
    cleanUpdates.linkedAccountName = updates.linkedAccountName.trim().slice(0, 80);
  if (updates.linkedAccountEmail !== undefined)
    cleanUpdates.linkedAccountEmail = updates.linkedAccountEmail.trim().slice(0, 160);
  if (updates.linkedAccountBirthDate !== undefined)
    cleanUpdates.linkedAccountBirthDate = updates.linkedAccountBirthDate;
  if (updates.linkedAccountMode !== undefined) cleanUpdates.linkedAccountMode = updates.linkedAccountMode;
  if (updates.linkedAccountThemeId !== undefined)
    cleanUpdates.linkedAccountThemeId = updates.linkedAccountThemeId;
  if (updates.activeSlot !== undefined) cleanUpdates.activeSlot = updates.activeSlot;
  if (updates.gamesWon !== undefined) cleanUpdates.gamesWon = updates.gamesWon;
  if (updates.gamesPlayed !== undefined) cleanUpdates.gamesPlayed = updates.gamesPlayed;
  if (updates.roastsGenerated !== undefined) cleanUpdates.roastsGenerated = updates.roastsGenerated;

  try {
    await updateDoc(doc(db, 'users', uid), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementUserStat(
  uid: string,
  field: 'gamesWon' | 'gamesPlayed' | 'roastsGenerated'
): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      [field]: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveRoastToFirestore(
  uid: string,
  roast: Omit<SavedRoast, 'id' | 'ownerUid' | 'createdAt'>
): Promise<SavedRoast> {
  const roastId = `roast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const payload: SavedRoast = {
    id: roastId,
    ownerUid: uid,
    target: roast.target.trim().slice(0, 80) || 'Friend',
    spice: roast.spice,
    text: roast.text.trim().slice(0, 1200),
  };
  if (!auth.currentUser?.emailVerified) return payload;
  const path = `users/${uid}/roasts/${roastId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'roasts', roastId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadSavedRoasts(uid: string): Promise<SavedRoast[]> {
  if (!auth.currentUser?.emailVerified) return [];
  const path = `users/${uid}/roasts`;
  try {
    const q = query(collection(db, 'users', uid, 'roasts'), where('ownerUid', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SavedRoast);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSavedRoast(uid: string, roastId: string): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const path = `users/${uid}/roasts/${roastId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'roasts', roastId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordGameMatch(
  uid: string,
  match: Omit<GameMatch, 'id' | 'ownerUid' | 'createdAt'>
): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const gameId = `game_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/games/${gameId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'games', gameId), {
      id: gameId,
      ownerUid: uid,
      gameType: match.gameType,
      level: match.level,
      result: match.result,
      movesCount: Math.max(0, Math.min(500, Math.floor(match.movesCount))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadGameMatches(uid: string): Promise<GameMatch[]> {
  if (!auth.currentUser?.emailVerified) return [];
  const path = `users/${uid}/games`;
  try {
    const q = query(collection(db, 'users', uid, 'games'), where('ownerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GameMatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadParentFamilies(parentUid: string): Promise<FamilyGroup[]> {
  if (!auth.currentUser?.emailVerified) return [];
  const path = 'families';
  try {
    const q = query(collection(db, 'families'), where('parentUid', '==', parentUid), limit(5));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FamilyGroup);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFamilyGroup(
  parentUid: string,
  parentName: string,
  familyName: string
): Promise<FamilyGroup> {
  const familyId = `fam_${sanitizeId(parentUid).slice(0, 12)}_${Date.now().toString(36)}`;
  const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
  const group: FamilyGroup = {
    familyId,
    name: familyName.trim().slice(0, 80) || 'ATAF Family',
    parentUid,
    parentName: parentName.trim().slice(0, 80) || 'Parent',
    inviteCode,
  };
  const path = `families/${familyId}`;
  try {
    await setDoc(doc(db, 'families', familyId), {
      ...group,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return group;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeFamilyMembers(
  familyId: string,
  onChange: (members: FamilyMember[]) => void,
  onError: (err: unknown) => void
): () => void {
  const path = `families/${familyId}/members`;
  const q = query(collection(db, 'families', familyId, 'members'), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      onChange(snapshot.docs.map((d) => d.data() as FamilyMember));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function addMemberToFamily(
  familyId: string,
  parentUid: string,
  input: {
    displayName: string;
    birthDate: string;
    themeId: string;
    memberType?: 'child' | 'adult';
    childUid?: string;
    dailyLimitMinutes?: number;
  }
): Promise<FamilyMember> {
  const isAdultMember = input.memberType === 'adult';
  const memberId = `${isAdultMember ? 'adult' : 'kid'}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const member: FamilyMember = {
    memberId,
    familyId,
    parentUid,
    childUid: input.childUid ? sanitizeId(input.childUid) : '',
    displayName: input.displayName.trim().slice(0, 80),
    birthDate: input.birthDate,
    mode: isAdultMember ? 'adult' : 'child',
    themeId: input.themeId,
    forceChildMode: !isAdultMember,
    roastsAllowed: 'kid-safe',
    dailyLimitMinutes: input.dailyLimitMinutes ?? (isAdultMember ? 480 : 90),
    minutesUsedToday: 0,
    allowTicTacToe: true,
    allowChess: true,
    allowConnectFour: true,
    workModeBlocked: !isAdultMember,
    graduatedAt18: isAdultMember,
  };
  const path = `families/${familyId}/members/${memberId}`;
  try {
    await setDoc(doc(db, 'families', familyId, 'members', memberId), {
      ...member,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return member;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export const addChildToFamily = addMemberToFamily;

export async function updateFamilyMemberControls(
  familyId: string,
  memberId: string,
  updates: Partial<FamilyMember>
): Promise<void> {
  const path = `families/${familyId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'families', familyId, 'members', memberId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFamilyMember(familyId: string, memberId: string): Promise<void> {
  const path = `families/${familyId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'families', familyId, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveChatTurnToFirestore(
  uid: string,
  chatId: string,
  title: string,
  mode: AccountMode,
  isNewChat: boolean,
  newMessages: ChatMessage[]
): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const safeChatId = sanitizeId(chatId);
  const safeTitle = title.trim().slice(0, 120) || 'Saved Chat';
  const chatPath = `users/${uid}/chats/${safeChatId}`;

  try {
    if (isNewChat) {
      await setDoc(doc(db, 'users', uid, 'chats', safeChatId), {
        id: safeChatId,
        ownerUid: uid,
        title: safeTitle,
        mode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'chats', safeChatId), {
        title: safeTitle,
        mode,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNewChat ? OperationType.CREATE : OperationType.UPDATE, chatPath);
  }

  for (const msg of newMessages) {
    const safeMsgId = sanitizeId(msg.id);
    const msgPath = `users/${uid}/chats/${safeChatId}/messages/${safeMsgId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'chats', safeChatId, 'messages', safeMsgId), {
        id: safeMsgId,
        chatId: safeChatId,
        ownerUid: uid,
        role: msg.role,
        text: (msg.text || ' ').slice(0, 16000),
        timestamp: (msg.timestamp || '00:00').slice(0, 40),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, msgPath);
    }
  }
}

export async function loadSavedChats(uid: string): Promise<ChatSession[]> {
  if (!auth.currentUser?.emailVerified) return [];
  const chatsPath = `users/${uid}/chats`;
  try {
    const q = query(collection(db, 'users', uid, 'chats'), where('ownerUid', '==', uid), limit(15));
    const snap = await getDocs(q);
    const sessions: ChatSession[] = [];

    for (const chatDoc of snap.docs) {
      const data = chatDoc.data() as {
        id?: string;
        title?: string;
        mode?: AccountMode;
        updatedAt?: { toMillis?: () => number };
      };
      const chatId = data.id || chatDoc.id;
      const msgsPath = `users/${uid}/chats/${chatId}/messages`;
      let messages: ChatMessage[] = [];
      try {
        const msgQ = query(
          collection(db, 'users', uid, 'chats', chatId, 'messages'),
          where('ownerUid', '==', uid),
          limit(60)
        );
        const msgSnap = await getDocs(msgQ);
        messages = msgSnap.docs
          .map((m) => {
            const md = m.data() as {
              id?: string;
              role?: 'user' | 'model';
              text?: string;
              timestamp?: string;
              createdAt?: { toMillis?: () => number };
            };
            return {
              id: md.id || m.id,
              role: (md.role === 'model' ? 'model' : 'user') as 'user' | 'model',
              text: md.text || '',
              timestamp: md.timestamp || '',
              sortMs: md.createdAt?.toMillis?.() ?? 0,
            };
          })
          .sort((a, b) => a.sortMs - b.sortMs || a.id.localeCompare(b.id))
          .map(({ id, role, text, timestamp }) => ({ id, role, text, timestamp }));
      } catch (msgErr) {
        handleFirestoreError(msgErr, OperationType.LIST, msgsPath);
      }

      sessions.push({
        id: chatId,
        title: data.title || 'Saved Chat',
        mode: data.mode || 'adult',
        updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        messages,
      });
    }

    return sessions.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, chatsPath);
  }
}

export async function deleteSavedChatFromFirestore(uid: string, chatId: string): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const safeChatId = sanitizeId(chatId);
  const path = `users/${uid}/chats/${safeChatId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'chats', safeChatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeHttpUrl(raw: string, maxLen: number): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString().slice(0, maxLen);
  } catch {
    return '';
  }
}

export async function loadConnectedApps(uid: string): Promise<ConnectedAtafApp[]> {
  if (!auth.currentUser?.emailVerified) return [];
  const path = `users/${uid}/connectedApps`;
  try {
    const q = query(collection(db, 'users', uid, 'connectedApps'), where('ownerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as ConnectedAtafApp;
      return {
        ...data,
        id: data.id || d.id,
        contacts: Array.isArray(data.contacts) ? data.contacts.slice(0, 25) : [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveConnectedAppToFirestore(
  uid: string,
  app: ConnectedAtafApp,
  isExisting = false
): Promise<ConnectedAtafApp> {
  if (!auth.currentUser?.emailVerified) return app;
  const safeId = sanitizeId(app.id);
  const safeUrl = sanitizeHttpUrl(app.url, 300);
  if (!safeUrl) {
    throw new Error('Website URL must start with http:// or https://');
  }
  const safeBridgeUrl = app.bridgeUrl.trim() ? sanitizeHttpUrl(app.bridgeUrl, 300) : '';
  const cleanContacts = (app.contacts || [])
    .map((c) => c.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 25);

  const payload = {
    id: safeId,
    ownerUid: uid,
    name: (app.name || 'ATAF App').trim().slice(0, 80),
    url: safeUrl,
    category: app.category,
    description: (app.description || '').trim().slice(0, 240),
    userHandle: (app.userHandle || '').trim().slice(0, 80),
    contacts: cleanContacts,
    statsText: (app.statsText || '').trim().slice(0, 400),
    bridgeUrl: safeBridgeUrl,
    connected: Boolean(app.connected),
  };

  const path = `users/${uid}/connectedApps/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'connectedApps', safeId);
    if (isExisting) {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          name: payload.name,
          url: payload.url,
          category: payload.category,
          description: payload.description,
          userHandle: payload.userHandle,
          contacts: payload.contacts,
          statsText: payload.statsText,
          bridgeUrl: payload.bridgeUrl,
          connected: payload.connected,
          updatedAt: serverTimestamp(),
        });
        return { ...payload, isBuiltIn: app.isBuiltIn };
      }
    }
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...payload, isBuiltIn: app.isBuiltIn };
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteConnectedAppFromFirestore(uid: string, appId: string): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const safeId = sanitizeId(appId);
  const path = `users/${uid}/connectedApps/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'connectedApps', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadAppActions(uid: string): Promise<AtafActionRecord[]> {
  if (!auth.currentUser?.emailVerified) return [];
  const path = `users/${uid}/appActions`;
  const cleanLeenaWord = (val: string) => String(val || '').replace(/\b@?leena\b/gi, 'ATAF');
  try {
    const q = query(collection(db, 'users', uid, 'appActions'), where('ownerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as AtafActionRecord & { createdAt?: { toMillis?: () => number } };
        return {
          id: data.id || d.id,
          appId: data.appId,
          appName: data.appName,
          actionType: data.actionType,
          sender: data.sender ? cleanLeenaWord(data.sender) : data.sender,
          recipient: cleanLeenaWord(data.recipient || ''),
          payload: cleanLeenaWord(data.payload || ''),
          status: data.status,
          launchUrl: (data.launchUrl || '').replace(
            /([?&](?:to|recipient|username)=)(?:%40|@)?leena\b/gi,
            '$1ATAF'
          ),
          summary: cleanLeenaWord(data.summary || ''),
          createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAppActionToFirestore(uid: string, action: AtafActionRecord): Promise<void> {
  if (!auth.currentUser?.emailVerified) return;
  const safeId = sanitizeId(action.id);
  const safeAppId = sanitizeId(action.appId);
  const path = `users/${uid}/appActions/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'appActions', safeId), {
      id: safeId,
      appId: safeAppId,
      ownerUid: uid,
      appName: (action.appName || 'ATAF App').trim().slice(0, 80),
      actionType: action.actionType,
      recipient: (action.recipient || '').trim().slice(0, 80),
      payload: (action.payload || '').trim().slice(0, 1000),
      status: action.status,
      launchUrl: action.launchUrl ? sanitizeHttpUrl(action.launchUrl, 500) : '',
      summary: (action.summary || '').trim().slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Atomic PSD Safety & Security Reports ---

export const ATOMIC_PSD_ADMIN_EMAILS = [
  'atomicdev2103@gmail.com',
  'darsh.jhun@gmail.com',
  'ayaansh.atomic810@gmail.com',
] as const;

export const ATOMIC_PSD_ADMIN_EMAIL = ATOMIC_PSD_ADMIN_EMAILS[0];

export function isAtomicPsdAdmin(user: User | null): boolean {
  const email = user?.email?.trim().toLowerCase() || '';
  return Boolean(
    user?.emailVerified &&
      email.endsWith('@gmail.com') &&
      user.providerData.some((provider) => provider.providerId === 'google.com') &&
      (ATOMIC_PSD_ADMIN_EMAILS as readonly string[]).includes(email)
  );
}

export function hasVerifiedGoogleAccount(user: User | null): boolean {
  return Boolean(
    user?.emailVerified &&
      user.email?.trim().toLowerCase().endsWith('@gmail.com') &&
      user.providerData.some((provider) => provider.providerId === 'google.com')
  );
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function createAtomicPsdReport(
  uid: string,
  reporterName: string,
  input: {
    sourceArea: AtomicPsdSourceArea;
    signalType: AtomicPsdSignalType;
    severity: AtomicPsdSeverity;
    summary: string;
    evidence?: string;
    ageGroup?: string;
    userQuery?: string;
    aiResponse?: string;
  }
): Promise<AtomicPsdReport> {
  const reportId = `psd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const safeUid = sanitizeId(uid || 'guest');
  const safeName = (reporterName || 'User').trim().slice(0, 80) || 'User';
  const rawSummary = (input.summary || '').trim();
  const safeSummary = (rawSummary.length >= 3 ? rawSummary : 'Atomic PSD safety signal logged').slice(
    0,
    300
  );
  const safeEvidence = (input.evidence || '').trim().slice(0, 600);
  const safeAgeGroup = (input.ageGroup || 'Unknown').trim().slice(0, 60) || 'Unknown';
  const safeUserQuery = (input.userQuery || '').trim().slice(0, 1000);
  const safeAiResponse = (input.aiResponse || '').trim().slice(0, 1500);
  const nowMs = Date.now();

  const localRecord: AtomicPsdReport = {
    id: reportId,
    reporterUid: safeUid,
    reporterName: safeName,
    sourceArea: input.sourceArea,
    signalType: input.signalType,
    severity: input.severity,
    summary: safeSummary,
    evidence: safeEvidence,
    ageGroup: safeAgeGroup,
    userQuery: safeUserQuery,
    aiResponse: safeAiResponse,
    status: 'pending_review',
    adminNote: '',
    reviewedBy: '',
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };

  const currentUser = auth.currentUser;
  if (!currentUser || !hasVerifiedGoogleAccount(currentUser)) {
    return localRecord;
  }

  const path = `securityReports/${reportId}`;
  try {
    await setDoc(doc(db, 'securityReports', reportId), {
      id: reportId,
      reporterUid: currentUser.uid,
      reporterName: safeName,
      sourceArea: input.sourceArea,
      signalType: input.signalType,
      severity: input.severity,
      summary: safeSummary,
      evidence: safeEvidence,
      ageGroup: safeAgeGroup,
      userQuery: safeUserQuery,
      aiResponse: safeAiResponse,
      status: 'pending_review',
      adminNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...localRecord,
      reporterUid: currentUser.uid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapSecurityReportDoc(
  docId: string,
  data: Record<string, unknown>
): AtomicPsdReport {
  const createdAt = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
  return {
    id: (typeof data.id === 'string' && data.id) || docId,
    reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : '',
    reporterName: typeof data.reporterName === 'string' ? data.reporterName : 'User',
    sourceArea: (data.sourceArea as AtomicPsdSourceArea) || 'manual',
    signalType: (data.signalType as AtomicPsdSignalType) || 'user_flag',
    severity: (data.severity as AtomicPsdSeverity) || 'low',
    summary: typeof data.summary === 'string' ? data.summary : '',
    evidence: typeof data.evidence === 'string' ? data.evidence : '',
    ageGroup: typeof data.ageGroup === 'string' && data.ageGroup ? data.ageGroup : 'Unknown',
    userQuery: typeof data.userQuery === 'string' ? data.userQuery : '',
    aiResponse: typeof data.aiResponse === 'string' ? data.aiResponse : '',
    status: (data.status as AtomicPsdStatus) || 'pending_review',
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : '',
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
    createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
    updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
  };
}

export async function loadUserAtomicPsdReports(uid: string): Promise<AtomicPsdReport[]> {
  if (!hasVerifiedGoogleAccount(auth.currentUser)) return [];
  const path = 'securityReports';
  try {
    const q = query(
      collection(db, path),
      where('reporterUid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSecurityReportDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllAtomicPsdReportsAdmin(): Promise<AtomicPsdReport[]> {
  if (!isAtomicPsdAdmin(auth.currentUser)) return [];
  const path = 'securityReports';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSecurityReportDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewAtomicPsdReportAdmin(
  reportId: string,
  status: AtomicPsdStatus,
  adminNote: string
): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    throw new Error('Admin verification required to review Atomic PSD reports.');
  }
  const safeId = sanitizeId(reportId);
  const path = `securityReports/${safeId}`;
  try {
    await updateDoc(doc(db, 'securityReports', safeId), {
      status,
      adminNote: (adminNote || '').trim().slice(0, 400),
      reviewedBy: (auth.currentUser?.email || ATOMIC_PSD_ADMIN_EMAIL).slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSecurityReportsAdmin(
  onChange: (reports: AtomicPsdReport[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    return () => {};
  }
  const path = 'securityReports';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapSecurityReportDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

// --- Admin Team Real-Time Chat ---

export function subscribeAdminChat(
  onChange: (messages: AdminChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    return () => {};
  }
  const path = 'adminChat';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdAt = data.createdAt as { toMillis?: () => number } | undefined;
          return {
            id: (typeof data.id === 'string' && data.id) || d.id,
            senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
            senderEmail: typeof data.senderEmail === 'string' ? data.senderEmail : '',
            senderName: typeof data.senderName === 'string' ? data.senderName : 'Admin',
            tag: (data.tag as AdminChatTag) || 'chat',
            text: typeof data.text === 'string' ? data.text : '',
            createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));
      onChange(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function sendAdminChatMessage(
  text: string,
  tag: AdminChatTag = 'chat',
  senderName?: string
): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser) || !auth.currentUser) {
    throw new Error('Verified admin account required for Admin Chat.');
  }
  const cleanText = text.trim().slice(0, 2000);
  if (!cleanText) return;
  const id = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `adminChat/${id}`;
  try {
    await setDoc(doc(db, 'adminChat', id), {
      id,
      senderUid: auth.currentUser.uid,
      senderEmail: (auth.currentUser.email || '').slice(0, 160),
      senderName: (
        senderName ||
        auth.currentUser.displayName ||
        auth.currentUser.email?.split('@')[0] ||
        'Admin'
      )
        .trim()
        .slice(0, 80),
      tag,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdminChatMessage(messageId: string): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    throw new Error('Verified admin account required.');
  }
  const safeId = sanitizeId(messageId);
  const path = `adminChat/${safeId}`;
  try {
    await deleteDoc(doc(db, 'adminChat', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Admin-Controlled User Suspensions ---

export function subscribeMySuspension(
  uid: string,
  onChange: (record: SuspendedUserRecord | null) => void
): () => void {
  if (!uid || !auth.currentUser) {
    onChange(null);
    return () => {};
  }
  const safeUid = sanitizeId(uid);
  let expiryTimer: number | undefined;
  const clearExpiryTimer = () => {
    if (expiryTimer !== undefined) {
      window.clearTimeout(expiryTimer);
      expiryTimer = undefined;
    }
  };
  const unsubscribe = onSnapshot(
    doc(db, 'suspendedUsers', safeUid),
    (snap) => {
      clearExpiryTimer();
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      if (data.status !== 'suspended') {
        onChange(null);
        return;
      }
      const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
      const expiresAt = data.expiresAt as { toMillis?: () => number } | null | undefined;
      const expiresAtMs = expiresAt?.toMillis?.() ?? null;
      if (expiresAtMs !== null && expiresAtMs <= Date.now()) {
        onChange(null);
        return;
      }
      if (expiresAtMs !== null) {
        const scheduleExpiryCheck = () => {
          expiryTimer = window.setTimeout(
            () => {
              if (expiresAtMs > Date.now()) {
                scheduleExpiryCheck();
              } else {
                onChange(null);
              }
            },
            Math.min(expiresAtMs - Date.now(), 2_147_000_000)
          );
        };
        scheduleExpiryCheck();
      }
      onChange({
        userKey: (typeof data.userKey === 'string' && data.userKey) || safeUid,
        displayName: typeof data.displayName === 'string' ? data.displayName : safeUid,
        reason: typeof data.reason === 'string' ? data.reason : 'Suspended by Amberfire Admin.',
        status: 'suspended',
        updatedByEmail: typeof data.updatedByEmail === 'string' ? data.updatedByEmail : '',
        updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
        expiresAtMs,
      });
    },
    () => {
      clearExpiryTimer();
      onChange(null);
    }
  );
  return () => {
    clearExpiryTimer();
    unsubscribe();
  };
}

export function subscribeSuspendedUsersAdmin(
  onChange: (records: SuspendedUserRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    return () => {};
  }
  const path = 'suspendedUsers';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: SuspendedUserRecord[] = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
          const expiresAt = data.expiresAt as { toMillis?: () => number } | null | undefined;
          const status: 'suspended' | 'active' = data.status === 'active' ? 'active' : 'suspended';
          return {
            userKey: (typeof data.userKey === 'string' && data.userKey) || d.id,
            displayName: typeof data.displayName === 'string' ? data.displayName : d.id,
            reason: typeof data.reason === 'string' ? data.reason : '',
            status,
            updatedByEmail: typeof data.updatedByEmail === 'string' ? data.updatedByEmail : '',
            updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
            expiresAtMs: expiresAt?.toMillis?.() ?? null,
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onChange(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function setUserShutdownAdmin(input: {
  userKey: string;
  displayName?: string;
  reason: string;
  status: 'suspended' | 'active';
  durationSeconds?: number;
}): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser) || !auth.currentUser) {
    throw new Error('Verified admin account required.');
  }
  const safeKey = sanitizeId(input.userKey);
  const path = `suspendedUsers/${safeKey}`;
  const durationSeconds = input.status === 'suspended' ? input.durationSeconds ?? 3600 : 0;
  if (
    !Number.isInteger(durationSeconds) ||
    durationSeconds < 0 ||
    durationSeconds > 31_536_000
  ) {
    throw new Error('Suspension duration must be between 0 and 365 days.');
  }
  const expiresAt =
    input.status === 'suspended' && durationSeconds > 0
      ? new Date(Date.now() + durationSeconds * 1000)
      : null;
  try {
    await setDoc(doc(db, 'suspendedUsers', safeKey), {
      userKey: safeKey,
      displayName: (input.displayName || safeKey).trim().slice(0, 80) || safeKey,
      reason: (input.reason || 'Action by Amberfire Admin').trim().slice(0, 300),
      status: input.status,
      updatedByEmail: (auth.currentUser.email || ATOMIC_PSD_ADMIN_EMAIL).slice(0, 160),
      updatedAt: serverTimestamp(),
      expiresAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Live Public Games Arena Leaderboard ---

export function subscribeLeaderboard(
  onChange: (entries: LeaderboardEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser) {
    return () => {};
  }
  const path = 'leaderboard';
  const q = query(collection(db, path), where('played', '>=', 0), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
          return {
            userId: (typeof data.userId === 'string' && data.userId) || d.id,
            displayName: typeof data.displayName === 'string' ? data.displayName : 'Player',
            points: typeof data.points === 'number' ? data.points : 0,
            wins: typeof data.wins === 'number' ? data.wins : 0,
            losses: typeof data.losses === 'number' ? data.losses : 0,
            draws: typeof data.draws === 'number' ? data.draws : 0,
            played: typeof data.played === 'number' ? data.played : 0,
            currentStreak: typeof data.currentStreak === 'number' ? data.currentStreak : 0,
            bestStreak: typeof data.bestStreak === 'number' ? data.bestStreak : 0,
            favoriteGame: (data.favoriteGame as GameType) || 'blackjack',
            updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => b.points - a.points || b.wins - a.wins);
      onChange(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function upsertLeaderboardMatch(
  uid: string,
  displayName: string,
  match: Omit<GameMatch, 'id' | 'ownerUid' | 'createdAt'>
): Promise<void> {
  if (!auth.currentUser?.emailVerified || auth.currentUser.uid !== uid) return;
  const ref = doc(db, 'leaderboard', uid);
  const path = `leaderboard/${uid}`;
  const levelPts = match.level === 'hard' ? 45 : match.level === 'medium' ? 30 : 20;
  const deltaPoints = match.result === 'win' ? levelPts : match.result === 'draw' ? 10 : 3;

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      const initialStreak = match.result === 'win' ? 1 : 0;
      await setDoc(ref, {
        userId: uid,
        displayName: (displayName || 'Player').trim().slice(0, 80) || 'Player',
        points: deltaPoints,
        wins: match.result === 'win' ? 1 : 0,
        losses: match.result === 'loss' ? 1 : 0,
        draws: match.result === 'draw' ? 1 : 0,
        played: 1,
        currentStreak: initialStreak,
        bestStreak: initialStreak,
        favoriteGame: match.gameType,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const cur = existing.data() as Partial<LeaderboardEntry>;
    const nextStreak = match.result === 'win' ? (cur.currentStreak || 0) + 1 : 0;
    const nextBestStreak = Math.max(cur.bestStreak || 0, nextStreak);
    const streakBonus = match.result === 'win' && nextStreak >= 3 ? Math.min(25, nextStreak * 3) : 0;

    await updateDoc(ref, {
      displayName: (displayName || cur.displayName || 'Player').trim().slice(0, 80) || 'Player',
      points: Math.min(10000000, (cur.points || 0) + deltaPoints + streakBonus),
      wins: (cur.wins || 0) + (match.result === 'win' ? 1 : 0),
      losses: (cur.losses || 0) + (match.result === 'loss' ? 1 : 0),
      draws: (cur.draws || 0) + (match.result === 'draw' ? 1 : 0),
      played: (cur.played || 0) + 1,
      currentStreak: nextStreak,
      bestStreak: nextBestStreak,
      favoriteGame: match.gameType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLeaderboardEntryAdmin(userId: string): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    throw new Error('Verified admin account required.');
  }
  const safeId = sanitizeId(userId);
  const path = `leaderboard/${safeId}`;
  try {
    await deleteDoc(doc(db, 'leaderboard', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Shared Admin Monitor Work Times & Shifts ---

export function subscribeAdminShifts(
  onChange: (shifts: AdminShiftRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    return () => {};
  }
  const path = 'adminShifts';
  const q = query(collection(db, path), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list: AdminShiftRecord[] = snap.docs
        .map((d): AdminShiftRecord => {
          const data = d.data() as Record<string, unknown>;
          const createdAt = data.createdAt as { toMillis?: () => number } | undefined;
          const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
          const focusRaw = data.focusArea;
          const focusArea: AdminShiftFocusArea =
            focusRaw === 'atomic_psd' ||
            focusRaw === 'ai_telemetry' ||
            focusRaw === 'leaderboard' ||
            focusRaw === 'full_watch'
              ? focusRaw
              : 'general';
          const statusRaw = data.status;
          const status: AdminShiftStatus =
            statusRaw === 'active' || statusRaw === 'completed'
              ? statusRaw
              : 'scheduled';
          return {
            id: (typeof data.id === 'string' && data.id) || d.id,
            adminUid: typeof data.adminUid === 'string' ? data.adminUid : '',
            adminEmail: typeof data.adminEmail === 'string' ? data.adminEmail : '',
            adminName: typeof data.adminName === 'string' ? data.adminName : 'Admin',
            assignedEmail:
              typeof data.assignedEmail === 'string'
                ? data.assignedEmail
                : typeof data.adminEmail === 'string'
                ? data.adminEmail
                : '',
            focusArea,
            shiftDate: typeof data.shiftDate === 'string' ? data.shiftDate : '',
            startTime: typeof data.startTime === 'string' ? data.startTime : '09:00',
            endTime: typeof data.endTime === 'string' ? data.endTime : '11:00',
            durationMinutes:
              typeof data.durationMinutes === 'number' ? data.durationMinutes : 60,
            status,
            notes: typeof data.notes === 'string' ? data.notes : '',
            createdAtMs: createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => {
          const rank = (s: AdminShiftStatus) => (s === 'active' ? 0 : s === 'scheduled' ? 1 : 2);
          return rank(a.status) - rank(b.status) || b.updatedAtMs - a.updatedAtMs;
        });
      onChange(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function createAdminShift(input: {
  assignedEmail: string;
  adminName: string;
  focusArea: AdminShiftFocusArea;
  shiftDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status?: AdminShiftStatus;
  notes?: string;
}): Promise<string> {
  if (!isAtomicPsdAdmin(auth.currentUser) || !auth.currentUser) {
    throw new Error('Verified admin account required.');
  }
  const shiftId = `shift_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `adminShifts/${shiftId}`;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(input.shiftDate.trim())
    ? input.shiftDate.trim()
    : new Date().toISOString().slice(0, 10);
  const clampedMins = Math.max(1, Math.min(720, Math.round(input.durationMinutes || 60)));
  try {
    await setDoc(doc(db, 'adminShifts', shiftId), {
      id: shiftId,
      adminUid: auth.currentUser.uid,
      adminEmail: (auth.currentUser.email || ATOMIC_PSD_ADMIN_EMAIL).slice(0, 160),
      adminName: (input.adminName || 'Admin').trim().slice(0, 80) || 'Admin',
      assignedEmail:
        (input.assignedEmail || auth.currentUser.email || ATOMIC_PSD_ADMIN_EMAIL)
          .trim()
          .slice(0, 160) || ATOMIC_PSD_ADMIN_EMAIL,
      focusArea: input.focusArea,
      shiftDate: validDate,
      startTime: (input.startTime || '09:00').trim().slice(0, 16) || '09:00',
      endTime: (input.endTime || '10:00').trim().slice(0, 16) || '10:00',
      durationMinutes: clampedMins,
      status: input.status || 'scheduled',
      notes: (input.notes || '').trim().slice(0, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return shiftId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return shiftId;
  }
}

export async function updateAdminShiftStatus(
  shiftId: string,
  status: AdminShiftStatus,
  notes?: string
): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser) || !auth.currentUser) {
    throw new Error('Verified admin account required.');
  }
  const safeId = sanitizeId(shiftId);
  const path = `adminShifts/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof notes === 'string') {
      payload.notes = notes.trim().slice(0, 600);
    }
    await updateDoc(doc(db, 'adminShifts', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminShift(shiftId: string): Promise<void> {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    throw new Error('Verified admin account required.');
  }
  const safeId = sanitizeId(shiftId);
  const path = `adminShifts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'adminShifts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface AdminUserChatSnippet {
  chatId: string;
  title: string;
  mode: string;
  updatedAtMs: number;
  recentTurns: Array<{ role: 'user' | 'model'; text: string; timestamp: string }>;
}

export interface AdminUserHistorySnapshot {
  uid: string;
  displayName: string;
  email: string;
  ageGroup: string;
  accountMode: string;
  gamesPlayed: number;
  gamesWon: number;
  roastsGenerated: number;
  chats: AdminUserChatSnippet[];
}

function computeAgeGroupFromBirthDate(birthDate: string, accountMode: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((birthDate || '').trim());
  if (!m) return accountMode === 'child' ? 'Child (Under 13)' : accountMode === 'work' ? 'Adult (Work 18+)' : 'Adult (18+)';
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const now = new Date();
  let age = now.getFullYear() - y;
  const dm = now.getMonth() + 1 - mo;
  if (dm < 0 || (dm === 0 && now.getDate() < d)) age -= 1;
  if (age < 13) return `Child (Under 13 · Age ${Math.max(0, age)})`;
  if (age < 18) return `Teen (13-17 · Age ${age})`;
  if (accountMode === 'work') return `Adult (Work 18+ · Age ${age})`;
  return `Adult (18+ · Age ${age})`;
}

export async function loadAdminUsersAndRecentHistory(options?: {
  target?: string;
  all?: boolean;
  random?: boolean;
  maxUsers?: number;
}): Promise<AdminUserHistorySnapshot[]> {
  if (!isAtomicPsdAdmin(auth.currentUser)) {
    return [];
  }
  const usersSnap = await getDocs(query(collection(db, 'users'), limit(40)));
  const profiles: AdminUserHistorySnapshot[] = [];

  for (const docSnap of usersSnap.docs) {
    const data = docSnap.data() as Record<string, unknown>;
    const uid = typeof data.uid === 'string' && data.uid ? data.uid : docSnap.id;
    const displayName = typeof data.displayName === 'string' ? data.displayName : 'User';
    const email = typeof data.email === 'string' ? data.email : '';
    const accountMode = typeof data.accountMode === 'string' ? data.accountMode : 'adult';
    const birthDate = typeof data.birthDate === 'string' ? data.birthDate : '';
    profiles.push({
      uid,
      displayName,
      email,
      ageGroup: computeAgeGroupFromBirthDate(birthDate, accountMode),
      accountMode,
      gamesPlayed: typeof data.gamesPlayed === 'number' ? data.gamesPlayed : 0,
      gamesWon: typeof data.gamesWon === 'number' ? data.gamesWon : 0,
      roastsGenerated: typeof data.roastsGenerated === 'number' ? data.roastsGenerated : 0,
      chats: [],
    });
  }

  let selected = profiles;
  const targetClean = (options?.target || '').trim().toLowerCase().replace(/^uid:/, '');
  if (targetClean && !options?.all) {
    selected = profiles.filter((p) => {
      const emailHandle = p.email.split('@')[0]?.toLowerCase() || '';
      return (
        p.uid.toLowerCase() === targetClean ||
        p.uid.toLowerCase().includes(targetClean) ||
        p.displayName.toLowerCase().includes(targetClean) ||
        p.email.toLowerCase().includes(targetClean) ||
        (emailHandle && emailHandle.includes(targetClean))
      );
    });
  } else if (options?.random) {
    selected = [...profiles];
    for (let i = selected.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [selected[i], selected[j]] = [selected[j], selected[i]];
    }
  }

  const maxUsers = Math.max(1, Math.min(12, options?.maxUsers ?? (options?.all ? 8 : 4)));
  const finalSelection = selected.slice(0, maxUsers);

  await Promise.all(
    finalSelection.map(async (prof) => {
      try {
        const chatsSnap = await getDocs(
          query(collection(db, 'users', prof.uid, 'chats'), limit(4))
        );
        const loadedChats: AdminUserChatSnippet[] = [];
        for (const cDoc of chatsSnap.docs) {
          const cData = cDoc.data() as Record<string, unknown>;
          const updatedAt = cData.updatedAt as { toMillis?: () => number } | undefined;
          let recentTurns: Array<{ role: 'user' | 'model'; text: string; timestamp: string }> = [];
          try {
            const msgsSnap = await getDocs(
              query(collection(db, 'users', prof.uid, 'chats', cDoc.id, 'messages'), limit(8))
            );
            recentTurns = msgsSnap.docs
              .map((mDoc) => {
                const mData = mDoc.data() as Record<string, unknown>;
                const mCreated = mData.createdAt as { toMillis?: () => number } | undefined;
                return {
                  role: (mData.role === 'user' ? 'user' : 'model') as 'user' | 'model',
                  text: typeof mData.text === 'string' ? mData.text : '',
                  timestamp: typeof mData.timestamp === 'string' ? mData.timestamp : '',
                  createdMs: mCreated?.toMillis?.() ?? 0,
                };
              })
              .sort((a, b) => b.createdMs - a.createdMs)
              .slice(0, 4)
              .map(({ role, text, timestamp }) => ({ role, text, timestamp }));
          } catch {
            // ignore inaccessible chat subcollection
          }
          loadedChats.push({
            chatId: cDoc.id,
            title: typeof cData.title === 'string' ? cData.title : 'Chat',
            mode: typeof cData.mode === 'string' ? cData.mode : 'adult',
            updatedAtMs: updatedAt?.toMillis?.() ?? 0,
            recentTurns,
          });
        }
        prof.chats = loadedChats.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      } catch {
        // ignore user with no readable chats
      }
    })
  );

  return finalSelection;
}


