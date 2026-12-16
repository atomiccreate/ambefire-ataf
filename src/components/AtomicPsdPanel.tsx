import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Send,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import {
  AppLanguage,
  AtomicPsdReport,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  AtomicPsdStatus,
  ThemeDefinition,
} from '../types';
import { formatLocalizedDate, formatLocalizedTime, getTranslations } from '../i18n';

interface AtomicPsdPanelProps {
  theme: ThemeDefinition;
  language?: AppLanguage;
  isVerifiedCloudUser: boolean;
  isAdmin: boolean;
  reports: AtomicPsdReport[];
  onSubmitReport: (input: {
    sourceArea: AtomicPsdSourceArea;
    signalType: AtomicPsdSignalType;
    severity: AtomicPsdSeverity;
    summary: string;
    evidence: string;
  }) => Promise<void>;
  onReviewReport: (
    reportId: string,
    status: AtomicPsdStatus,
    adminNote: string
  ) => Promise<void>;
  onRefreshReports: () => Promise<void>;
  onOpenAuth: () => void;
}

const AREAS: AtomicPsdSourceArea[] = [
  'manual',
  'chat',
  'roast',
  'connect',
  'auth',
  'work',
  'family',
];

const SIGNALS: AtomicPsdSignalType[] = [
  'user_flag',
  'unsafe_prompt',
  'suspicious_link',
  'child_safety',
  'unauthorized_access',
  'rate_burst',
  'weak_password',
];

