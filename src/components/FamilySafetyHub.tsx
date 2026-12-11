import React, { useState } from 'react';
import { ShieldCheck, UserPlus, Trash2, Lock, Unlock, Sparkles, Briefcase } from 'lucide-react';
import { FamilyGroup, FamilyMember, ThemeDefinition } from '../types';
import {
  ADULT_THEMES,
  KID_THEMES,
  WORK_THEMES,
  calculateAge,
  getDefaultBirthDateForAge,
  getThemeById,
} from '../themes';
import { MascotAvatar } from './Branding';

interface FamilySafetyHubProps {
  theme: ThemeDefinition;
  isAdult: boolean;
  isVerifiedCloudUser: boolean;
  userUid: string;
  userName: string;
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
}

export function FamilySafetyHub({
  theme,
  isAdult,
  isVerifiedCloudUser,
  userUid,
  userName,
  familyGroup,
  members,
  onCreateFamily,
  onAddChild,
  onUpdateMember,
  onRemoveMember,
  onPreviewChildProfile,
  onSimulateTurn18,
  onOpenAuth,
}: FamilySafetyHubProps) {
  const [familyName, setFamilyName] = useState(`${userName}'s Family`);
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
      setMemberThemeId('obsidian-volt');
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
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-8 max-w-2xl mx-auto space-y-4`}>
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-7 h-7 text-emerald-500 shrink-0" />
          <div>
            <h2 className="text-xl font-bold font-display">Child Safety Mode Active</h2>
            <p className={`text-sm ${theme.textSecondary}`}>
              Family Group controls are managed by an adult (18+). When you turn 18, VEXEL automatically upgrades your account and theme to Adult Mode.
            </p>
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${theme.border} ${theme.bgSubtle} flex flex-wrap items-center justify-between gap-3`}>
          <div className="text-xs space-y-1">
            <p className="font-semibold">Want to test the 18th Birthday Age Check upgrade?</p>
            <p className={theme.textSecondary}>
              Simulates turning 18 and switches your account from Kid themes to Adult themes.
            </p>
          </div>
          <button
            type="button"
            onClick={onSimulateTurn18}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap shrink-0"
          >
            Simulate Turning 18
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <h2 className="text-xl font-bold font-display">Family Safety Groups & Member Profiles</h2>
          <p className={`text-sm ${theme.textSecondary}`}>
            Add both children and adults (18+) to your Family Group, lock Child Mode for minors, and customize themes, games, and daily time limits.
          </p>
        </div>
        {!isVerifiedCloudUser && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap shrink-0"
          >
            Sign in with Google for Cloud Family Sync
          </button>
        )}
      </div>

      {!familyGroup ? (
        <form
          onSubmit={handleCreate}
          className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 max-w-xl space-y-4`}
        >
          <h3 className="text-lg font-bold font-display">Create Your Family Group</h3>
          <p className={`text-xs ${theme.textSecondary}`}>
            Adults (18+) can create a family group to add both children and other adults with tailored modes, themes, and controls.
          </p>
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${theme.textSecondary}`}>
              Family Group Name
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
            {busy ? 'Creating...' : 'Create Family Group'}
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
                  Code: {familyGroup.inviteCode} · Owner ID: {userUid.slice(0, 8)}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
            </div>

            <form onSubmit={handleAddMember} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">Add Family Member</h4>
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
                  Child (Under 18)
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
                  Adult (18+)
                </button>
              </div>

              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                  {memberType === 'adult' ? 'Adult Name' : 'Child Name'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder={memberType === 'adult' ? 'e.g., Jordan' : 'e.g., Maya'}
                  className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                    {memberType === 'adult' ? 'Adult Age (18+)' : 'Child Age'}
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
                  <label className={`block text-xs mb-1 ${theme.textSecondary}`}>Daily Limit (mins)</label>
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
                  {memberType === 'adult' ? 'Starter Adult Theme' : 'Starter Kid Theme'}
                </label>
                <select
                  value={memberThemeId}
                  onChange={(e) => setMemberThemeId(e.target.value)}
                  className={`w-full px-3 py-2 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                >
                  {themeChoices.map((t) => (
                    <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`block text-xs mb-1 ${theme.textSecondary}`}>
                  Optional Member Account UID (if linking a separate login)
                </label>
                <input
                  type="text"
                  value={memberUidInput}
                  onChange={(e) => setMemberUidInput(e.target.value)}
                  placeholder="Leave blank to manage in this group"
                  className={`w-full px-3 py-2 text-xs font-mono rounded-lg border ${theme.border} ${theme.bgSubtle}`}
                />
              </div>

              <button
                type="submit"
                disabled={busy || !memberName.trim()}
                className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} text-white text-sm font-semibold flex items-center justify-center gap-2`}
              >
                <UserPlus className="w-4 h-4" />
                {memberType === 'adult' ? 'Add Adult Member' : 'Add Child Profile'}
              </button>
            </form>
          </div>

          {/* Member Control Cards (Children & Adults) */}
          <div className="lg:col-span-7 space-y-4">
            {members.length === 0 ? (
              <div className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-8 text-center`}>
                <p className={`text-sm ${theme.textSecondary}`}>
                  No family members added yet. Add a child or adult profile on the left.
                </p>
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
                              {isAdultMember ? 'Adult (18+)' : 'Child'}
                            </span>
                          </div>
                          <p className={`text-xs ${theme.textSecondary}`}>
                            Age {age} · Theme: {memberTheme.name} · Used {member.minutesUsedToday}/{member.dailyLimitMinutes} mins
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
                          {isAdultMember ? 'Switch to Adult View' : 'Switch to Child View'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveMember(member.memberId)}
                          aria-label={`Remove ${member.displayName}`}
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
                            Child Mode Lock
                          </span>
                          <span>{member.forceChildMode ? 'Locked On' : 'Unlocked'}</span>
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
                            Work Mode Access
                          </span>
                          <span>{member.workModeBlocked ? 'Blocked' : 'Enabled'}</span>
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
                        <span>Roast Studio</span>
                        <span>
                          {member.roastsAllowed === 'off'
                            ? 'Off'
                            : isAdultMember
                            ? 'Full Access'
                            : 'Kid-Safe Only'}
                        </span>
                      </button>

                      <div className={`p-3 rounded-lg border ${theme.border} ${theme.bgSubtle} flex items-center justify-between text-xs`}>
                        <span className="font-semibold">Allowed Games</span>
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
                            Chess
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
                        <span className="font-semibold">Daily Limit</span>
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
                      <div className="p-3 rounded-lg border border-blue-500/40 bg-blue-500/10 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-blue-400">
                          <Sparkles className="w-4 h-4" />
                          Reached age 18 — ready to graduate to Adult Mode!
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMember(member.memberId, {
                              mode: 'adult',
                              themeId: 'obsidian-volt',
                              forceChildMode: false,
                              workModeBlocked: false,
                              graduatedAt18: true,
                            })
                          }
                          className="px-3 py-1 rounded bg-blue-600 text-white font-semibold"
                        >
                          Upgrade Theme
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
    </div>
  );
}
