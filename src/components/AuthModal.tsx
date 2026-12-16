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
import {
  AccountMode,
  AppLanguage,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  ThemeDefinition,
  UserProfile,
} from '../types';
import { getTranslations } from '../i18n';
import { evaluatePasswordStrength } from '../utils/atomicPsd';
import { MascotAvatar, AtafBrandMark, VenexThunderboltLogo } from './Branding';
import { APP_RELEASE_LABEL } from '../release';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  profile: UserProfile;
  theme: ThemeDefinition;
  language?: AppLanguage;
  isEntryScreen?: boolean;
  onContinueGuest?: () => void;
  onSignedOut?: () => void;
  onProfileChange: (next: UserProfile) => void;
  onAgeCheckPrompt: (isChild: boolean, birthDate: string) => void;
  onLogAtomicPsdSignal?: (input: {
    sourceArea: AtomicPsdSourceArea;
    signalType: AtomicPsdSignalType;
    severity: AtomicPsdSeverity;
    summary: string;
    evidence?: string;
  }) => void;
}

export function AuthModal({
  isOpen,
  onClose,
  firebaseUser,
  profile,
  theme,
  language = 'en',
  isEntryScreen = false,
  onContinueGuest,
  onSignedOut,
  onProfileChange,
  onAgeCheckPrompt,
  onLogAtomicPsdSignal,
}: AuthModalProps) {
  const [authTab, setAuthTab] = useState<'google' | 'create' | 'signin'>('signin');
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

  const t = getTranslations(language);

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
      const displayName = user.displayName || user.email?.split('@')[0] || 'Amberfire User';
      const email = user.email || 'google@amberfire.ai';
      applyAccountToSlot(effectiveSlot, displayName, email, birthDateInput);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.auth.errGoogleFailed;
      if (msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setErrorMsg(
          `Domain "${host}" is not authorized in Firebase Auth yet. Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`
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
      setErrorMsg(t.auth.errMissingCreds);
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setShowEmailEnableGuide(false);

    try {
      const strength = evaluatePasswordStrength(passwordInput, emailInput);
      if (authTab === 'create' && strength.level === 'weak') {
        onLogAtomicPsdSignal?.({
          sourceArea: 'auth',
          signalType: 'weak_password',
          severity: 'low',
          summary: 'Atomic PSD flagged a weak password attempt during sign-up.',
          evidence: `Score ${strength.score}/100`,
        });
      }
      let user: User;
      if (authTab === 'create') {
        const displayName = nameInput.trim() || emailInput.split('@')[0];
        user = await registerWithEmail(emailInput.trim(), passwordInput, displayName);
      } else {
        user = await loginWithEmail(emailInput.trim(), passwordInput);
      }
      const resolvedName =
        nameInput.trim() || user.displayName || user.email?.split('@')[0] || 'Amberfire User';
      applyAccountToSlot(effectiveSlot, resolvedName, user.email || emailInput.trim(), birthDateInput);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.auth.errAuthFailed;
      if (msg.includes('operation-not-allowed')) {
        setShowEmailEnableGuide(true);
        setErrorMsg(t.auth.errEmailDisabled);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const passwordStrength = evaluatePasswordStrength(passwordInput, emailInput);

  const handleAddLocalSecondAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim() || t.auth.playerTwoDefault;
    const cleanEmail = emailInput.trim() || `${cleanName.toLowerCase().replace(/\s+/g, '.')}@family.local`;
    applyAccountToSlot(2, cleanName, cleanEmail, birthDateInput);
  };

  const slot1Theme = getThemeById(profile.themeId);
  const slot2Theme = getThemeById(profile.linkedAccountThemeId);

  const entryMode = isEntryScreen && !firebaseUser;

  return (
    <div
      className={
        entryMode
          ? `fixed inset-0 z-50 flex items-center justify-center ${theme.bgPage} ${theme.textPrimary} p-4 sm:p-8 overflow-y-auto`
          : 'fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4'
      }
      role="dialog"
      aria-modal="true"
      aria-label={t.auth.title}
    >
      <div
        className={`amber-modal-enter w-full ${entryMode ? 'max-w-2xl rounded-2xl' : 'max-w-3xl rounded-xl'} border ${theme.border} ${theme.bgSurface} ${theme.textPrimary} shadow-2xl overflow-hidden ${entryMode ? 'my-auto' : 'max-h-[94vh] overflow-y-auto'}`}
      >
        <div className={`flex items-center justify-between gap-4 px-6 py-4 border-b ${theme.border}`}>
          <div className="flex items-center gap-3 min-w-0">
            {entryMode && (
              <div className="amber-bolt-float shrink-0">
                <VenexThunderboltLogo className="w-10 h-10" />
              </div>
            )}
            <div className="min-w-0">
              {entryMode && (
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <span className="text-sm font-extrabold font-display tracking-tight">
                    Amberfire
                  </span>
                  <span className={`text-xs ${theme.textSecondary}`}>{t.app.by}</span>
                  <AtafBrandMark size="sm" />
                  <span className={`text-xs ${theme.textSecondary}`} aria-hidden="true">·</span>
                  <span className={`text-xs font-mono font-semibold ${theme.accentText}`}>
                    {APP_RELEASE_LABEL}
                  </span>
                </div>
              )}
              <h2 className="text-lg font-bold font-display">{t.auth.title}</h2>
              <p className={`text-xs ${theme.textSecondary}`}>{t.auth.subtitle}</p>
            </div>
          </div>
          {!entryMode && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.auth.closeAria}
              className={`p-2 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-80 transition-opacity shrink-0`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          {!firebaseUser ? (
            !entryMode && (
              <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/10 space-y-1.5">
                <p className="text-sm font-semibold">{t.auth.guestActiveTitle}</p>
                <p className={`text-xs ${theme.textSecondary}`}>{t.auth.guestActiveDesc}</p>
              </div>
            )
          ) : (
            /* Two-Account Slot Switcher */
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${theme.textSecondary}`}>
                  {t.auth.slotsTitle}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSignedOut?.();
                    void signOutAccount();
                    onClose();
                  }}
                  className="text-xs font-medium text-red-500 hover:underline whitespace-nowrap shrink-0"
                >
                  {t.auth.signOut}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Slot 1 */}
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                    profile.activeSlot === 1 ? 'border-amber-500 ring-1 ring-amber-500/40' : theme.border
                  } ${theme.bgSubtle}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MascotAvatar theme={slot1Theme} sizeClass="w-10 h-10" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {profile.displayName || t.auth.account1}
                      </p>
                      <p className={`text-xs truncate ${theme.textSecondary}`}>
                        {t.auth.slotLabel} 1 · {t.modes[profile.accountMode]} · {t.nav.age}{' '}
                        {calculateAge(profile.birthDate)}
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
                        {t.auth.useBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTargetSlot(1)}
                      className={`px-2 py-1.5 text-xs rounded-md border ${theme.border} ${
                        targetSlot === 1 ? `${theme.accentBg} text-white border-transparent` : theme.textSecondary
                      }`}
                    >
                      {targetSlot === 1 ? t.auth.editingBtn : t.auth.replaceBtn}
                    </button>
                  </div>
                </div>

                {/* Slot 2 */}
                <div
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                    profile.activeSlot === 2 ? 'border-amber-500 ring-1 ring-amber-500/40' : theme.border
                  } ${theme.bgSubtle}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MascotAvatar theme={slot2Theme} sizeClass="w-10 h-10" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {profile.linkedAccountName || t.auth.emptyAccount2}
                      </p>
                      <p className={`text-xs truncate ${theme.textSecondary}`}>
                        {profile.linkedAccountName
                          ? `${t.auth.slotLabel} 2 · ${t.modes[profile.linkedAccountMode]} · ${t.nav.age} ${calculateAge(
                              profile.linkedAccountBirthDate || '2015-01-01'
                            )}`
                          : t.auth.addSlot2Hint}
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
                        {t.auth.switchBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTargetSlot(2)}
                      className={`px-2 py-1.5 text-xs rounded-md border ${theme.border} ${
                        targetSlot === 2 ? `${theme.accentBg} text-white border-transparent` : theme.textSecondary
                      }`}
                    >
                      {targetSlot === 2 ? t.auth.addingBtn : t.auth.setBtn}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Age Check Section (shown when creating account, using Google setup, or configuring slots) */}
          {(authTab !== 'signin' || Boolean(firebaseUser)) && (
          <div className={`p-4 rounded-lg border ${theme.border} ${theme.bgSubtle} space-y-3`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className={`w-4 h-4 ${theme.accentText} shrink-0`} />
              <span className="text-sm font-semibold">
                {t.auth.ageCheck}
                {firebaseUser ? ` ${t.auth.forSlot(effectiveSlot)}` : ''}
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
                  {t.auth.childUnder18}
                </button>
                <button
                  type="button"
                  onClick={() => handleAgeToggle('adult')}
                  className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    ageChoice === 'adult'
                      ? `${theme.accentBg} text-white border-transparent`
                      : `${theme.bgSurface} ${theme.border} ${theme.textSecondary}`
                  }`}
                >
                  {t.auth.adult18Plus}
                </button>
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                  {t.auth.birthDate}
                </label>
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
                <span>{t.auth.startInWorkMode}</span>
              </label>
            )}
            <p className={`text-xs ${theme.textSecondary}`}>
              {t.auth.detectedAge}{' '}
              <strong className="font-mono">{calculateAge(birthDateInput)}</strong>.{' '}
              {calculateAge(birthDateInput) < 18 ? t.auth.childAgeDesc : t.auth.adultAgeDesc}
            </p>
          </div>
          )}

          {/* Sign-In / Create Method Tabs */}
          <div className="space-y-4">
            <div className={`flex items-center gap-1 p-1 rounded-lg ${theme.bgSubtle} border ${theme.border}`}>
              <button
                type="button"
                onClick={() => setAuthTab('signin')}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'signin' ? `${theme.bgSurface} ${theme.textPrimary} shadow-sm` : theme.textSecondary
                }`}
              >
                {t.auth.tabSignIn}
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('create')}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'create' ? `${theme.bgSurface} ${theme.textPrimary} shadow-sm` : theme.textSecondary
                }`}
              >
                {t.auth.tabCreate}
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('google')}
                className={`flex-1 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === 'google' ? `${theme.bgSurface} ${theme.textPrimary} shadow-sm` : theme.textSecondary
                }`}
              >
                {t.auth.tabGoogle}
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p>{errorMsg}</p>
                  {showEmailEnableGuide && (
                    <ol className="list-decimal list-inside space-y-0.5 text-[11px] opacity-90">
                      <li>{t.auth.enableGuide1}</li>
                      <li>{t.auth.enableGuide2}</li>
                      <li>{t.auth.enableGuide3}</li>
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
                  className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2`}
                >
                  <Check className="w-4 h-4" />
                  {busy
                    ? t.auth.connectingGoogle
                    : firebaseUser
                    ? t.auth.continueGoogleSlot(effectiveSlot)
                    : t.auth.continueGoogle}
                </button>
                {firebaseUser && effectiveSlot === 2 && (
                  <form onSubmit={handleAddLocalSecondAccount} className={`pt-3 border-t ${theme.border} space-y-2`}>
                    <p className={`text-xs font-medium ${theme.textSecondary}`}>
                      {t.auth.slot2QuickHint}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder={t.auth.slot2Placeholder}
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        className={`flex-1 px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
                      />
                      <button
                        type="submit"
                        className={`px-4 py-2 text-xs font-semibold rounded-lg ${theme.accentBg} text-white whitespace-nowrap shrink-0`}
                      >
                        <UserPlus className="w-3.5 h-3.5 inline mr-1" />
                        {t.auth.addSlot2Btn}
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
                      {t.auth.displayName}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={t.auth.yourNamePlaceholder}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSurface}`}
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
                      {t.auth.email}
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
                      {t.auth.password}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder={t.auth.passwordPlaceholder}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSurface}`}
                    />
                  </div>
                </div>
                {authTab === 'create' && (
                  <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} space-y-2 text-xs`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                        {t.atomicPsd.passwordDrillTitle}
                      </span>
                      {passwordInput && (
                        <span
                          className={`font-bold ${
                            passwordStrength.level === 'strong'
                              ? 'text-emerald-400'
                              : passwordStrength.level === 'fair'
                              ? 'text-amber-400'
                              : 'text-red-400'
                          }`}
                        >
                          {t.atomicPsd.passwordStrengthLabel}{' '}
                          {passwordStrength.level === 'strong'
                            ? t.atomicPsd.passwordStrong
                            : passwordStrength.level === 'fair'
                            ? t.atomicPsd.passwordFair
                            : t.atomicPsd.passwordWeak}
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 rounded-full bg-black/25 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          passwordStrength.level === 'strong'
                            ? 'bg-emerald-500'
                            : passwordStrength.level === 'fair'
                            ? 'bg-amber-500'
                            : 'bg-red-500'
                        }`}
                        style={{ width: `${passwordInput ? Math.max(12, passwordStrength.score) : 0}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      <span className={passwordStrength.checks.minLength8 ? 'text-emerald-400' : theme.textSecondary}>
                        • {t.atomicPsd.passwordChecks.minLength8}
                      </span>
                      <span
                        className={
                          passwordStrength.checks.hasUpper && passwordStrength.checks.hasLower
                            ? 'text-emerald-400'
                            : theme.textSecondary
                        }
                      >
                        • {t.atomicPsd.passwordChecks.mixedCase}
                      </span>
                      <span
                        className={
                          passwordStrength.checks.hasNumber || passwordStrength.checks.hasSymbol
                            ? 'text-emerald-400'
                            : theme.textSecondary
                        }
                      >
                        • {t.atomicPsd.passwordChecks.numberOrSymbol}
                      </span>
                      <span className={passwordStrength.checks.notCommon ? 'text-emerald-400' : 'text-red-400'}>
                        • {t.atomicPsd.passwordChecks.notCommon}
                      </span>
                    </div>
                    <p className={`text-[11px] ${theme.textSecondary}`}>{t.atomicPsd.emailVerifyNotice}</p>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold transition-colors`}
                >
                  {busy
                    ? t.auth.processing
                    : authTab === 'create'
                    ? firebaseUser
                      ? t.auth.createInSlot(effectiveSlot)
                      : t.auth.createAccount
                    : firebaseUser
                    ? t.auth.signInToSlot(effectiveSlot)
                    : t.auth.signInBtn}
                </button>
                {authTab === 'signin' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleSignIn}
                    className={`w-full py-2.5 px-4 rounded-lg border ${theme.border} ${theme.bgSubtle} hover:opacity-90 disabled:opacity-50 text-sm font-semibold transition-colors flex items-center justify-center gap-2`}
                  >
                    <Check className="w-4 h-4" />
                    {busy
                      ? t.auth.connectingGoogle
                      : firebaseUser
                      ? t.auth.continueGoogleSlot(effectiveSlot)
                      : t.auth.continueGoogle}
                  </button>
                )}
              </form>
            )}
          </div>

          {entryMode && onContinueGuest && (
            <div className={`pt-4 border-t ${theme.border} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
              <p className={`text-xs ${theme.textSecondary} leading-relaxed`}>
                {t.welcome.guestHint}
              </p>
              <button
                type="button"
                onClick={onContinueGuest}
                className={`px-4 py-2.5 rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} hover:opacity-90 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors`}
              >
                {t.welcome.continueGuestBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
