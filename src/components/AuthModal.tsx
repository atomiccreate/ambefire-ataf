import React, { useState } from 'react';
import { X, UserPlus, ArrowRightLeft, ShieldCheck, AlertCircle, Check } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  loginWithEmail,
  registerWithEmail,
  signInWithGooglePopup,
  signOutAccount,
} from '../firebase';
import {
  calculateAge,
  getDefaultBirthDateForAge,
  getDefaultThemeForMode,
  getThemeById,
} from '../themes';
import { AccountMode, ThemeDefinition, UserProfile } from '../types';
import { MascotAvatar } from './Branding';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  profile: UserProfile;
  theme: ThemeDefinition;
  onProfileChange: (next: UserProfile) => void;
  onAgeCheckPrompt: (isChild: boolean, birthDate: string) => void;
}

export function AuthModal({
  isOpen,
  onClose,
  firebaseUser,
  profile,
  theme,
  onProfileChange,
  onAgeCheckPrompt,
}: AuthModalProps) {
  const [authTab, setAuthTab] = useState<'google' | 'create' | 'signin'>('google');
  const [targetSlot, setTargetSlot] = useState<1 | 2>(1);
  const effectiveSlot: 1 | 2 = !firebaseUser ? 1 : targetSlot;
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [ageChoice, setAgeChoice] = useState<'child' | 'adult'>('adult');
  const [birthDateInput, setBirthDateInput] = useState(getDefaultBirthDateForAge(22));
  const [workPreferred, setWorkPreferred] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showEmailEnableGuide, setShowEmailEnableGuide] = useState(false);

  if (!isOpen) return null;

  const handleAgeToggle = (choice: 'child' | 'adult') => {
    setAgeChoice(choice);
    setBirthDateInput(getDefaultBirthDateForAge(choice === 'child' ? 11 : 22));
    if (choice === 'child') setWorkPreferred(false);
  };

  const applyAccountToSlot = (
    slot: 1 | 2,
    displayName: string,
    email: string,
    birthDate: string
  ) => {
    const age = calculateAge(birthDate);
    const isMinor = age < 18;
    const mode: AccountMode = isMinor ? 'child' : workPreferred ? 'work' : 'adult';
    const nextThemeId = getDefaultThemeForMode(mode);

    if (slot === 1) {
      const updated: UserProfile = {
        ...profile,
        displayName,
        email,
        birthDate,
        accountMode: mode,
        themeId: nextThemeId,
        graduatedToAdult: !isMinor,
        activeSlot: 1,
      };
      onProfileChange(updated);
    } else {
      const updated: UserProfile = {
        ...profile,
        linkedAccountName: displayName,
        linkedAccountEmail: email,
        linkedAccountBirthDate: birthDate,
        linkedAccountMode: mode,
        linkedAccountThemeId: nextThemeId,
        activeSlot: 2,
      };
      onProfileChange(updated);
    }

    onAgeCheckPrompt(isMinor, birthDate);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg('');
    setShowEmailEnableGuide(false);
    try {
      const user = await signInWithGooglePopup();
      const displayName = user.displayName || user.email?.split('@')[0] || 'VEXEL User';
      const email = user.email || 'google@vexel.ai';
      applyAccountToSlot(effectiveSlot, displayName, email, birthDateInput);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setErrorMsg(
          `Domain "${host}" is not authorized in Firebase Auth yet. Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains (project gen-lang-client-0051010443).`
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) {
      setErrorMsg('Please enter an email and password.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setShowEmailEnableGuide(false);

    try {
      let user: User;
      if (authTab === 'create') {
        const displayName = nameInput.trim() || emailInput.split('@')[0];
        user = await registerWithEmail(emailInput.trim(), passwordInput, displayName);
      } else {
        user = await loginWithEmail(emailInput.trim(), passwordInput);
      }
      const resolvedName =
        nameInput.trim() || user.displayName || user.email?.split('@')[0] || 'VEXEL User';
      applyAccountToSlot(effectiveSlot, resolvedName, user.email || emailInput.trim(), birthDateInput);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setShowEmailEnableGuide(true);
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in your Firebase project. See steps below or use Google Sign-In.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddLocalSecondAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim() || 'Player Two';
    const cleanEmail = emailInput.trim() || `${cleanName.toLowerCase().replace(/\s+/g, '.')}@family.local`;
    applyAccountToSlot(2, cleanName, cleanEmail, birthDateInput);
  };

  const slot1Theme = getThemeById(profile.themeId);
  const slot2Theme = getThemeById(profile.linkedAccountThemeId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Accounts and Sign In"
    >
      <div
        className={`w-full max-w-2xl rounded-xl border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto`}
      >
        <div className={`flex items-center justify-between px-6 py-4 border-b ${theme.border}`}>
          <div>
            <h2 className="text-lg font-bold font-display">Accounts & Age Check</h2>
            <p className={`text-xs ${theme.textSecondary}`}>
              Sign in with Google, create an account, or add up to 2 switchable accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className={`p-2 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-80 transition-opacity`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {!firebaseUser ? (
            <div className={`p-4 rounded-lg border border-blue-500/30 bg-blue-500/10 space-y-1.5`}>
              <p className="text-sm font-semibold">Guest Session Active</p>
              <p className={`text-xs ${theme.textSecondary}`}>
                Guests can chat freely with saved local history. Sign in or create a free VEXEL AI account below to unlock Games, Code Studio, Roasts, Work Mode, Family Safety, and cloud-synced chats.
              </p>
            </div>
          ) : (
            /* Two-Account Slot Switcher */
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${theme.textSecondary}`}>
                  Your 2 Account Slots
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void signOutAccount();
                    onClose();
                  }}
                  className="text-xs font-medium text-red-500 hover:underline whitespace-nowrap shrink-0"
                >
                  Sign Out
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Slot 1 */}
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                    profile.activeSlot === 1 ? 'border-blue-500 ring-1 ring-blue-500/40' : theme.border
                  } ${theme.bgSubtle}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MascotAvatar theme={slot1Theme} sizeClass="w-10 h-10" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {profile.displayName || 'Account 1'}
                      </p>
                      <p className={`text-xs truncate ${theme.textSecondary}`}>
                        Slot 1 · {profile.accountMode} · Age {calculateAge(profile.birthDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {profile.activeSlot !== 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onProfileChange({ ...profile, activeSlot: 1 });
                          onClose();
                        }}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md ${theme.accentBg} text-white whitespace-nowrap`}
                      >
                        Use
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTargetSlot(1)}
                      className={`px-2 py-1.5 text-xs rounded-md border ${theme.border} ${
                        targetSlot === 1 ? 'bg-blue-600 text-white border-blue-600' : theme.textSecondary
                      }`}
                    >
                      {targetSlot === 1 ? 'Editing' : 'Replace'}
                    </button>
                  </div>
                </div>

                {/* Slot 2 */}
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                    profile.activeSlot === 2 ? 'border-blue-500 ring-1 ring-blue-500/40' : theme.border
                  } ${theme.bgSubtle}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MascotAvatar theme={slot2Theme} sizeClass="w-10 h-10" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {profile.linkedAccountName || 'Empty Account 2'}
                      </p>
                      <p className={`text-xs truncate ${theme.textSecondary}`}>
                        {profile.linkedAccountName
                          ? `Slot 2 · ${profile.linkedAccountMode} · Age ${calculateAge(
                              profile.linkedAccountBirthDate || '2015-01-01'
                            )}`
                          : 'Add an adult, child, or work account'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {profile.linkedAccountName && profile.activeSlot !== 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          onProfileChange({ ...profile, activeSlot: 2 });
                          onClose();
                        }}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md ${theme.accentBg} text-white whitespace-nowrap`}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5 inline mr-1" />
                        Switch
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTargetSlot(2)}
                      className={`px-2 py-1.5 text-xs rounded-md border ${theme.border} ${
                        targetSlot === 2 ? 'bg-blue-600 text-white border-blue-600' : theme.textSecondary
                      }`}
                    >
                      {targetSlot === 2 ? 'Adding' : 'Set'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Age Check Section */}
          <div className={`p-4 rounded-lg border ${theme.border} ${theme.bgSubtle} space-y-3`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-500 shrink-0" />
              <span className="text-sm font-semibold">
                Age Check{firebaseUser ? ` for Account Slot ${effectiveSlot}` : ''}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="sm:col-span-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleAgeToggle('child')}
                  className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    ageChoice === 'child'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : `${theme.bgSurface} ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  Child (Under 18)
                </button>
                <button
                  type="button"
                  onClick={() => handleAgeToggle('adult')}
                  className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    ageChoice === 'adult'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : `${theme.bgSurface} ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  Adult (18+)
                </button>
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>Birth Date</label>
                <input
                  type="date"
                  value={birthDateInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBirthDateInput(v);
                    setAgeChoice(calculateAge(v) < 18 ? 'child' : 'adult');
                  }}
                  className={`w-full px-3 py-1.5 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} ${theme.textPrimary}`}
                />
              </div>
            </div>
            {ageChoice === 'adult' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={workPreferred}
                  onChange={(e) => setWorkPreferred(e.target.checked)}
                  className="rounded"
                />
                <span>Start this account in Executive Work Mode</span>
              </label>
            )}
            <p className={`text-xs ${theme.textSecondary}`}>
              Detected age: <strong className="font-mono">{calculateAge(birthDateInput)}</strong>.{' '}
              {calculateAge(birthDateInput) < 18
                ? 'Child Mode will activate with kid-safe themes (AI Bunny, Jim, Spooder, Burrito Sanjitho, AtomBot, DinoByte, AstroPup) and automatically upgrade to Adult Mode at age 18.'
                : 'Adult & Work Mode unlocked with mature themes and Family Safety controls.'}
            </p>
          </div>

          {/* Sign-In / Create Method Tabs */}
          <div className="space-y-4">
            <div className={`flex items-center gap-1 p-1 rounded-lg ${theme.bgSubtle} border ${theme.border}`}>
              <button
                type="button"
                onClick={() => setAuthTab('google')}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'google' ? `${theme.bgSurface} ${theme.textPrimary} shadow-sm` : theme.textSecondary
                }`}
              >
                Sign in with Google
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('create')}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'create' ? `${theme.bgSurface} ${theme.textPrimary} shadow-sm` : theme.textSecondary
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('signin')}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'signin' ? `${theme.bgSurface} ${theme.textPrimary} shadow-sm` : theme.textSecondary
                }`}
              >
                Email Sign In
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>{errorMsg}</p>
                  {showEmailEnableGuide && (
                    <ol className="list-decimal list-inside space-y-0.5 text-[11px] opacity-90">
                      <li>Open Firebase Console and select your project.</li>
                      <li>Go to Build &rarr; Authentication &rarr; Sign-in method.</li>
                      <li>Click Add new provider &rarr; Email/Password and enable it.</li>
                    </ol>
                  )}
                </div>
              </div>
            )}

            {authTab === 'google' ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {busy
                    ? 'Connecting Google...'
                    : firebaseUser
                    ? `Continue with Google into Slot ${effectiveSlot}`
                    : 'Continue with Google'}
                </button>
                {firebaseUser && effectiveSlot === 2 && (
                  <form onSubmit={handleAddLocalSecondAccount} className={`pt-3 border-t ${theme.border} space-y-2`}>
                    <p className={`text-xs font-medium ${theme.textSecondary}`}>
                      Or quickly add a linked Adult, Child, or Work Profile to Slot 2 without switching Google sessions:
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Account 2 Name (e.g., Leo or Work)"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className={`flex-1 px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
                      />
                      <button
                        type="submit"
                        className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white whitespace-nowrap shrink-0`}
                      >
                        <UserPlus className="w-3.5 h-3.5 inline mr-1" />
                        Add Slot 2 Profile
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={handleEmailAuth} className="space-y-3">
                {authTab === 'create' && (
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Your name"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSurface}`}
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSurface}`}
                    />
                  </div>
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSurface}`}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold transition-colors`}
                >
                  {busy
                    ? 'Processing...'
                    : authTab === 'create'
                    ? firebaseUser
                      ? `Create Account in Slot ${effectiveSlot}`
                      : 'Create Account'
                    : firebaseUser
                    ? `Sign In to Slot ${effectiveSlot}`
                    : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
