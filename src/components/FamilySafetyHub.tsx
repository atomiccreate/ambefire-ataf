import React, { useState } from 'react';
import { ShieldCheck, UserPlus, Trash2, Lock, Unlock, Sparkles, Briefcase } from 'lucide-react';
import {
  AppLanguage,
  AtomicPsdReport,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  AtomicPsdStatus,
  FamilyGroup,
  FamilyMember,
  ThemeDefinition,
} from '../types';
import {
  ADULT_THEMES,
  KID_THEMES,
  WORK_THEMES,
  calculateAge,
  getDefaultBirthDateForAge,
  getThemeById,
} from '../themes';
import { getTranslations } from '../i18n';
import { MascotAvatar } from './Branding';
import { AtomicPsdPanel } from './AtomicPsdPanel';

interface FamilySafetyHubProps {
  theme: ThemeDefinition;
  isAdult: boolean;
  isVerifiedCloudUser: boolean;
  userUid: string;
  userName: string;
  language?: AppLanguage;
  familyGroup: FamilyGroup | null;
  members: FamilyMember[];
  onCreateFamily: (familyName: string) => Promise<void>;
  onAddChild: (input: {
    displayName: string;
    birthDate: string;
    themeId: string;
    memberType: 'child' | 'adult';
    childUid?: string;
    dailyLimitMinutes: number;
  }) => Promise<void>;
  onUpdateMember: (memberId: string, updates: Partial<FamilyMember>) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onPreviewChildProfile: (member: FamilyMember) => void;
  onSimulateTurn18: () => void;
  onOpenAuth: () => void;
  isAtomicPsdAdmin: boolean;
  securityReports: AtomicPsdReport[];
  onSubmitSecurityReport: (input: {
    sourceArea: AtomicPsdSourceArea;
    signalType: AtomicPsdSignalType;
    severity: AtomicPsdSeverity;
    summary: string;
    evidence: string;
  }) => Promise<void>;
  onReviewSecurityReport: (
    reportId: string,
    status: AtomicPsdStatus,
    adminNote: string
  ) => Promise<void>;
  onRefreshSecurityReports: () => Promise<void>;
}

