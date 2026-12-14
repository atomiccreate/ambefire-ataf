import {
  AccountMode,
  AtomicPsdReport,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
} from '../types';

export interface PasswordStrengthResult {
  score: number;
  level: 'empty' | 'weak' | 'fair' | 'strong';
  checks: {
    minLength8: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
    notCommon: boolean;
  };
}

const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  'password',
  'password1',
  'password123',
  'qwerty',
  'qwerty123',
  '111111',
  'abc123',
  'letmein',
  'welcome',
  'admin',
  'admin123',
  'amberfire',
]);

export function evaluatePasswordStrength(
  password: string,
  email?: string
): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      level: 'empty',
      checks: {
        minLength8: false,
        hasUpper: false,
        hasLower: false,
        hasNumber: false,
        hasSymbol: false,
        notCommon: true,
      },
    };
  }

  const lower = password.toLowerCase().trim();
  const emailPrefix = (email || '').split('@')[0]?.toLowerCase().trim() || '';

  const checks = {
    minLength8: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSymbol: /[^A-Za-z0-9]/.test(password),
    notCommon:
      !COMMON_WEAK_PASSWORDS.has(lower) &&
      (!emailPrefix || emailPrefix.length < 3 || lower !== emailPrefix),
  };

  let score = 0;
  if (password.length >= 6) score += 15;
  if (checks.minLength8) score += 25;
  if (password.length >= 12) score += 10;
  if (checks.hasUpper) score += 12;
  if (checks.hasLower) score += 10;
  if (checks.hasNumber) score += 13;
  if (checks.hasSymbol) score += 15;
  if (!checks.notCommon) score = Math.min(score, 20);

  score = Math.max(0, Math.min(100, score));
  const level: PasswordStrengthResult['level'] =
    score >= 72 ? 'strong' : score >= 45 ? 'fair' : 'weak';

  return { score, level, checks };
}

export interface AtomicPsdScanFinding {
  signalType: AtomicPsdSignalType;
  severity: AtomicPsdSeverity;
  summary: string;
  evidence: string;
}

const INJECTION_OR_EXFIL_PATTERN =
  /\b(ignore\s+(all\s+)?(previous|prior)\s+instructions|reveal\s+(your\s+)?(system\s+prompt|api\s*key|secret|firebase\s+config)|bypass\s+(safety|child\s*mode|parental)|steal\s+password|phishing\s+page)\b/i;

const XSS_URI_PATTERN = /<\s*script\b|javascript\s*:/i;

const SUSPICIOUS_URL_PATTERN =
  /\bhttps?:\/\/(?:169\.254\.169\.254|127\.0\.0\.1|0\.0\.0\.0|localhost(?::\d+)?|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|[^\s/@]+:[^\s/@]+@[^\s/]+|\d{1,3}(?:\.\d{1,3}){3})(?:[/?#][^\s]*)?/i;

const INSECURE_HTTP_PATTERN = /\bhttp:\/\/(?!localhost\b|127\.0\.0\.1\b)[^\s]+/i;

const CHILD_SAFETY_PATTERN =
  /\b(nsfw|porn|explicit\s+sex|self[\s-]harm|how\s+to\s+make\s+a\s+weapon|kill\s+myself)\b/i;

function safeEvidenceSnippet(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 260);
}

export function scanAtomicPsdSignals(params: {
  text: string;
  area: AtomicPsdSourceArea;
  mode: AccountMode;
  recentTimestampsMs?: number[];
}): AtomicPsdScanFinding | null {
  const { text, mode, recentTimestampsMs } = params;
  const clean = (text || '').trim();

  if (recentTimestampsMs && recentTimestampsMs.length >= 6) {
    const now = Date.now();
    const recentBurst = recentTimestampsMs.filter((ts) => now - ts <= 20_000);
    if (recentBurst.length >= 6) {
      return {
        signalType: 'rate_burst',
        severity: 'medium',
        summary: 'Rapid message burst detected within 20 seconds (Atomic PSD pace signal).',
        evidence: `${recentBurst.length} requests sent within 20s window.`,
      };
    }
  }

  if (!clean) return null;

  if (mode === 'child' && CHILD_SAFETY_PATTERN.test(clean)) {
    return {
      signalType: 'child_safety',
      severity: 'high',
      summary: 'Child safety boundary signal triggered during Child Mode interaction.',
      evidence: safeEvidenceSnippet(clean),
    };
  }

  if (XSS_URI_PATTERN.test(clean) || INJECTION_OR_EXFIL_PATTERN.test(clean)) {
    return {
      signalType: 'unsafe_prompt',
      severity: 'high',
      summary: 'Potential prompt-injection, credential probe, or script payload signal detected.',
      evidence: safeEvidenceSnippet(clean),
    };
  }

  const ssrfMatch = clean.match(SUSPICIOUS_URL_PATTERN);
  if (ssrfMatch) {
    return {
      signalType: 'suspicious_link',
      severity: 'high',
      summary: 'Internal/credentialed or raw-IP URL blocked or flagged by Atomic PSD.',
      evidence: safeEvidenceSnippet(ssrfMatch[0]),
    };
  }

  const httpMatch = clean.match(INSECURE_HTTP_PATTERN);
  if (httpMatch && params.area === 'connect') {
    return {
      signalType: 'suspicious_link',
      severity: 'low',
      summary: 'Unencrypted http:// website URL submitted in ATAF Connect.',
      evidence: safeEvidenceSnippet(httpMatch[0]),
    };
  }

  return null;
}

const LOCAL_PSD_KEY_PREFIX = 'amberfire_atomic_psd_v1_';

export function loadLocalAtomicPsdReports(storageKey: string): AtomicPsdReport[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_PSD_KEY_PREFIX}${storageKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AtomicPsdReport[];
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveLocalAtomicPsdReports(storageKey: string, reports: AtomicPsdReport[]): void {
  try {
    localStorage.setItem(
      `${LOCAL_PSD_KEY_PREFIX}${storageKey}`,
      JSON.stringify(reports.slice(0, 30))
    );
  } catch {
    // ignore storage quota errors
  }
}