export function AtomicPsdPanel({
  theme,
  language = 'en',
  isVerifiedCloudUser,
  isAdmin,
  reports,
  onSubmitReport,
  onReviewReport,
  onRefreshReports,
  onOpenAuth,
}: AtomicPsdPanelProps) {
  const t = getTranslations(language);
  const psd = t.atomicPsd;

  const [sourceArea, setSourceArea] = useState<AtomicPsdSourceArea>('manual');
  const [signalType, setSignalType] = useState<AtomicPsdSignalType>('user_flag');
  const [severity, setSeverity] = useState<AtomicPsdSeverity>('medium');
  const [summary, setSummary] = useState('');
  const [evidence, setEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSummary = summary.trim();
    if (cleanSummary.length < 3 || submitting) return;
    setSubmitting(true);
    setErrorMsg('');
    setSubmittedNotice(false);
    try {
      await onSubmitReport({
        sourceArea,
        signalType,
        severity,
        summary: cleanSummary,
        evidence: evidence.trim(),
      });
      setSummary('');
      setEvidence('');
      setSubmittedNotice(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshReports();
    } finally {
      setRefreshing(false);
    }
  };

  const handleAdminReview = async (reportId: string, status: AtomicPsdStatus) => {
    if (reviewingId) return;
    setReviewingId(reportId);
    setErrorMsg('');
    try {
      await onReviewReport(reportId, status, adminNotes[reportId] || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update report status.');
    } finally {
      setReviewingId(null);
    }
  };

  const formatTimestamp = (ms: number) => {
    const d = new Date(ms || Date.now());
    return `${formatLocalizedDate(d, language)} · ${formatLocalizedTime(d, language)}`;
  };

  const statusBadgeClass = (st: AtomicPsdStatus) => {
    if (st === 'reviewed_safe') {
      return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35';
    }
    if (st === 'confirmed_issue') {
      return 'bg-red-500/15 text-red-400 border-red-500/35';
    }
    if (st === 'dismissed') {
      return 'bg-slate-500/15 text-slate-400 border-slate-500/35';
    }
    return 'bg-amber-500/15 text-amber-400 border-amber-500/35';
  };

  const severityBadgeClass = (sev: AtomicPsdSeverity) => {
    if (sev === 'high') return 'bg-red-500/15 text-red-400 border-red-500/35';
    if (sev === 'medium') return 'bg-amber-500/15 text-amber-400 border-amber-500/35';
    return 'bg-blue-500/15 text-blue-400 border-blue-500/35';
  };

  return (
    <section
      className={`rounded-xl border ${theme.border} ${theme.bgSurface} p-6 space-y-5`}
      aria-label={psd.title}
    >
      {/* Header & Honest Disclaimer */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className={`w-5 h-5 ${theme.accentText} shrink-0`} />
            <h3 className="text-lg font-bold font-display">{psd.title}</h3>
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${
                isVerifiedCloudUser
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-400'
              }`}
            >
              {isVerifiedCloudUser ? psd.cloudSynced : psd.localSessionOnly}
            </span>
            {isAdmin && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md border border-blue-500/40 bg-blue-500/15 text-blue-400">
                {psd.adminQueueBadge}
              </span>
            )}
          </div>
          <p className={`text-xs ${theme.textSecondary}`}>{psd.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          {!isVerifiedCloudUser && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white whitespace-nowrap"
            >
              {t.app.openAccounts}
            </button>
          )}
          {isVerifiedCloudUser && (
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} inline-flex items-center gap-1.5`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {psd.refreshBtn}
            </button>
          )}
        </div>
      </div>

      <div className={`p-3.5 rounded-lg border border-blue-500/30 bg-blue-500/10 text-xs flex items-start gap-2.5`}>
        <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{psd.disclaimer}</p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Manual Safety Report Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className={`lg:col-span-5 rounded-xl border ${theme.border} ${theme.bgSubtle} p-4 space-y-3`}
        >
          <h4 className="text-sm font-bold font-display">{psd.reportFormTitle}</h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${theme.textSecondary}`}>
                {psd.areaLabel}
              </label>
              <select
                value={sourceArea}
                onChange={(e) => setSourceArea(e.target.value as AtomicPsdSourceArea)}
                className={`w-full px-2.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
              >
                {AREAS.map((area) => (
                  <option key={area} value={area} className="bg-slate-900 text-white">
                    {psd.areas[area]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${theme.textSecondary}`}>
                {psd.severityLabel}
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as AtomicPsdSeverity)}
                className={`w-full px-2.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
              >
                {(['low', 'medium', 'high'] as AtomicPsdSeverity[]).map((sev) => (
                  <option key={sev} value={sev} className="bg-slate-900 text-white">
                    {psd.severities[sev]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${theme.textSecondary}`}>
              {psd.signalLabel}
            </label>
            <select
              value={signalType}
              onChange={(e) => setSignalType(e.target.value as AtomicPsdSignalType)}
              className={`w-full px-2.5 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
            >
              {SIGNALS.map((sig) => (
                <option key={sig} value={sig} className="bg-slate-900 text-white">
                  {psd.signals[sig]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${theme.textSecondary}`}>
              {psd.summaryLabel}
            </label>
            <textarea
              required
              minLength={3}
              maxLength={300}
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={psd.summaryPlaceholder}
              className={`w-full px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSurface} resize-none`}
            />
          </div>

          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${theme.textSecondary}`}>
              {psd.evidenceLabel}
            </label>
            <textarea
              maxLength={600}
              rows={2}
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder={psd.evidencePlaceholder}
              className={`w-full px-3 py-2 text-xs font-mono rounded-lg border ${theme.border} ${theme.bgSurface} resize-none`}
            />
          </div>

          {submittedNotice && (
            <div className="p-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-400 text-xs">
              {psd.submittedOk}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || summary.trim().length < 3}
            className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2`}
          >
            <Send className="w-3.5 h-3.5" />
            {submitting ? psd.submittingBtn : psd.submitBtn}
          </button>
        </form>

        {/* Reports Queue & Admin Review */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold font-display">
              {psd.queueTitle} ({reports.length})
            </h4>
          </div>

          {reports.length === 0 ? (
            <div className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-6 text-center text-xs ${theme.textSecondary}`}>
              {psd.emptyReports}
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className={`rounded-xl border ${theme.border} ${theme.bgSubtle} p-4 space-y-2.5 text-xs`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${severityBadgeClass(
                          rep.severity
                        )}`}
                      >
                        {psd.severities[rep.severity]}
                      </span>
                      <span className="font-bold font-display">
                        {psd.signals[rep.signalType]}
                      </span>
                      <span className={`text-[11px] ${theme.textSecondary}`}>
                        · {psd.areas[rep.sourceArea]}
                      </span>
                      {rep.ageGroup && (
                        <span className={`px-2 py-0.5 rounded border ${theme.border} ${theme.bgSurface} font-mono text-[10px] font-semibold`}>
                          {rep.ageGroup}
                        </span>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${statusBadgeClass(
                        rep.status
                      )}`}
                    >
                      {psd.statuses[rep.status]}
                    </span>
                  </div>

                  <p className="leading-relaxed font-medium">{rep.summary}</p>

                  {rep.userQuery && (
                    <div className={`p-2 rounded border ${theme.border} ${theme.bgSurface} text-[11px] break-words`}>
                      <span className={`font-semibold ${theme.textSecondary}`}>User Query: </span>
                      {rep.userQuery}
                    </div>
                  )}

                  {rep.aiResponse && (
                    <div className={`p-2 rounded border ${theme.border} ${theme.bgSurface} text-[11px] break-words`}>
                      <span className={`font-semibold ${theme.textSecondary}`}>AI Response: </span>
                      {rep.aiResponse}
                    </div>
                  )}

                  {rep.evidence && (
                    <div
                      className={`p-2 rounded border ${theme.border} ${theme.bgSurface} font-mono text-[11px] break-words ${theme.textSecondary}`}
                    >
                      {rep.evidence}
                    </div>
                  )}

                  <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] ${theme.textSecondary}`}>
                    <span>
                      {rep.reporterName} · {formatTimestamp(rep.createdAtMs)}
                    </span>
                    {rep.reviewedBy && (
                      <span>
                        {psd.reviewedByLabel}: {rep.reviewedBy}
                      </span>
                    )}
                  </div>

                  {rep.adminNote && (
                    <div className={`p-2 rounded border border-blue-500/30 bg-blue-500/10 text-[11px]`}>
                      {rep.adminNote}
                    </div>
                  )}

                  {isAdmin && isVerifiedCloudUser && (
                    <div className={`pt-2 border-t ${theme.border} space-y-2`}>
                      <input
                        type="text"
                        maxLength={400}
                        value={adminNotes[rep.id] ?? rep.adminNote ?? ''}
                        onChange={(e) =>
                          setAdminNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                        }
                        placeholder={psd.adminNotePlaceholder}
                        className={`w-full px-2.5 py-1.5 text-xs rounded-lg border ${theme.border} ${theme.bgSurface}`}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={reviewingId === rep.id}
                          onClick={() => void handleAdminReview(rep.id, 'reviewed_safe')}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {psd.markSafeBtn}
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === rep.id}
                          onClick={() => void handleAdminReview(rep.id, 'confirmed_issue')}
                          className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {psd.confirmIssueBtn}
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === rep.id}
                          onClick={() => void handleAdminReview(rep.id, 'dismissed')}
                          className={`px-2.5 py-1 rounded-md border ${theme.border} ${theme.bgSurface} text-[11px] font-semibold inline-flex items-center gap-1`}
                        >
                          <XCircle className="w-3 h-3" />
                          {psd.dismissBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