export function FamilySafetyHub({
  theme,
  isAdult,
  isVerifiedCloudUser,
  userUid,
  userName,
  language = 'en',
  familyGroup,
  members,
  onCreateFamily,
  onAddChild,
  onUpdateMember,
  onRemoveMember,
  onPreviewChildProfile,
  onSimulateTurn18,
  onOpenAuth,
  isAtomicPsdAdmin,
  securityReports,
  onSubmitSecurityReport,
  onReviewSecurityReport,
  onRefreshSecurityReports,
}: FamilySafetyHubProps) {
  const t = getTranslations(language);
  const [familyName, setFamilyName] = useState(`${userName} ${t.family.defaultFamilySuffix}`);
  const [memberType, setMemberType] = useState<'child' | 'adult'>('child');
  const [memberName, setMemberName] = useState('');
  const [memberAge, setMemberAge] = useState(10);
  const [memberThemeId, setMemberThemeId] = useState('ai-bunny');
  const [memberUidInput, setMemberUidInput] = useState('');
  const [dailyLimit, setDailyLimit] = useState(90);
  const [busy, setBusy] = useState(false);

  const adultThemeChoices = [...ADULT_THEMES, ...WORK_THEMES];
  const themeChoices = memberType === 'adult' ? adultThemeChoices : KID_THEMES;

  const handleMemberTypeSwitch = (nextType: 'child' | 'adult') => {
    setMemberType(nextType);
    if (nextType === 'adult') {
      setMemberAge((prev) => (prev >= 18 ? prev : 25));
      setMemberThemeId('amberfire');
      setDailyLimit(480);
    } else {
      setMemberAge((prev) => (prev < 18 ? prev : 10));
      setMemberThemeId('ai-bunny');
      setDailyLimit(90);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!familyName.trim() || busy) return;
    setBusy(true);
    try {
      await onCreateFamily(familyName.trim());
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim() || busy) return;
    const clampedAge =
      memberType === 'adult'
        ? Math.min(120, Math.max(18, Math.round(memberAge || 25)))
        : Math.min(17, Math.max(4, Math.round(memberAge || 10)));
    setBusy(true);
    try {
      await onAddChild({
        displayName: memberName.trim(),
        birthDate: getDefaultBirthDateForAge(clampedAge),
        themeId: memberThemeId,
        memberType,
        childUid: memberUidInput.trim(),
        dailyLimitMinutes: dailyLimit,
      });
      setMemberName('');
      setMemberUidInput('');
    } finally {
      setBusy(false);
    }
  };

  if (!isAdult) {
    return (
      <div className="space-y-6">
        <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-8 max-w-2xl mx-auto space-y-4`}>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-7 h-7 text-emerald-500 shrink-0" />
            <div>
              <h2 className="text-xl font-bold font-display">{t.family.childActiveTitle}</h2>
              <p className={`text-sm ${theme.textSecondary}`}>{t.family.childActiveDesc}</p>
            </div>
          </div>
          <div className={`p-4 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}>
            <div className="text-xs space-y-1">
              <p className="font-semibold">{t.family.test18Title}</p>
              <p className={theme.textSecondary}>{t.family.test18Desc}</p>
            </div>
            <button
              type="button"
              onClick={onSimulateTurn18}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap shrink-0"
            >
              {t.family.simulate18Btn}
            </button>
          </div>
        </div>

        <AtomicPsdPanel
          theme={theme}
          language={language}
          isVerifiedCloudUser={isVerifiedCloudUser}
          isAdmin={isAtomicPsdAdmin}
          reports={securityReports}
          onSubmitReport={onSubmitSecurityReport}
          onReviewReport={onReviewSecurityReport}
          onRefreshReports={onRefreshSecurityReports}
          onOpenAuth={onOpenAuth}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <h2 className="text-xl font-bold font-display">{t.family.headerTitle}</h2>
          <p className={`text-sm ${theme.textSecondary}`}>{t.family.headerDesc}</p>
        </div>
        {!isVerifiedCloudUser && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap shrink-0"
          >
            {t.family.googleSyncBtn}
          </button>
        )}
      </div>

      {!familyGroup ? (
        <form
          onSubmit={handleCreate}
          className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 max-w-xl space-y-4`}
        >
          <h3 className="text-lg font-bold font-display">{t.family.createTitle}</h3>
          <p className={`text-xs ${theme.textSecondary}`}>{t.family.createDesc}</p>
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${theme.textSecondary}`}>
              {t.family.groupNameLabel}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className={`w-full px-4 py-2.5 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg ${theme.accentBg} ${theme.accentHover} text-white`}
          >
            {busy ? t.family.creatingBtn : t.family.createBtn}
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add Child or Adult Form */}
          <div className={`lg:col-span-5 rounded-xl border ${theme.border} ${theme.bgSurface} p-6 space-y-4`}>
            <div className={`pb-3 border-b ${theme.border} flex items-center justify-between`}>
              <div>
                <h3 className="text-base font-bold font-display">{familyGroup.name}</h3>
                <p className={`text-xs font-mono ${theme.textSecondary}`}>
                  {t.family.codeLabel} {familyGroup.inviteCode} · {t.family.ownerIdLabel} {userUid.slice(0, 8)}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
            </div>

            <form onSubmit={handleAddMember} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">{t.family.addMemberTitle}</h4>
              </div>

              {/* Member Type Selector: Child vs Adult */}
              <div className={`grid grid-cols-2 gap-1 p-1 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
                <button
                  type="button"
                  onClick={() => handleMemberTypeSwitch('child')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
                    memberType === 'child'
                      ? 'bg-emerald-600 text-white'
                      : `${theme.textSecondary} hover:opacity-100`
                  }`}
                >
                  {t.family.childUnder18}
                </button>
                <button
                  type="button"
                  onClick={() => handleMemberTypeSwitch('adult')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
                    memberType === 'adult'
                      ? `${theme.accentBg} text-white`
                      : `${theme.textSecondary} hover:opacity-100`
                  }`}
                >
                  {t.family.adult18Plus}
                </button>
              </div>

              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                  {memberType === 'adult' ? t.family.adultName : t.family.childName}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder={memberType === 'adult' ? 'Jordan' : 'Maya'}
                  className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                    {memberType === 'adult' ? t.family.adultAge : t.family.childAge}
                  </label>
                  <input
                    type="number"
                    min={memberType === 'adult' ? 18 : 4}
                    max={memberType === 'adult' ? 120 : 17}
                    value={memberAge}
                    onChange={(e) => setMemberAge(Number(e.target.value))}
                    className={`w-full px-3 py-2 text-sm font-mono rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                  />
                </div>
                <div>
                  <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                    {t.family.dailyLimitMins}
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={480}
                    step={15}
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(Number(e.target.value))}
                    className={`w-full px-3 py-2 text-sm font-mono rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                  {memberType === 'adult' ? t.family.starterAdultTheme : t.family.starterKidTheme}
                </label>
                <select
                  value={memberThemeId}
                  onChange={(e) => setMemberThemeId(e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                >
                  {themeChoices.map((th) => (
                    <option key={th.id} value={th.id} className="bg-slate-900 text-white">
                      {th.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                  {t.family.optionalUid}
                </label>
                <input
                  type="text"
                  value={memberUidInput}
                  onChange={(e) => setMemberUidInput(e.target.value)}
                  placeholder={t.family.optionalUidPlaceholder}
                  className={`w-full px-3 py-2 text-xs font-mono rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                />
              </div>

              <button
                type="submit"
                disabled={busy || !memberName.trim()}
                className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} text-white text-sm font-semibold flex items-center justify-center gap-2`}
              >
                <UserPlus className="w-4 h-4" />
                {memberType === 'adult' ? t.family.addAdultBtn : t.family.addChildBtn}
              </button>
            </form>
          </div>

          {/* Member Control Cards */}
          <div className="lg:col-span-7 space-y-4">
            {members.length === 0 ? (
              <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-8 text-center`}>
                <p className={`text-sm ${theme.textSecondary}`}>{t.family.noMembers}</p>
              </div>
            ) : (
              members.map((member) => {
                const memberTheme = getThemeById(member.themeId);
                const age = calculateAge(member.birthDate);
                const isAdultMember = age >= 18 && !member.forceChildMode;
                return (
                  <div
                    key={member.memberId}
                    className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <MascotAvatar theme={memberTheme} sizeClass="w-12 h-12" />
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-base font-bold font-display">{member.displayName}</h4>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                isAdultMember
                                  ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              }`}
                            >
                              {isAdultMember ? t.family.adult18Plus : t.modes.child}
                            </span>
                          </div>
                          <p className={`text-xs ${theme.textSecondary}`}>
                            {t.family.ageLabel} {age} · {t.family.themeLabel} {memberTheme.name} ·{' '}
                            {t.family.usedLabel} {member.minutesUsedToday}/{member.dailyLimitMinutes}m
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPreviewChildProfile(member)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg text-white whitespace-nowrap shrink-0 ${
                            isAdultMember
                              ? `${theme.accentBg} ${theme.accentHover}`
                              : 'bg-emerald-600 hover:bg-emerald-500'
                          }`}
                        >
                          {isAdultMember ? t.family.switchAdultView : t.family.switchChildView}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveMember(member.memberId)}
                          aria-label={`${t.common.remove} ${member.displayName}`}
                          className={`p-2 rounded-lg border ${theme.border} text-red-500 hover:bg-red-500/10`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Member Settings & Controls */}
                    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t ${theme.border}`}>
                      {age < 18 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMember(member.memberId, { forceChildMode: !member.forceChildMode })
                          }
                          className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between text-xs font-semibold`}
                        >
                          <span className="flex items-center gap-2">
                            {member.forceChildMode ? (
                              <Lock className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5 text-amber-500" />
                            )}
                            {t.family.childModeLock}
                          </span>
                          <span>{member.forceChildMode ? t.family.lockedOn : t.family.unlocked}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMember(member.memberId, {
                              workModeBlocked: !member.workModeBlocked,
                            })
                          }
                          className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between text-xs font-semibold`}
                        >
                          <span className="flex items-center gap-2">
                            <Briefcase className="w-3.5 h-3.5 text-blue-500" />
                            {t.family.workModeAccess}
                          </span>
                          <span>{member.workModeBlocked ? t.family.blocked : t.family.enabled}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMember(member.memberId, {
                            roastsAllowed: member.roastsAllowed === 'off' ? 'kid-safe' : 'off',
                          })
                        }
                        className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between text-xs font-semibold`}
                      >
                        <span>{t.family.roastStudio}</span>
                        <span>
                          {member.roastsAllowed === 'off'
                            ? t.common.off
                            : isAdultMember
                            ? t.family.fullAccess
                            : t.family.kidSafeOnly}
                        </span>
                      </button>

                      <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between text-xs`}>
                        <span className="font-semibold">{t.family.allowedGames}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMember(member.memberId, { allowTicTacToe: !member.allowTicTacToe })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold ${
                              member.allowTicTacToe ? 'bg-blue-600 text-white' : 'opacity-40 border border-slate-500'
                            }`}
                          >
                            TTT
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMember(member.memberId, { allowChess: !member.allowChess })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold ${
                              member.allowChess ? 'bg-blue-600 text-white' : 'opacity-40 border border-slate-500'
                            }`}
                          >
                            {t.games.names.chess}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMember(member.memberId, { allowConnectFour: !member.allowConnectFour })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold ${
                              member.allowConnectFour ? 'bg-blue-600 text-white' : 'opacity-40 border border-slate-500'
                            }`}
                          >
                            C4
                          </button>
                        </div>
                      </div>

                      <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between text-xs`}>
                        <span className="font-semibold">{t.family.dailyLimit}</span>
                        <div className="flex items-center gap-2 font-mono">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMember(member.memberId, {
                                dailyLimitMinutes: Math.max(15, member.dailyLimitMinutes - 15),
                              })
                            }
                            className={`px-2 py-0.5 rounded border ${theme.border}`}
                          >
                            -15
                          </button>
                          <span>{member.dailyLimitMinutes}m</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMember(member.memberId, {
                                dailyLimitMinutes: Math.min(480, member.dailyLimitMinutes + 15),
                              })
                            }
                            className={`px-2 py-0.5 rounded border ${theme.border}`}
                          >
                            +15
                          </button>
                        </div>
                      </div>
                    </div>

                    {age >= 18 && member.mode === 'child' && (
                      <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-amber-400">
                          <Sparkles className="w-4 h-4" />
                          {t.family.readyGrad18}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMember(member.memberId, {
                              mode: 'adult',
                              themeId: 'amberfire',
                              forceChildMode: false,
                              workModeBlocked: false,
                              graduatedAt18: true,
                            })
                          }
                          className="px-3 py-1 rounded bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold"
                        >
                          {t.family.upgradeThemeBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Atomic PSD · Primary Security Drill & Admin Review */}
      <AtomicPsdPanel
        theme={theme}
        language={language}
        isVerifiedCloudUser={isVerifiedCloudUser}
        isAdmin={isAtomicPsdAdmin}
        reports={securityReports}
        onSubmitReport={onSubmitSecurityReport}
        onReviewReport={onReviewSecurityReport}
        onRefreshReports={onRefreshSecurityReports}
        onOpenAuth={onOpenAuth}
      />
    </div>
  );
}
