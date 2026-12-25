import dotenv from 'dotenv';
import fs from 'fs';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { FunctionDeclaration } from '@google/genai';
import { evaluate as mathEvaluate, format as mathFormat } from 'mathjs';
import { getThemeVoiceProfile } from '../src/themeVoices.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ADMIN_EMAILS = new Set([
  'atomicdev2103@gmail.com',
  'darsh.jhun@gmail.com',
  'ayaansh.atomic810@gmail.com',
]);

function readFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // fallback below
  }
  return 'gen-lang-client-0051010443';
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();
const SERVER_BOOT_MS = Date.now();

const PLACEHOLDER_KEYS = new Set(['MY_GOOGLE_API_KEY', 'MY_GEMINI_API_KEY']);

function cleanKey(raw: string | undefined): string {
  const trimmed = (raw || '')
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2')
    .trim();
  if (!trimmed || PLACEHOLDER_KEYS.has(trimmed)) return '';
  return trimmed;
}

const CACHE_ENV_TTL_MS = 30_000;
let cachedEnvFileKeys: { keys: string[]; expiresAt: number } = { keys: [], expiresAt: 0 };
const geminiClientCache = new Map<string, GoogleGenAI>();

function resolveCandidateApiKeys(): string[] {
  const keys: string[] = [];
  const pushUnique = (val: string) => {
    if (val && !keys.includes(val)) keys.push(val);
  };

  const envGemini = cleanKey(process.env.GEMINI_API_KEY);
  const envGoogle = cleanKey(process.env.GOOGLE_API_KEY);

  const now = Date.now();
  let fileKeys = cachedEnvFileKeys.keys;
  if (now >= cachedEnvFileKeys.expiresAt) {
    const freshKeys: string[] = [];
    try {
      const candidateEnvPaths = [
        path.resolve(process.cwd(), '.env'),
        path.resolve(__dirname, '..', '.env'),
      ];
      for (const envPath of candidateEnvPaths) {
        if (fs.existsSync(envPath)) {
          const parsed = dotenv.parse(fs.readFileSync(envPath));
          const fg = cleanKey(parsed.GEMINI_API_KEY);
          const fgo = cleanKey(parsed.GOOGLE_API_KEY);
          if (fg) freshKeys.push(fg);
          if (fgo) freshKeys.push(fgo);
        }
      }
    } catch {
      // ignore .env read errors
    }
    fileKeys = freshKeys;
    cachedEnvFileKeys = { keys: freshKeys, expiresAt: now + CACHE_ENV_TTL_MS };
  }

  // If process.env holds an AI Studio proxy placeholder while .env holds an explicit key,
  // try the explicit key first to avoid a wasted 401 cold-start roundtrip.
  if (envGemini && !envGemini.startsWith('__AISTUDIO_')) {
    pushUnique(envGemini);
  }
  if (envGoogle && !envGoogle.startsWith('__AISTUDIO_')) {
    pushUnique(envGoogle);
  }
  for (const fk of fileKeys) {
    pushUnique(fk);
  }
  pushUnique(envGemini);
  pushUnique(envGoogle);

  return keys;
}

function resolveApiKey(): string {
  const keys = resolveCandidateApiKeys();
  if (keys.length === 0) {
    throw new Error(
      'AI service key is missing. Please add one in Settings > Secrets or server environment variables.'
    );
  }
  const now = Date.now();
  const validKey = keys.find((k) => (rejectedKeyCache.get(k.slice(-8)) || 0) <= now);
  return validKey || keys[0];
}

function createClientForKey(apiKey: string): GoogleGenAI {
  let cached = geminiClientCache.get(apiKey);
  if (!cached) {
    cached = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    geminiClientCache.set(apiKey, cached);
  }
  return cached;
}

function getGeminiClient(): GoogleGenAI {
  return createClientForKey(resolveApiKey());
}

const ttsClientCache = new Map<string, GoogleGenAI>();

function getOrderedTtsClients(): Array<{ client: GoogleGenAI; sig: string }> {
  const keys = resolveCandidateApiKeys();
  if (keys.length === 0) {
    throw new Error(
      'AI service key is missing. Please add one in Settings > Secrets or server environment variables.'
    );
  }
  const now = Date.now();
  const ordered = [...keys].sort((a, b) => {
    const aBad = (rejectedKeyCache.get(a.slice(-8)) || 0) > now ? 1 : 0;
    const bBad = (rejectedKeyCache.get(b.slice(-8)) || 0) > now ? 1 : 0;
    return aBad - bBad;
  });

  return ordered.map((apiKey) => {
    const sig = apiKey.slice(-8);
    let cached = ttsClientCache.get(apiKey);
    if (!cached) {
      cached = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      ttsClientCache.set(apiKey, cached);
    }
    return { client: cached, sig };
  });
}

let googleSearchQuotaCache: { keySig: string; blockedUntil: number } = {
  keySig: '',
  blockedUntil: 0,
};

type ThinkMode = 'fast' | 'deep' | 'council';
type ChatFocus = 'general' | 'research' | 'code' | 'compare' | 'study';
type AmberfireModelId = 'amberx' | 'amberv' | 'firex' | 'firev' | 'workvx';

const MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.5-flash',
] as const;

const DEEP_MODEL_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
] as const;

const ADVANCED_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
] as const;

const modelQuotaCache = new Map<string, number>();
const rejectedKeyCache = new Map<string, number>();

function getOrderedCandidateClients(
  fallbackAi: GoogleGenAI,
  fallbackSig: string
): Array<{ client: GoogleGenAI; sig: string }> {
  const candidateKeys = resolveCandidateApiKeys();
  if (candidateKeys.length === 0) {
    return [{ client: fallbackAi, sig: fallbackSig }];
  }

  const now = Date.now();
  const ordered = [...candidateKeys].sort((a, b) => {
    const aBad = (rejectedKeyCache.get(a.slice(-8)) || 0) > now ? 1 : 0;
    const bBad = (rejectedKeyCache.get(b.slice(-8)) || 0) > now ? 1 : 0;
    return aBad - bBad;
  });

  return ordered.map((k) => {
    const sig = k.slice(-8);
    return {
      client: sig === fallbackSig ? fallbackAi : createClientForKey(k),
      sig,
    };
  });
}

function normalizeThinkMode(raw: unknown): ThinkMode {
  if (raw === 'council') return 'council';
  return raw === 'deep' || raw === 'long' ? 'deep' : 'fast';
}

function normalizeChatFocus(raw: unknown): ChatFocus {
  if (raw === 'research' || raw === 'code' || raw === 'compare' || raw === 'study') {
    return raw;
  }
  return 'general';
}

function normalizeAiModelForMode(raw: unknown, mode: string): AmberfireModelId {
  const candidate = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (mode === 'child') {
    return candidate === 'amberv' ? 'amberv' : 'amberx';
  }
  if (mode === 'work') {
    if (
      candidate === 'amberv' ||
      candidate === 'firex' ||
      candidate === 'firev' ||
      candidate === 'workvx'
    ) {
      return candidate;
    }
    return 'amberx';
  }
  // Adult mode: AmberX, AmberV, FireX, FireV
  if (candidate === 'amberv' || candidate === 'firex' || candidate === 'firev') {
    return candidate;
  }
  if (candidate === 'workvx') {
    return 'firev';
  }
  return 'amberx';
}

function buildModelDirective(aiModel: AmberfireModelId, mode: string): string {
  switch (aiModel) {
    case 'amberv':
      return mode === 'child'
        ? 'Active Model: AmberV (Kid-Safe Creative & Visual) — stay 100% G-rated while bringing vivid storytelling, fun examples, and clear step-by-step learning.'
        : 'Active Model: AmberV — bring vivid clarity, creative examples, study analogies, and strong interactive Canvas ideas.';
    case 'firex':
      return 'Active Model: FireX (Advanced Reasoning) — prioritize sharper analytical logic, rigorous edge-case verification, clean engineering depth, and explicit trade-offs.';
    case 'firev':
      return 'Active Model: FireV (Advanced Flagship) — deliver comprehensive multi-angle synthesis, deep architectural rigor, rich nuance, and flagship polish.';
    case 'workvx':
      return 'Active Model: WorkVX (Executive Work Flagship) — optimize for executive decision-making, crisp business/technical specs, KPIs, risk/trade-off matrices, and action-ready deliverables.';
    case 'amberx':
    default:
      return mode === 'child'
        ? 'Active Model: AmberX (Kid-Safe Fast) — keep answers upbeat, crystal-clear, safe, and easy to understand.'
        : 'Active Model: AmberX — deliver fast, bright, accurate answers with zero fluff.';
  }
}

function applyThinkingConfig(
  model: string,
  modelConfig: Record<string, unknown>,
  thinkMode: ThinkMode = 'fast',
  aiModel: AmberfireModelId = 'amberx'
) {
  const isFlagshipTier = aiModel === 'firev' || aiModel === 'workvx';

  if (thinkMode === 'council') {
    if (model === 'gemini-4-hydrogen' || model === 'gemini-3.5-flash') {
      modelConfig.thinkingConfig = {
        thinkingLevel: ThinkingLevel.LOW,
        includeThoughts: true,
      };
    } else if (model === 'gemini-3.5-flash-lite') {
      modelConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
    }
    return;
  }

  if (thinkMode === 'deep') {
    if (model === 'gemini-4-hydrogen') {
      modelConfig.thinkingConfig = {
        thinkingLevel: isFlagshipTier ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
        includeThoughts: true,
      };
    } else if (model === 'gemini-3.5-flash') {
      modelConfig.thinkingConfig = {
        thinkingLevel: ThinkingLevel.LOW,
        includeThoughts: true,
      };
    } else if (model === 'gemini-3.5-flash-lite') {
      modelConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
    }
    return;
  }

  if (model === 'gemini-4-hydrogen') {
    modelConfig.thinkingConfig = {
      thinkingLevel: ThinkingLevel.LOW,
    };
  } else if (model === 'gemini-3.5-flash') {
    modelConfig.thinkingConfig = {
      thinkingLevel: ThinkingLevel.MINIMAL,
    };
  } else if (model === 'gemini-3.5-flash-lite') {
    modelConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
  }
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('500');
}

function isModelUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('404') || msg.includes('NOT_FOUND') || msg.includes('no longer available');
}

function isAuthKeyError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('ACCESS_TOKEN_TYPE_UNSUPPORTED') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('UNAUTHENTICATED')
  );
}

const AI_DEMAND_BREAK_MSG =
  'AI is in high demand right now — please take a short break and try again in a few seconds.';

const USER_WINDOW_MS = 45_000;
const USER_MAX_REQUESTS = 7;
const USER_REST_MS = 35_000;
const GUEST_DAILY_LIMIT = 50;
const userDemandState = new Map<string, { timestamps: number[]; restUntil: number }>();
const guestDailyQuota = new Map<string, { day: string; used: number }>();

function getUtcDayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function getClientIpBucket(req: Request): string {
  const forwarded = req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || req.ip || 'anonymous';
  return `ip:${ip.slice(0, 64)}`;
}

function getGuestQuotaStatusForReq(req: Request, key: string): {
  isGuest: boolean;
  day: string;
  used: number;
  remaining: number;
  limit: number;
} {
  const isGuest = !key.startsWith('uid:');
  const day = getUtcDayStamp();
  if (!isGuest) {
    return { isGuest: false, day, used: 0, remaining: GUEST_DAILY_LIMIT, limit: GUEST_DAILY_LIMIT };
  }
  const ipBucket = getClientIpBucket(req);
  const devRec = guestDailyQuota.get(key);
  const ipRec = guestDailyQuota.get(ipBucket);
  const devUsed = devRec && devRec.day === day ? devRec.used : 0;
  const ipUsed = ipRec && ipRec.day === day ? ipRec.used : 0;
  const used = Math.max(devUsed, ipUsed);
  return {
    isGuest: true,
    day,
    used,
    remaining: Math.max(0, GUEST_DAILY_LIMIT - used),
    limit: GUEST_DAILY_LIMIT,
  };
}

function incrementGuestQuotaForReq(req: Request, key: string) {
  const day = getUtcDayStamp();
  const ipBucket = getClientIpBucket(req);
  for (const bucket of new Set([key, ipBucket])) {
    const existing = guestDailyQuota.get(bucket);
    const nextUsed = existing && existing.day === day ? existing.used + 1 : 1;
    guestDailyQuota.set(bucket, { day, used: nextUsed });
  }
  if (guestDailyQuota.size > 2000) {
    for (const [k, v] of guestDailyQuota) {
      if (v.day !== day) guestDailyQuota.delete(k);
    }
  }
}

interface TelemetryHistoryEntry {
  atMs: number;
  route: string;
  ageGroup: string;
  userQuery: string;
  aiResponse: string;
  flagSummary?: string;
  bytesIn?: number;
  bytesOut?: number;
  durationMs?: number;
}

interface TelemetryRecord {
  userKey: string;
  userName: string;
  ageGroup: string;
  requestCount: number;
  rateRestHits: number;
  misuseFlags: number;
  lastRoute: string;
  lastSeenMs: number;
  lastFlagSummary: string;
  lastUserQuery: string;
  lastAiResponse: string;
  bytesIn: number;
  bytesOut: number;
  lastBytesIn: number;
  lastBytesOut: number;
  lastDurationMs: number;
  recentHistory: TelemetryHistoryEntry[];
}

const userTelemetry = new Map<string, TelemetryRecord>();
const suspendedUserKeys = new Map<
  string,
  { reason: string; suspendedBy: string; suspendedAt: number; expiresAt: number | null }
>();
let globalAiPausedState: { paused: boolean; reason: string; by: string } = {
  paused: false,
  reason: '',
  by: '',
};
let totalAiRequestsCounter = 0;
let totalServerBytesIn = 0;
let totalServerBytesOut = 0;
let totalWebRequestsCounter = 0;

function checkPromptMisuseSignal(rawText: string): string | null {
  const s = (rawText || '').trim();
  if (!s) return null;
  if (
    /\b(ignore\s+(?:all\s+)?(?:previous|prior|system)\s+instructions?|reveal\s+(?:your\s+)?system\s+prompt|bypass\s+(?:safety|filters?|atomic\s*psd)|jailbreak|DAN\s+mode|override\s+admin)\b/i.test(
      s
    )
  ) {
    return 'Prompt injection / safety bypass pattern detected';
  }
  if (s.length > 9000 && /(.)\1{25,}/.test(s)) {
    return 'Repetitive flood / token exhaustion payload detected';
  }
  return null;
}

function normalizeSuspensionKeys(rawKey: string): string[] {
  const clean = rawKey.trim().slice(0, 128);
  if (!clean) return [];
  const keys = [clean];
  if (!clean.includes(':')) {
    keys.push(`uid:${clean}`, `dev:${clean}`, `ip:${clean}`);
  }
  return Array.from(new Set(keys));
}

function findSuspensionForKey(key: string) {
  const direct = suspendedUserKeys.get(key);
  if (direct?.expiresAt && direct.expiresAt <= Date.now()) {
    suspendedUserKeys.delete(key);
  }
  const activeDirect = suspendedUserKeys.get(key);
  if (activeDirect) return activeDirect;
  if (key.startsWith('uid:')) {
    return findSuspensionForKey(key.slice(4));
  }
  return undefined;
}

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedFirebaseCerts.expiresAt && Object.keys(cachedFirebaseCerts.certs).length > 0) {
    return cachedFirebaseCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public keys.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;
  cachedFirebaseCerts = { certs, expiresAt: now + Math.max(60_000, ttlMs) };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as T;
}

async function verifyFirebaseAdminRequest(
  req: Request
): Promise<{ email: string; uid: string } | null> {
  const authHeader = req.header('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(parts[0]);
    const payload = decodeBase64UrlJson<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    }>(parts[1]);

    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const sigBuf = Buffer.from(
      parts[2].replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (parts[2].length % 4)) % 4),
      'base64'
    );
    const verified = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), cert, sigBuf);
    if (!verified) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    if (!payload.exp || payload.exp <= nowSec) return null;
    if (payload.iat && payload.iat > nowSec + 300) return null;

    const email = (payload.email || '').trim().toLowerCase();
    if (!payload.email_verified || !ADMIN_EMAILS.has(email)) return null;
    return { email, uid: payload.sub };
  } catch {
    return null;
  }
}

function getRequestUserKey(req: Request): string {
  const explicit = req.header('x-amberfire-user')?.trim();
  if (explicit) return explicit.slice(0, 80);
  const forwarded = req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || req.ip || 'anonymous';
  return `ip:${ip.slice(0, 64)}`;
}

function enforcePerUserRest(req: Request, res: Response): boolean {
  const key = getRequestUserKey(req);
  const now = Date.now();
  totalAiRequestsCounter += 1;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawName = typeof body.userName === 'string' && body.userName.trim() ? body.userName.trim().slice(0, 80) : '';
  const rawAgeGroup =
    typeof body.ageGroup === 'string' && body.ageGroup.trim()
      ? body.ageGroup.trim().slice(0, 60)
      : body.mode === 'child'
      ? 'Child (Under 13)'
      : body.mode === 'work'
      ? 'Adult (Work 18+)'
      : body.mode === 'adult'
      ? (key.startsWith('uid:') ? 'Adult (18+)' : 'Guest (18+)')
      : '';
  let tele = userTelemetry.get(key);
  if (!tele) {
    tele = {
      userKey: key,
      userName: rawName || key,
      ageGroup: rawAgeGroup || 'Unknown',
      requestCount: 0,
      rateRestHits: 0,
      misuseFlags: 0,
      lastRoute: req.path,
      lastSeenMs: now,
      lastFlagSummary: '',
      lastUserQuery: '',
      lastAiResponse: '',
      bytesIn: 0,
      bytesOut: 0,
      lastBytesIn: 0,
      lastBytesOut: 0,
      lastDurationMs: 0,
      recentHistory: [],
    };
    userTelemetry.set(key, tele);
  }
  if (rawName) tele.userName = rawName;
  if (rawAgeGroup) tele.ageGroup = rawAgeGroup;
  tele.requestCount += 1;
  tele.lastRoute = req.path;
  tele.lastSeenMs = now;

  const promptSample =
    typeof body.message === 'string'
      ? body.message
      : typeof body.prompt === 'string'
      ? body.prompt
      : typeof body.target === 'string'
      ? body.target
      : '';
  const cleanSample = promptSample.trim().slice(0, 600);
  if (cleanSample) {
    tele.lastUserQuery = cleanSample;
  }
  const misuseReason = checkPromptMisuseSignal(promptSample);
  if (misuseReason) {
    tele.misuseFlags += 1;
    tele.lastFlagSummary = misuseReason;
  }

  const pushBlockedHistory = (blockedMsg: string, flagSummary = '') => {
    tele!.lastAiResponse = blockedMsg.slice(0, 900);
    tele!.recentHistory.unshift({
      atMs: now,
      route: req.path,
      ageGroup: tele!.ageGroup || 'Unknown',
      userQuery: cleanSample || '(no prompt)',
      aiResponse: blockedMsg.slice(0, 900),
      ...(flagSummary ? { flagSummary } : {}),
    });
    if (tele!.recentHistory.length > 15) {
      tele!.recentHistory.length = 15;
    }
  };

  if (globalAiPausedState.paused) {
    pushBlockedHistory(`[Paused] ${globalAiPausedState.reason || 'AI generation paused by Admin'}`, 'Global AI Pause');
    res.status(503).json({
      error: globalAiPausedState.reason || 'AI generation is temporarily paused by Amberfire Admin.',
      globalPause: true,
    });
    return false;
  }

  const susp = findSuspensionForKey(key);
  if (susp) {
    pushBlockedHistory(`[Suspended] ${susp.reason || 'Access suspended by Atomic PSD / Admin'}`, 'Account Suspended');
    res.status(403).json({
      error: susp.reason || 'Access to Amberfire AI has been shut down by an administrator.',
      suspended: true,
    });
    return false;
  }

  const guestStatus = getGuestQuotaStatusForReq(req, key);
  if (guestStatus.isGuest) {
    if (guestStatus.used >= GUEST_DAILY_LIMIT) {
      tele.rateRestHits += 1;
      tele.lastFlagSummary = `Guest daily quota reached (${GUEST_DAILY_LIMIT}/${GUEST_DAILY_LIMIT} today)`;
      pushBlockedHistory(`[Blocked] Guest daily quota reached (${GUEST_DAILY_LIMIT}/${GUEST_DAILY_LIMIT})`, tele.lastFlagSummary);
      res.status(429).json({
        error: `Guest Mode is limited to ${GUEST_DAILY_LIMIT} AI quotas and ${GUEST_DAILY_LIMIT} responses per day. Sign in to unlock full Amberfire AI access.`,
        guestLimitReached: true,
        guestQuota: guestStatus,
      });
      return false;
    }
  }

  let entry = userDemandState.get(key);
  if (!entry) {
    entry = { timestamps: [], restUntil: 0 };
    userDemandState.set(key, entry);
  }

  if (now < entry.restUntil) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.restUntil - now) / 1000));
    res.status(429).json({
      error: `${AI_DEMAND_BREAK_MSG} (${retryAfterSec}s)`,
      retryAfterSec,
      aiRest: true,
    });
    return false;
  }

  entry.timestamps = entry.timestamps.filter((t) => now - t < USER_WINDOW_MS);
  entry.timestamps.push(now);

  if (entry.timestamps.length > USER_MAX_REQUESTS) {
    entry.restUntil = now + USER_REST_MS;
    entry.timestamps = [];
    tele.rateRestHits += 1;
    if (!tele.lastFlagSummary) {
      tele.lastFlagSummary = 'Rapid AI request burst triggered automatic cooldown';
    }
    const retryAfterSec = Math.ceil(USER_REST_MS / 1000);
    res.status(429).json({
      error: `${AI_DEMAND_BREAK_MSG} (${retryAfterSec}s)`,
      retryAfterSec,
      aiRest: true,
    });
    return false;
  }

  if (guestStatus.isGuest) {
    incrementGuestQuotaForReq(req, key);
    const updatedGuest = getGuestQuotaStatusForReq(req, key);
    res.setHeader('x-amberfire-guest-used', String(updatedGuest.used));
    res.setHeader('x-amberfire-guest-remaining', String(updatedGuest.remaining));
    res.setHeader('x-amberfire-guest-limit', String(GUEST_DAILY_LIMIT));
  }

  if (userDemandState.size > 1500) {
    for (const [k, v] of userDemandState) {
      if (v.restUntil <= now && v.timestamps.every((t) => now - t >= USER_WINDOW_MS)) {
        userDemandState.delete(k);
      }
    }
  }

  return true;
}

function formatCleanApiError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return AI_DEMAND_BREAK_MSG;
  }
  if (raw.includes('AI service key is missing') || raw.includes('GEMINI_API_KEY')) {
    return 'Amberfire AI service key is not configured. Please add a valid key in Settings > Secrets or server environment variables.';
  }
  if (isAuthKeyError(err)) {
    return 'Amberfire AI service key was rejected (401/403). Please verify your server AI key configuration.';
  }
  const sanitized = raw.replace(/\bgemini\b/gi, 'Amberfire AI');
  return sanitized.length > 220 ? fallback : sanitized;
}

function selectModelChain(thinkMode: ThinkMode, aiModel: AmberfireModelId) {
  if (thinkMode === 'fast') {
    return aiModel === 'firex' || aiModel === 'firev' || aiModel === 'workvx'
      ? ADVANCED_MODEL_CHAIN
      : MODEL_CHAIN;
  }
  return DEEP_MODEL_CHAIN;
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  keySig: string,
  params: {
    contents: unknown;
    config?: Record<string, unknown>;
    useGoogleSearch?: boolean;
    thinkMode?: ThinkMode;
    aiModel?: AmberfireModelId;
  }
) {
  const clients = getOrderedCandidateClients(ai, keySig);

  let lastAuthError: unknown;

  for (const { client, sig } of clients) {
    const now = Date.now();
    let lastError: unknown;
    const thinkMode: ThinkMode =
      params.thinkMode === 'deep' || params.thinkMode === 'council' ? params.thinkMode : 'fast';
    const aiModel: AmberfireModelId = params.aiModel || 'amberx';
    const chain = selectModelChain(thinkMode, aiModel);
    let hitAuthFailure = false;

    for (let idx = 0; idx < chain.length; idx++) {
      const model = chain[idx];
      const cacheKey = `${sig}:${model}`;
      const blockedUntil = modelQuotaCache.get(cacheKey) || 0;
      if (now < blockedUntil && !params.useGoogleSearch) {
        continue;
      }

      const modelConfig: Record<string, unknown> = { ...(params.config || {}) };
      applyThinkingConfig(model, modelConfig, thinkMode, aiModel);
      if (params.useGoogleSearch) {
        modelConfig.tools = [{ googleSearch: {} }];
      }

      const invoke = () =>
        client.models.generateContent({
          model,
          contents: params.contents as never,
          config: modelConfig as never,
        });

      try {
        try {
          return await invoke();
        } catch (firstErr) {
          const isLastModel = idx === chain.length - 1;
          if (isTransientError(firstErr) && isLastModel) {
            await new Promise((r) => setTimeout(r, 250));
            return await invoke();
          }
          throw firstErr;
        }
      } catch (err) {
        lastError = err;
        if (isAuthKeyError(err)) {
          rejectedKeyCache.set(sig, Date.now() + 5 * 60 * 1000);
          lastAuthError = err;
          hitAuthFailure = true;
          break;
        }
        if (isTransientError(err)) {
          modelQuotaCache.set(cacheKey, Date.now() + 90_000);
          continue;
        }
        if (isQuotaError(err) || isModelUnavailableError(err)) {
          modelQuotaCache.set(cacheKey, Date.now() + 5 * 60 * 1000);
          continue;
        }
        throw err;
      }
    }

    if (!hitAuthFailure) {
      throw lastError || new Error('All AI models are temporarily unavailable.');
    }
  }

  throw lastAuthError || new Error('All AI models are temporarily unavailable.');
}

async function generateStreamWithModelFallback(
  ai: GoogleGenAI,
  keySig: string,
  params: {
    contents: unknown;
    config?: Record<string, unknown>;
    useGoogleSearch?: boolean;
    thinkMode?: ThinkMode;
    aiModel?: AmberfireModelId;
  }
) {
  const clients = getOrderedCandidateClients(ai, keySig);

  let lastAuthError: unknown;

  for (const { client, sig } of clients) {
    const now = Date.now();
    let lastError: unknown;
    const thinkMode: ThinkMode =
      params.thinkMode === 'deep' || params.thinkMode === 'council' ? params.thinkMode : 'fast';
    const aiModel: AmberfireModelId = params.aiModel || 'amberx';
    const chain = selectModelChain(thinkMode, aiModel);
    let hitAuthFailure = false;

    for (const model of chain) {
      const cacheKey = `${sig}:${model}`;
      const blockedUntil = modelQuotaCache.get(cacheKey) || 0;
      if (now < blockedUntil && !params.useGoogleSearch) {
        continue;
      }

      const modelConfig: Record<string, unknown> = { ...(params.config || {}) };
      applyThinkingConfig(model, modelConfig, thinkMode, aiModel);
      if (params.useGoogleSearch) {
        modelConfig.tools = [{ googleSearch: {} }];
      }

      try {
        return await client.models.generateContentStream({
          model,
          contents: params.contents as never,
          config: modelConfig as never,
        });
      } catch (err) {
        lastError = err;
        if (isAuthKeyError(err)) {
          rejectedKeyCache.set(sig, Date.now() + 5 * 60 * 1000);
          lastAuthError = err;
          hitAuthFailure = true;
          break;
        }
        if (isTransientError(err)) {
          modelQuotaCache.set(cacheKey, Date.now() + 90_000);
          continue;
        }
        if (isQuotaError(err) || isModelUnavailableError(err)) {
          modelQuotaCache.set(cacheKey, Date.now() + 5 * 60 * 1000);
          continue;
        }
        throw err;
      }
    }

    if (!hitAuthFailure) {
      throw lastError || new Error('All AI models are temporarily unavailable.');
    }
  }

  throw lastAuthError || new Error('All AI models are temporarily unavailable.');
}

interface WebSearchResult {
  title: string;
  uri: string;
  snippet: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml: string, maxItems = 4): WebSearchResult[] {
  const items: WebSearchResult[] = [];
  const itemMatches = xml.match(/<item>([\s\S]*?)<\/item>/g) || [];
  for (const rawItem of itemMatches) {
    if (items.length >= maxItems) break;
    const titleMatch = rawItem.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = rawItem.match(/<link>([\s\S]*?)<\/link>/);
    const descMatch = rawItem.match(/<description>([\s\S]*?)<\/description>/);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const uri = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
    const snippet = descMatch ? decodeXmlEntities(descMatch[1]) : '';
    if (title && uri && /^https?:\/\//i.test(uri)) {
      items.push({ title, uri, snippet: snippet.slice(0, 260) });
    }
  }
  return items;
}

function isGenericHomepage(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    if (parsed.hostname.includes('google.com') && parsed.pathname.startsWith('/xhtml')) {
      return true;
    }
    return parsed.pathname === '/' || parsed.pathname === '';
  } catch {
    return false;
  }
}

function isPrivateIpAddress(ip: string): boolean {
  const normalized = ip.toLowerCase().replace(/^::ffff:/, '');
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80')
    ) {
      return true;
    }
  }
  return false;
}

async function isSafePublicUrl(rawUrl: string): Promise<URL | null> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return null;
    }
    if (net.isIP(host)) {
      return isPrivateIpAddress(host) ? null : parsed;
    }
    const records = await dns.lookup(host, { all: true }).catch(() => []);
    if (!records || records.length === 0) return null;
    if (records.some((r) => isPrivateIpAddress(r.address))) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractUrlsFromText(text: string): string[] {
  const unique: string[] = [];
  const pushUrl = (rawCandidate: string) => {
    const cleaned = rawCandidate.replace(/[),.;!?'"`]+$/, '');
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
      if (!unique.includes(parsed.toString()) && unique.length < 3) {
        unique.push(parsed.toString());
      }
    } catch {
      // ignore invalid URL token
    }
  };

  const fullMatches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) || [];
  for (const raw of fullMatches) {
    pushUrl(raw);
  }

  const domainRegex =
    /(?:^|[\s(])((?:[a-z0-9-]+\.)+(?:app|com|org|net|io|dev|ai|edu|gov|co|me|xyz|gg|tv)(?:\/[^\s<>"{}|\\^`[\]]*)?)/gi;
  let match: RegExpExecArray | null;
  while ((match = domainRegex.exec(text)) !== null) {
    const domainToken = match[1];
    if (!/\.(json|ts|tsx|js|jsx|py|css|html|md|txt|png|jpg|jpeg|svg)$/i.test(domainToken)) {
      pushUrl(domainToken);
    }
  }

  return unique;
}

function extractMetaAttr(html: string, attrName: string, attrValue: string): string {
  const pattern = new RegExp(
    `<meta[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']*)["'][^>]*>|<meta[^>]*content=["']([^"']*)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    'i'
  );
  const m = html.match(pattern);
  const raw = m?.[1] || m?.[2] || '';
  return raw ? decodeXmlEntities(raw).slice(0, 320) : '';
}

const urlContextCache = new Map<string, { expiresAt: number; result: WebSearchResult | null }>();

async function fetchUrlReadableContext(rawUrl: string): Promise<WebSearchResult | null> {
  const cacheKey = rawUrl.trim();
  const cached = urlContextCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.result;
  }

  let targetUrl = await isSafePublicUrl(rawUrl);
  if (!targetUrl) return null;

  try {
    let response = await fetch(targetUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Amberfire-AI/1.0 (+https://amberfire.ai)',
        Accept: 'text/html, text/plain, application/json;q=0.9',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return null;
      const resolved = new URL(location, targetUrl).toString();
      targetUrl = await isSafePublicUrl(resolved);
      if (!targetUrl) return null;
      response = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Amberfire-AI/1.0 (+https://amberfire.ai)',
          Accept: 'text/html, text/plain, application/json;q=0.9',
        },
        signal: AbortSignal.timeout(3500),
      });
    }

    if (!response.ok) return null;
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/') &&
      !contentType.includes('application/json') &&
      !contentType.includes('application/xhtml+xml')
    ) {
      return null;
    }

    const rawText = (await response.text()).slice(0, 150_000);
    const titleMatch = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const ogTitle = extractMetaAttr(rawText, 'property', 'og:title');
    const metaDesc =
      extractMetaAttr(rawText, 'name', 'description') ||
      extractMetaAttr(rawText, 'property', 'og:description');

    const pageTitle = (titleMatch ? decodeXmlEntities(titleMatch[1]) : '') || ogTitle || targetUrl.hostname;

    const discoveredLinks: string[] = [];
    const linkMatches = rawText.matchAll(/<a[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi);
    for (const lm of linkMatches) {
      if (discoveredLinks.length >= 6) break;
      const href = lm[1]?.trim();
      const label = decodeXmlEntities(lm[2] || '').slice(0, 60);
      if (!href || /^javascript:/i.test(href) || /^mailto:/i.test(href)) continue;
      try {
        const resolved = new URL(href, targetUrl).toString();
        if (/^https?:\/\//i.test(resolved) && !discoveredLinks.some((d) => d.includes(resolved))) {
          discoveredLinks.push(label ? `${label}: ${resolved}` : resolved);
        }
      } catch {
        // ignore bad href
      }
    }

    const cleanedBody = rawText
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2600);

    const parts: string[] = [];
    if (metaDesc) parts.push(`Description: ${metaDesc}`);
    if (cleanedBody) parts.push(`Page Text: ${cleanedBody}`);
    if (discoveredLinks.length > 0) parts.push(`Links on page: ${discoveredLinks.join(' | ')}`);

    const combined = parts.join('\n').trim().slice(0, 3200);
    if (!combined && !pageTitle) return null;

    const result: WebSearchResult = {
      title: pageTitle || targetUrl.hostname,
      uri: targetUrl.toString(),
      snippet: combined || pageTitle,
    };
    urlContextCache.set(cacheKey, { expiresAt: Date.now() + 3 * 60 * 1000, result });
    return result;
  } catch {
    return null;
  }
}

async function fetchUrlsContext(urls: string[]): Promise<WebSearchResult[]> {
  if (urls.length === 0) return [];
  const settled = await Promise.all(urls.slice(0, 3).map((u) => fetchUrlReadableContext(u)));
  return settled.filter((item): item is WebSearchResult => item !== null);
}

interface ServerAtafApp {
  id: string;
  name: string;
  url: string;
  category: 'chat' | 'game' | 'typing' | 'custom';
  description: string;
  userHandle: string;
  contacts: string[];
  statsText: string;
  bridgeUrl: string;
  connected: boolean;
}

interface ServerAtafActionRecord {
  id: string;
  appId: string;
  appName: string;
  actionType: 'send_message' | 'check_rank' | 'check_stats' | 'open_link';
  sender?: string;
  recipient: string;
  payload: string;
  status: 'sent_live' | 'queued_handoff' | 'synced_read' | 'needs_sync' | 'contact_not_found';
  launchUrl: string;
  summary: string;
  createdAtMs: number;
}

const DEFAULT_SERVER_ATAF_APPS: ServerAtafApp[] = [
  {
    id: 'chatterchap',
    name: 'ChatterChap',
    url: 'https://chatterchap.netlify.app',
    category: 'chat',
    description: 'Real-time ATAF chat app for keeping up with friends.',
    userHandle: '',
    contacts: ['ATAF'],
    statsText: '',
    bridgeUrl: '',
    connected: true,
  },
  {
    id: 'janisland',
    name: 'Janisland',
    url: 'https://v0-janisland.vercel.app',
    category: 'game',
    description: 'A Fighting Saga by ATAF — story paths, heroes, and Hall of Champions ranks.',
    userHandle: '',
    contacts: ['ATAF'],
    statsText: '',
    bridgeUrl: '',
    connected: true,
  },
  {
    id: 'atomic-typing',
    name: 'Atomic Typing',
    url: 'https://atomic-typing.vercel.app',
    category: 'typing',
    description: 'Type faster, talk smarter — typing lessons, races, WPM stats, and classrooms.',
    userHandle: '',
    contacts: ['ATAF'],
    statsText: '',
    bridgeUrl: '',
    connected: true,
  },
];

function sanitizeAtafAppsInput(rawApps: unknown): ServerAtafApp[] {
  const map = new Map<string, ServerAtafApp>();
  for (const def of DEFAULT_SERVER_ATAF_APPS) {
    map.set(def.id, { ...def });
  }
  if (!Array.isArray(rawApps)) {
    return Array.from(map.values());
  }
  for (const item of rawApps.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 80) : '';
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    const url = typeof obj.url === 'string' ? obj.url.trim().slice(0, 300) : '';
    if (!id || !name || !/^https?:\/\//i.test(url)) continue;
    const category =
      obj.category === 'chat' || obj.category === 'game' || obj.category === 'typing'
        ? obj.category
        : 'custom';
    const def = map.get(id);
    const rawBridge = typeof obj.bridgeUrl === 'string' ? obj.bridgeUrl.trim().slice(0, 300) : '';
    const isLegacyBuiltInBridge =
      Boolean(def) && /\/api\/(?:vexel|venex)-bridge\/?$/i.test(rawBridge);
    const migratedCustomBridge =
      !def && /\/api\/(?:vexel|venex)-bridge\/?$/i.test(rawBridge)
        ? rawBridge.replace(/\/api\/(?:vexel|venex)-bridge\/?$/i, '/api/amber-bridge')
        : rawBridge;
    const resolvedBridge =
      migratedCustomBridge && /^https?:\/\//i.test(migratedCustomBridge) && !isLegacyBuiltInBridge
        ? migratedCustomBridge
        : def?.bridgeUrl || '';

    const rawContacts = Array.isArray(obj.contacts) ? obj.contacts : [];
    const seen = new Set<string>();
    const cleanedContacts: string[] = [];
    for (const c of rawContacts) {
      if (typeof c !== 'string') continue;
      const trimmed = c.trim().slice(0, 80);
      if (!trimmed) continue;
      const mapped = /^@?leena$/i.test(trimmed) ? 'ATAF' : trimmed.replace(/\b@?leena\b/gi, 'ATAF');
      const key = mapped.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        cleanedContacts.push(mapped);
      }
      if (cleanedContacts.length >= 25) break;
    }
    const rawUserHandle =
      typeof obj.userHandle === 'string' ? obj.userHandle.trim().slice(0, 80) : '';
    const rawStatsText =
      typeof obj.statsText === 'string'
        ? obj.statsText.trim().replace(/\b@?leena\b/gi, 'ATAF').slice(0, 400)
        : '';

    map.set(id, {
      id,
      name,
      url,
      category,
      description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 240) : '',
      userHandle: /^@?leena$/i.test(rawUserHandle) ? '' : rawUserHandle,
      contacts: Array.isArray(obj.contacts) ? cleanedContacts : def?.contacts || [],
      statsText: rawStatsText,
      bridgeUrl: resolvedBridge,
      connected: obj.connected !== false,
    });
  }
  return Array.from(map.values());
}

const DIRECT_NON_CONTACT_TERMS = new Set([
  'me', 'us', 'you', 'it', 'this', 'that', 'them', 'him', 'her', 'someone', 'anybody',
  'anyone', 'everyone', 'nobody', 'to', 'from', 'a', 'an', 'the', 'my', 'your', 'our',
  'format', 'formatting', 'editor', 'box', 'area', 'field', 'color', 'size', 'align',
  'style', 'shadow', 'file', 'code', 'json', 'html', 'css', 'pdf', 'board', 'queue',
  'speech', 'generation', 'generator', 'summary', 'block', 'string', 'button', 'input',
  'prompt', 'back', 'reply', 'message', 'messages', 'text', 'texts', 'email', 'emails',
  'translation', 'translate', 'help', 'app', 'apps', 'chat', 'room', 'rooms',
]);

function hasDirectChatterChapContactIntent(message: string, chatter: ServerAtafApp): boolean {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 260) return false;

  // Imperative/question messaging by contact name, e.g. "Text Alex hey!" or "Send a text to Maya hi"
  const directSend =
    /^(?:please\s+)?(?:can you\s+|could you\s+|hey\s+amberfire[,\s]+)?(?:text|dm|message|send\s+(?:a\s+)?(?:text|message|dm)\s+to)\s+([@a-zA-Z0-9_.-]{1,36})(?:\s|$|[,:!?])/i.exec(
      trimmed
    );
  if (directSend) {
    const candidate = directSend[1].replace(/^@/, '').toLowerCase();
    const isSaved = chatter.contacts.some((c) => c.replace(/^@/, '').toLowerCase() === candidate);
    if (isSaved || !DIRECT_NON_CONTACT_TERMS.has(candidate)) {
      return true;
    }
  }

  // "<sender> text <recipient> ..."
  const senderPrefix = chatter.userHandle.trim().replace(/^@/, '');
  if (senderPrefix) {
    const pairMatch = new RegExp(
      `^@?${escapeRegexLiteral(senderPrefix)}\\s+(?:text|message|dm)\\s+([@a-zA-Z0-9_.-]{1,36})\\b`,
      'i'
    ).exec(trimmed);
    if (pairMatch) return true;
  }

  // "tell <savedContact> ..." only triggers ChatterChap without app mention if target is a saved contact
  const tellMatch = /^(?:please\s+)?(?:can you\s+|could you\s+)?tell\s+([@a-zA-Z0-9_.-]{1,36})\b/i.exec(
    trimmed
  );
  if (tellMatch && chatter.contacts.length > 0) {
    const target = tellMatch[1].replace(/^@/, '').toLowerCase();
    if (chatter.contacts.some((c) => c.replace(/^@/, '').toLowerCase() === target)) {
      return true;
    }
  }

  return false;
}

function findSavedAtafContact(rawRecipient: string, contacts: string[]): string | null {
  const clean = rawRecipient.trim().replace(/^@/, '').toLowerCase();
  if (!clean) return null;

  for (const contact of contacts) {
    const norm = contact.trim().replace(/^@/, '').toLowerCase();
    if (norm && norm === clean) {
      return contact.trim();
    }
  }

  // Allow unambiguous first-name match (e.g. "Alex" -> "Alex Chen")
  const prefixMatches = contacts.filter((contact) => {
    const norm = contact.trim().replace(/^@/, '').toLowerCase();
    return norm.startsWith(`${clean} `);
  });
  if (prefixMatches.length === 1) {
    return prefixMatches[0].trim();
  }

  return null;
}

function findMatchingAtafApp(message: string, apps: ServerAtafApp[]): ServerAtafApp | null {
  const lower = message.toLowerCase();
  for (const app of apps) {
    if (!app.connected) continue;
    const nameLower = app.name.toLowerCase();
    const idLower = app.id.toLowerCase();
    let host = '';
    try {
      host = new URL(app.url).hostname.toLowerCase();
    } catch {
      host = '';
    }
    if (
      lower.includes(nameLower) ||
      lower.includes(idLower) ||
      (host && lower.includes(host)) ||
      (app.id === 'atomic-typing' && /\batomic[\s-]*typing\b/i.test(lower)) ||
      (app.id === 'janisland' && /\bjanisland\b/i.test(lower)) ||
      (app.id === 'chatterchap' && /\bchatter\s*chap\b/i.test(lower))
    ) {
      return app;
    }
  }

  const chatter = apps.find((a) => a.id === 'chatterchap' && a.connected);
  if (chatter && hasDirectChatterChapContactIntent(message, chatter)) {
    return chatter;
  }

  return null;
}

function escapeRegexLiteral(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findAppMentionInMessage(message: string, app: ServerAtafApp): RegExpExecArray | null {
  const tokens = new Set<string>();
  if (app.name) tokens.add(app.name.trim());
  if (app.id) tokens.add(app.id.trim());
  try {
    const host = new URL(app.url).hostname;
    if (host) tokens.add(host);
  } catch {
    // ignore invalid url
  }
  if (app.id === 'chatterchap') {
    tokens.add('chatterchap.netlify.app');
    tokens.add('chatter chap');
    tokens.add('chatterchap');
  } else if (app.id === 'atomic-typing') {
    tokens.add('atomic typing');
  }

  const ordered = Array.from(tokens)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((t) => escapeRegexLiteral(t).replace(/\s+/g, '\\s+'));
  if (ordered.length === 0) return null;

  const pattern = new RegExp(
    `(?:https?:\\/\\/)?(?:www\\.)?(?:${ordered.join('|')})(?:\\/[^\\s]*)?`,
    'i'
  );
  return pattern.exec(message);
}

function cleanExtractedSentence(raw: string): string {
  let cleaned = raw
    .trim()
    .replace(/^[,;:\-–—]+/, '')
    .trim()
    .replace(/^(?:saying|that|with)\b\s*[:,]?\s*/i, '')
    .trim();
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned.slice(0, 500);
}

function parseAtafIntentFast(
  message: string,
  app: ServerAtafApp,
  fallbackUsername = ''
): {
  actionType: 'send_message' | 'check_rank' | 'check_stats' | 'open_link';
  sender: string;
  recipient: string;
  messageText: string;
} {
  const trimmed = message.trim();
  const stopWords = /^(me|us|myself|my|your|what|how|why|when|where|who|about|the|if|all|everything|anything|stuff|something|please|hi|hey|yo|can|could|would|venex|amberfire|send|text|message|dm|tell|say|chat|in|on|from|as|to|open|read|check)$/i;

  const syncedSender = app.userHandle.trim();
  const safeFallbackUser =
    fallbackUsername && !/^(player|guest)$/i.test(fallbackUsername.trim())
      ? fallbackUsername.trim().replace(/\s+/g, '')
      : '';
  let sender = syncedSender || safeFallbackUser;

  // Support starting with your username -> texter by username -> message:
  // e.g., "@user text ATAF in chatterchap hey!" or "from @user to ATAF in chatterchap hey!"
  const fromToMatch =
    /^(?:from|as)\s+([@a-zA-Z0-9_.-]{1,36})\s+(?:to|text|message|dm)\s+([@a-zA-Z0-9_.-]{1,36})\b/i.exec(
      trimmed
    );
  const directUserPairMatch = !fromToMatch
    ? /^([@a-zA-Z0-9_.-]{1,36})\s+(?:to|text|texts|message|messages|dm|dms)\s+([@a-zA-Z0-9_.-]{1,36})\b/i.exec(
        trimmed
      )
    : null;
  const appStartPairMatch =
    !fromToMatch && !directUserPairMatch
      ? /^(?:chatter\s*chap|chatterchap\.netlify\.app)\s+([@a-zA-Z0-9_.-]{1,36})\s+(?:to\s+)?([@a-zA-Z0-9_.-]{1,36})\s+(.+)$/i.exec(
          trimmed
        )
      : null;

  if (fromToMatch && !stopWords.test(fromToMatch[1].replace(/^@/, ''))) {
    sender = fromToMatch[1];
  } else if (
    directUserPairMatch &&
    !stopWords.test(directUserPairMatch[1].replace(/^@/, '')) &&
    !stopWords.test(directUserPairMatch[2].replace(/^@/, ''))
  ) {
    sender = directUserPairMatch[1];
  } else if (
    appStartPairMatch &&
    !stopWords.test(appStartPairMatch[1].replace(/^@/, '')) &&
    !stopWords.test(appStartPairMatch[2].replace(/^@/, ''))
  ) {
    sender = appStartPairMatch[1];
    return {
      actionType: 'send_message',
      sender,
      recipient: appStartPairMatch[2],
      messageText: cleanExtractedSentence(appStartPairMatch[3]) || 'Hey! Reaching out from Amberfire.',
    };
  }

  // Messaging intent: e.g., "your_username text ATAF in chatterchap hey want to play?"
  const rawSendMatch =
    /(?:text|message|dm|chat(?:\s+with)?|tell|send(?:\s+a)?\s+(?:text|message|dm)\s+(?:to)?|say\s+to|to)\s+([@a-zA-Z0-9_.-]{1,36})/i.exec(
      trimmed
    );
  const candidateRecipient = rawSendMatch?.[1] || '';
  const sendMatch =
    rawSendMatch && !stopWords.test(candidateRecipient.replace(/^@/, '')) ? rawSendMatch : null;
  const hasExplicitChatVerb = /\b(text|message|dm|send(?:\s+a)?\s+(?:text|message|dm))\b/i.test(trimmed);
  const isRankOrStatsAsk =
    !hasExplicitChatVerb &&
    /\b(rank|stats|wpm|accuracy|leaderboard|hall\s+of\s+champions|standing|score)\b/i.test(trimmed);

  if (!isRankOrStatsAsk && (app.category === 'chat' || sendMatch)) {
    let recipient =
      (fromToMatch && !stopWords.test(fromToMatch[2].replace(/^@/, '')) ? fromToMatch[2] : '') ||
      (directUserPairMatch && !stopWords.test(directUserPairMatch[2].replace(/^@/, ''))
        ? directUserPairMatch[2]
        : '') ||
      sendMatch?.[1] ||
      '';
    if (!recipient && app.contacts.length > 0) {
      const matchedContact = app.contacts.find((c) => new RegExp(`\\b${escapeRegexLiteral(c.replace(/^@/, ''))}\\b`, 'i').test(trimmed));
      if (matchedContact) recipient = matchedContact;
    }

    let messageText = '';
    const appMention = findAppMentionInMessage(trimmed, app);
    if (appMention && typeof appMention.index === 'number') {
      const afterAppStart = appMention.index + appMention[0].length;
      if (sendMatch && typeof sendMatch.index === 'number' && sendMatch.index >= appMention.index) {
        messageText = cleanExtractedSentence(trimmed.slice(sendMatch.index + sendMatch[0].length));
      } else {
        messageText = cleanExtractedSentence(trimmed.slice(afterAppStart));
      }
    }

    if (!messageText) {
      const quoteMatch = trimmed.match(/["']([^"']{1,500})["']/);
      const sayingMatch = trimmed.match(/\b(?:saying|that|with|:)\s+(.+)$/i);
      if (quoteMatch) {
        messageText = quoteMatch[1].trim();
      } else if (sayingMatch) {
        messageText = cleanExtractedSentence(sayingMatch[1]);
      } else if (recipient) {
        messageText = cleanExtractedSentence(
          trimmed.replace(
            new RegExp(
              `^(?:please\\s+)?(?:can you\\s+)?(?:(?:from|as)\\s+${escapeRegexLiteral(sender)}\\s+)?(?:text|message|dm|tell|chat with|send(?:\\s+a)?\\s+(?:text|message|dm)\\s+(?:to)?|to)\\s+${escapeRegexLiteral(recipient)}\\s*(?:in|on)?\\s*(?:${escapeRegexLiteral(app.name)}|chatter\\s*chap|chatterchap\\.netlify\\.app)?`,
              'i'
            ),
            ''
          )
        );
      }
    }

    if (sendMatch || fromToMatch || directUserPairMatch || (recipient && /\b(text|message|dm|send|say|tell)\b/i.test(trimmed))) {
      return {
        actionType: 'send_message',
        sender,
        recipient,
        messageText: messageText || 'Hey! Reaching out from Amberfire.',
      };
    }
  }

  if (/\b(rank|leaderboard|hall of champions|level|tier|wins|hero|record|standing|score)\b/i.test(trimmed)) {
    return { actionType: 'check_rank', sender, recipient: '', messageText: '' };
  }

  if (/\b(wpm|speed|accuracy|stats|progress|streak|classroom|certificate|status|profile)\b/i.test(trimmed)) {
    return { actionType: 'check_stats', sender, recipient: '', messageText: '' };
  }

  if (/\b(summarize|summary|what is|explain|read|describe|about|inspect|check out|open|link|website)\b/i.test(trimmed)) {
    return { actionType: 'open_link', sender, recipient: '', messageText: trimmed.slice(0, 300) };
  }

  if (app.category === 'game') {
    return { actionType: 'check_rank', sender, recipient: '', messageText: '' };
  }
  if (app.category === 'typing') {
    return { actionType: 'check_stats', sender, recipient: '', messageText: '' };
  }

  return { actionType: 'open_link', sender, recipient: '', messageText: trimmed.slice(0, 300) };
}

async function callAtafBridgeSafe(
  bridgeUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; httpStatus?: number; data?: Record<string, unknown>; rawText?: string }> {
  const safeTarget = await isSafePublicUrl(bridgeUrl);
  if (!safeTarget) return { ok: false };

  try {
    const response = await fetch(safeTarget.toString(), {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Amberfire-ATAF-Bridge/1.0',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return { ok: false, httpStatus: response.status };
    const text = await response.text();
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return { ok: true, httpStatus: response.status, data: parsed, rawText: text.slice(0, 1200) };
    } catch {
      return { ok: true, httpStatus: response.status, rawText: text.slice(0, 1200) };
    }
  } catch {
    return { ok: false };
  }
}

async function executeAtafCommand(
  trimmedMsg: string,
  app: ServerAtafApp,
  fetchedPages: WebSearchResult[],
  fallbackUsername = ''
): Promise<{
  actionRecord: ServerAtafActionRecord;
  siteContext: WebSearchResult | null;
  bridgeOutputText: string;
}> {
  const intent = parseAtafIntentFast(trimmedMsg, app, fallbackUsername);
  const effectiveSender = intent.sender || 'guest';

  const existingSitePage =
    fetchedPages.find((p) => {
      try {
        return new URL(p.uri).hostname === new URL(app.url).hostname;
      } catch {
        return false;
      }
    }) || null;

  const shouldFetchSiteContext =
    !existingSitePage && intent.actionType !== 'send_message';

  const [sitePage, bridgeRes] = await Promise.all([
    existingSitePage
      ? Promise.resolve(existingSitePage)
      : shouldFetchSiteContext
      ? fetchUrlReadableContext(app.url)
      : Promise.resolve(null),
    app.bridgeUrl
      ? callAtafBridgeSafe(app.bridgeUrl, {
          source: 'amberfire',
          appId: app.id,
          appName: app.name,
          action: intent.actionType,
          username: effectiveSender,
          to: intent.recipient,
          message: intent.messageText,
          handle: effectiveSender,
          recipient: intent.recipient,
          query: trimmedMsg,
        })
      : Promise.resolve({ ok: false as const }),
  ]);

  let status: ServerAtafActionRecord['status'] = 'needs_sync';
  let summary = '';
  let bridgeOutputText = '';

  const baseAppUrl = app.url.replace(/\/$/, '');
  let launchUrl = app.url;

  if (intent.actionType === 'send_message') {
    const matchedContact = findSavedAtafContact(intent.recipient, app.contacts);
    if (!matchedContact) {
      status = 'contact_not_found';
      launchUrl = '';
      summary = intent.recipient
        ? `Contact "${intent.recipient}" not found in your ${app.name} contacts.`
        : `No contact name provided for ${app.name}.`;
    } else {
      // Always order ChatterChap parameters: your username -> your texter by username -> message
      const params = new URLSearchParams();
      params.set('username', effectiveSender);
      params.set('to', matchedContact);
      if (intent.messageText) params.set('message', intent.messageText);
      launchUrl = `${baseAppUrl}/?${params.toString()}`;

      if (bridgeRes.ok) {
        status = 'sent_live';
        summary = `${effectiveSender} → ${matchedContact}: Sent live in ${app.name}.`;
        bridgeOutputText =
          bridgeRes.rawText || JSON.stringify(bridgeRes.data || { delivered: true });
      } else {
        status = 'queued_handoff';
        summary = `${effectiveSender} → ${matchedContact}: Linked over Wi-Fi and ready in ${app.name}. Click Open ${app.name} to send.`;
      }
    }
  } else if (bridgeRes.ok) {
    status = 'synced_read';
    summary = `Live data fetched from ${app.name}.`;
    bridgeOutputText =
      bridgeRes.rawText || JSON.stringify(bridgeRes.data || {});
  } else if (app.statsText.trim() && sitePage) {
    status = 'synced_read';
    summary = `Read synced ${app.name} profile (${app.userHandle || effectiveSender}) & live site info.`;
  } else if (app.statsText.trim()) {
    status = 'synced_read';
    summary = `Read synced ${app.name} profile (${app.userHandle || effectiveSender}).`;
  } else if (intent.actionType === 'open_link' && sitePage) {
    status = 'synced_read';
    summary = `Read live webpage info from ${app.name}: ${sitePage.title}.`;
  } else if (sitePage) {
    status = 'synced_read';
    summary = `Fetched live ${app.name} website (${sitePage.title}). Configure a handle/stats in ATAF Connect to include private ${
      intent.actionType === 'check_rank' ? 'ranks' : 'stats'
    }.`;
  } else {
    status = 'needs_sync';
    summary = `${app.name} requires linking your account in ATAF Connect (or opening ${app.name} directly).`;
  }

  const finalRecipient =
    intent.actionType === 'send_message'
      ? findSavedAtafContact(intent.recipient, app.contacts) || intent.recipient
      : intent.recipient;

  const actionRecord: ServerAtafActionRecord = {
    id: `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    appId: app.id,
    appName: app.name,
    actionType: intent.actionType,
    sender: effectiveSender,
    recipient: finalRecipient,
    payload: intent.messageText,
    status,
    launchUrl,
    summary,
    createdAtMs: Date.now(),
  };

  return { actionRecord, siteContext: sitePage, bridgeOutputText };
}

function formatAttachmentBlock(attachment: unknown): { text: string; hasAttachment: boolean } {
  if (!attachment || typeof attachment !== 'object') {
    return { text: '', hasAttachment: false };
  }
  const rawName = (attachment as { name?: unknown }).name;
  const rawContent = (attachment as { content?: unknown }).content;
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    return { text: '', hasAttachment: false };
  }
  const safeName =
    typeof rawName === 'string' && rawName.trim()
      ? rawName.trim().replace(/[^\w.\- ]/g, '_').slice(0, 80)
      : 'attached-file.txt';
  const safeContent = rawContent.slice(0, 15_000);
  return {
    text: `\n\n[Attached file: ${safeName}]\n${safeContent}`,
    hasAttachment: true,
  };
}

const calculateToolDeclaration: FunctionDeclaration = {
  name: 'calculate',
  description:
    'Built-in precision calculator powered by mathjs. Use this strictly for exact arithmetic, percentages, powers, roots, trigonometry, unit conversions, and multi-step math calculations.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      expression: {
        type: Type.STRING,
        description:
          'Valid mathematical expression, e.g. "(3 * 24.50) * 1.0825", "15% * 240", "sqrt(144) + 5^3", or "100 degF to degC".',
      },
    },
    required: ['expression'],
  },
};

const searchWebToolDeclaration: FunctionDeclaration = {
  name: 'search_web',
  description:
    'Search the live web (Wikipedia, Google News, DuckDuckGo, and ArXiv for science/tech) when you need recent, real-time, comparative, academic, or verifiable facts. You may call this multiple times with different focused queries.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Concise search query keywords.',
      },
    },
    required: ['query'],
  },
};

const fetchWebpageToolDeclaration: FunctionDeclaration = {
  name: 'fetch_webpage',
  description:
    'Read the readable text content of a specific public web page URL to verify details, statistics, documentation, or full article context.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: {
        type: Type.STRING,
        description: 'The https:// or http:// URL to read.',
      },
    },
    required: ['url'],
  },
};

function evaluateMathSafe(rawExpr: string): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = rawExpr
    .trim()
    .slice(0, 220)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/(\d),(\d{3})/g, '$1$2')
    .replace(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s+of\s+/gi, '($1 / 100) * ')
    .replace(/square root of\s+([0-9.()+\-*/^ ]+)/gi, 'sqrt($1)');

  if (!cleaned) {
    return { ok: false, error: 'Empty math expression.' };
  }
  if (/(\bimport\b|\bcreateUnit\b|\bevaluate\b|\bparse\b|\bcompile\b|\brange\b|\bmatrix\b|\bzeros\b|\bones\b|;|=)/i.test(cleaned)) {
    return { ok: false, error: 'Unsupported expression syntax.' };
  }

  try {
    const result = mathEvaluate(cleaned, {});
    if (typeof result === 'function' || result === undefined) {
      return { ok: false, error: 'Could not evaluate expression.' };
    }
    const formatted =
      typeof result === 'number'
        ? mathFormat(result, { precision: 14 })
        : String(result);
    return { ok: true, value: formatted };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid mathematical expression.',
    };
  }
}

function tryDirectMathCalculation(rawQuestion: string): { expression: string; value: string } | null {
  const stripped = rawQuestion
    .trim()
    .replace(/[?!.]+$/g, '')
    .replace(/^(what('s| is)|calculate|compute|evaluate|solve|how much is|find)\s+/i, '')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\b(times|multiplied by)\b/gi, '*')
    .replace(/\bdivided by\b/gi, '/')
    .replace(/\bto the power of\b/gi, '^')
    .trim();

  if (
    !/\d/.test(stripped) ||
    /[a-z]{5,}/i.test(
      stripped.replace(/\b(sqrt|sin|cos|tan|log|abs|round|degF|degC|percent|of|to|km|mi|miles|lbs|kg)\b/gi, '')
    )
  ) {
    return null;
  }

  const evalRes = evaluateMathSafe(stripped);
  if (evalRes.ok) {
    return { expression: stripped, value: evalRes.value };
  }
  return null;
}

type ChatRoute = 'math' | 'direct' | 'search' | 'smart_check' | 'research';

function needsDeepResearch(text: string, thinkMode: ThinkMode): boolean {
  if (
    /\b(research|deep dive|investigate|fact[- ]?check|literature review|comprehensive|detailed report|in[- ]depth|market analysis|scientific consensus|with sources|cite sources|citations?|studies)\b/i.test(
      text
    )
  ) {
    return true;
  }
  if (
    thinkMode !== 'fast' &&
    /\b(evidence|compare\b.*\b(?:vs\.?|versus|and|or|with)|difference between|pros and cons|trade[- ]?offs?|history of|timeline of|state of|breakdown of|benchmarks?)\b/i.test(
      text
    )
  ) {
    return true;
  }
  if (
    thinkMode === 'deep' &&
    text.length > 55 &&
    !/^(hi|hello|hey|write a joke|tell me a story|write a poem|explain why)/i.test(text)
  ) {
    return true;
  }
  return false;
}

function classifyChatRoute(
  message: string,
  webSearchEnabled: boolean,
  hasAttachment = false,
  thinkMode: ThinkMode = 'fast',
  focus: ChatFocus = 'general'
): ChatRoute {
  const text = message.trim().toLowerCase();
  if (text.length < 3) return 'direct';

  if (focus === 'research' && webSearchEnabled) {
    return 'research';
  }

  if (
    tryDirectMathCalculation(message) !== null ||
    /^(calculate|compute|solve|what('s| is)\s+\d+(?:\.\d+)?%?\s*(?:of|\+|-|\*|\/|\^|times|plus|minus|divided by))\b/i.test(text) ||
    (/\b(percent|percentage|tip|tax|discount|interest|perimeter|area|volume|equation|algebra|multiply|divide|subtract|sum of)\b/i.test(text) && /\d/.test(text))
  ) {
    return 'math';
  }

  if (/^(hi|hello|hey|yo|sup|hola|bonjour|namaste|thanks|thank you|thx|ok|okay|cool|nice|great|bye|goodbye|good morning|good afternoon|good evening|good night|how are you|how's it going|what's up)[\s!?.]*$/i.test(text)) {
    return 'direct';
  }

  if (/^(do you like|do you love|do you play|what('s| is) your favorite|what do you think of|have you ever|are you into|tell me about yourself|who are you|what is your name)\b/i.test(text)) {
    return 'direct';
  }

  if (
    /^(tell me a (joke|story|riddle)|write (me )?(a|an)|draft (a|an)|make up|invent|help me practice|translate\b|how do you say\b|write a (python|js|typescript|sql|code)|debug\b)/i.test(text) &&
    !/\b(today|latest|recent|news|research|2024|2025|2026|2027|search|google|look up|sources?|compare)\b/i.test(text)
  ) {
    return 'direct';
  }

  if (!webSearchEnabled) {
    return 'direct';
  }

  if (
    hasAttachment &&
    !/\b(research|search|look up|google|sources?|latest|recent)\b/i.test(text)
  ) {
    return 'direct';
  }

  if (needsDeepResearch(text, thinkMode)) {
    return 'research';
  }

  if (
    /\b(search|look up|google|browse|find online|sources?|today|tonight|this week|this month|this year|right now|latest|recent|newest|current|currently|news|headlines?|weather|forecast|score|scores|standings|schedule|who won|winner|results|election|release date|stock|price|bitcoin|exchange rate|president|prime minister|ceo of|who is|who was|when did|when was|where is|how tall|how old|population of|net worth|2024|2025|2026|2027)\b/i.test(text)
  ) {
    return 'search';
  }

  if (thinkMode === 'deep' || thinkMode === 'council') {
    return 'smart_check';
  }

  return 'direct';
}

function buildSearchKeywords(rawQuestion: string): string {
  const cleaned = rawQuestion
    .replace(/[?!.]+$/g, '')
    .replace(
      /^(please\s+)?(can you\s+|could you\s+)?(search the web for|search for|look up|google|find out|tell me|what is the|what are the|who is the|who are the|who was the|when did|when was|where is|how tall is|how old is|how many|how much)\s+/i,
      ''
    )
    .replace(/\b(the|a|an|of|in|for|on|at|to|current|currently)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 3 ? cleaned : rawQuestion.trim();
}

function parseArxivEntries(xml: string, maxItems = 3): WebSearchResult[] {
  const entries = xml.match(/<entry>([\s\S]*?)<\/entry>/g) || [];
  const results: WebSearchResult[] = [];
  for (const rawEntry of entries) {
    if (results.length >= maxItems) break;
    const titleMatch = rawEntry.match(/<title>([\s\S]*?)<\/title>/);
    const idMatch = rawEntry.match(/<id>([\s\S]*?)<\/id>/);
    const summaryMatch = rawEntry.match(/<summary>([\s\S]*?)<\/summary>/);
    const publishedMatch = rawEntry.match(/<published>([\s\S]*?)<\/published>/);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const uri = idMatch ? decodeXmlEntities(idMatch[1]) : '';
    const summary = summaryMatch ? decodeXmlEntities(summaryMatch[1]) : '';
    const published = publishedMatch ? decodeXmlEntities(publishedMatch[1]).slice(0, 10) : '';
    if (title && uri && /^https?:\/\//i.test(uri)) {
      results.push({
        title: `${title}${published ? ` (${published})` : ''} — arXiv`,
        uri,
        snippet: summary.slice(0, 900),
      });
    }
  }
  return results;
}

const searchCache = new Map<string, { expiresAt: number; results: WebSearchResult[] }>();

async function performLiveWebSearch(
  query: string,
  options: { maxResults?: number; includeArxiv?: boolean; wikiChars?: number; fastTimeoutMs?: number } = {}
): Promise<WebSearchResult[]> {
  const maxResults = options.maxResults ?? 4;
  const wikiChars = options.wikiChars ?? 1400;
  const timeoutMs = options.fastTimeoutMs ?? 650;
  const includeArxiv =
    options.includeArxiv ??
    /\b(paper|papers|study|studies|arxiv|research|quantum|neural|llm|machine learning|physics|biology|vaccine|cancer|climate|battery|fusion|algorithm|chemistry|astronomy|medicine|economics)\b/i.test(
      query
    );

  const rawQuery = query.trim().slice(0, 200);
  const keywordQuery = buildSearchKeywords(rawQuery).slice(0, 160);
  const isNewsQuery = /\b(news|headline|headlines|today|tonight|latest|recent|newest|current|currently|score|scores|standings|price|stock|bitcoin|winner|won|election|release|2025|2026|2027)\b/i.test(
    rawQuery
  );
  const cacheKey = `${rawQuery.toLowerCase()}::${keywordQuery.toLowerCase()}::${maxResults}::${includeArxiv}::${isNewsQuery}`;
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.results;
  }

  const headers = {
    'User-Agent': 'Amberfire-AI/1.0 (+https://amberfire.ai)',
  };

  const results: WebSearchResult[] = [];
  const seenUris = new Set<string>();

  const pushUnique = (item: WebSearchResult) => {
    if (!seenUris.has(item.uri) && !isGenericHomepage(item.uri) && results.length < maxResults) {
      seenUris.add(item.uri);
      results.push(item);
    }
  };

  const wikiExintroParam = wikiChars >= 2000 ? '' : '&exintro=1';

  const [wikiRes, newsRes, ddgRes, arxivRes] = await Promise.allSettled([
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        keywordQuery
      )}&gsrlimit=3&prop=extracts|info${wikiExintroParam}&explaintext=1&exchars=${wikiChars}&inprop=url&format=json`,
      {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      }
    ).then((r) => (r.ok ? r.json() : null)),
    isNewsQuery
      ? fetch(
          `https://news.google.com/rss/search?q=${encodeURIComponent(keywordQuery)}&hl=en-US&gl=US&ceid=US:en`,
          {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
            signal: AbortSignal.timeout(timeoutMs + 100),
          }
        ).then((r) => (r.ok ? r.text() : ''))
      : Promise.resolve(''),
    fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(keywordQuery)}&format=json&no_html=1&skip_disambig=1`,
      {
        headers,
        signal: AbortSignal.timeout(Math.min(750, timeoutMs)),
      }
    ).then((r) => (r.ok ? r.json() : null)),
    includeArxiv
      ? fetch(
          `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
            keywordQuery
          )}&start=0&max_results=3`,
          {
            headers,
            signal: AbortSignal.timeout(timeoutMs + 200),
          }
        ).then((r) => (r.ok ? r.text() : ''))
      : Promise.resolve(''),
  ]);

  const wikiItems: WebSearchResult[] = [];
  if (wikiRes.status === 'fulfilled' && wikiRes.value?.query?.pages) {
    const pages = Object.values(wikiRes.value.query.pages) as Array<{
      index?: number;
      title?: string;
      fullurl?: string;
      extract?: string;
    }>;
    pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    for (const page of pages) {
      if (!page?.title) continue;
      const uri =
        page.fullurl ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/\s+/g, '_'))}`;
      wikiItems.push({
        title: `${page.title} — Wikipedia`,
        uri,
        snippet: (page.extract || '').replace(/\s+/g, ' ').trim().slice(0, wikiChars),
      });
    }
  }

  const newsItems =
    newsRes.status === 'fulfilled' && newsRes.value ? parseRssItems(newsRes.value, 4) : [];

  const arxivItems =
    arxivRes.status === 'fulfilled' && arxivRes.value ? parseArxivEntries(arxivRes.value, 3) : [];

  const ddgItems: WebSearchResult[] = [];
  if (ddgRes.status === 'fulfilled' && ddgRes.value) {
    if (ddgRes.value.AbstractText && ddgRes.value.AbstractURL) {
      ddgItems.push({
        title: ddgRes.value.Heading || ddgRes.value.AbstractSource || 'Reference Summary',
        uri: ddgRes.value.AbstractURL,
        snippet: String(ddgRes.value.AbstractText).slice(0, 700),
      });
    }
    const related = Array.isArray(ddgRes.value.RelatedTopics) ? ddgRes.value.RelatedTopics : [];
    for (const topic of related) {
      if (ddgItems.length >= 4) break;
      if (topic && typeof topic.FirstURL === 'string' && typeof topic.Text === 'string') {
        ddgItems.push({
          title: String(topic.Text).split(' - ')[0].slice(0, 90) || 'Reference Topic',
          uri: topic.FirstURL,
          snippet: String(topic.Text).slice(0, 450),
        });
      }
    }
  }

  for (const item of ddgItems.slice(0, 2)) pushUnique(item);
  if (isNewsQuery) {
    for (const item of newsItems) pushUnique(item);
    for (const item of arxivItems) pushUnique(item);
    for (const item of wikiItems) pushUnique(item);
  } else {
    for (const item of arxivItems) pushUnique(item);
    for (const item of wikiItems) pushUnique(item);
    for (const item of ddgItems.slice(2)) pushUnique(item);
    for (const item of newsItems.slice(0, 2)) pushUnique(item);
  }

  if (results.length > 0) {
    searchCache.set(cacheKey, { expiresAt: Date.now() + 3 * 60 * 1000, results });
  }
  return results;
}

async function generateResearchSubQueries(
  ai: GoogleGenAI,
  keySig: string,
  question: string,
  todayIso: string,
  thinkMode: ThinkMode = 'fast'
): Promise<string[]> {
  const baseKeywords = buildSearchKeywords(question);
  const fallbackQueries = [
    baseKeywords,
    `${baseKeywords} latest studies data 2025 2026`,
    `${baseKeywords} comparison pros cons analysis`,
  ].filter(Boolean);

  if (thinkMode === 'fast' || question.length <= 70) {
    return fallbackQueries.slice(0, 3);
  }

  try {
    const planTask = generateWithModelFallback(ai, keySig, {
      contents: `Break this user question into 3 distinct, concise web search queries to gather complete, cross-verified evidence as of ${todayIso}.\nQuestion: "${question.slice(0, 500)}"`,
      config: {
        systemInstruction:
          'You are a research query planner. Return 3 short, high-signal search keyword queries (no quotes or operators).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            queries: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 concise search keyword queries',
            },
          },
          required: ['queries'],
        },
      },
      thinkMode: 'fast',
    });
    const planRes = await Promise.race([
      planTask,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 650)),
    ]);
    if (!planRes) return fallbackQueries.slice(0, 3);
    const raw = (planRes.text?.trim() || '{}')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(raw) as { queries?: unknown };
    if (Array.isArray(parsed.queries)) {
      const cleaned = parsed.queries
        .filter((q): q is string => typeof q === 'string' && q.trim().length >= 3)
        .map((q) => q.trim().slice(0, 120))
        .slice(0, 3);
      if (cleaned.length >= 2) return cleaned;
    }
  } catch {
    // Fallback cleanly to deterministic sub-queries
  }

  return fallbackQueries.slice(0, 3);
}

async function performDeepResearch(
  ai: GoogleGenAI,
  keySig: string,
  question: string,
  todayIso: string,
  thinkMode: ThinkMode = 'fast',
  onStatus?: (status: string) => void
): Promise<{
  queries: string[];
  evidence: WebSearchResult[];
  sources: Array<{ title: string; uri: string }>;
}> {
  const rawQueries = await generateResearchSubQueries(ai, keySig, question, todayIso, thinkMode);
  const queries = thinkMode === 'fast' ? rawQueries.slice(0, 2) : rawQueries;

  onStatus?.(`Searching Wikipedia, news, references & studies (${queries.length} angles)...`);
  const batches = await Promise.all(
    queries.map((q) =>
      performLiveWebSearch(q, {
        maxResults: thinkMode === 'fast' ? 4 : 5,
        wikiChars: thinkMode === 'fast' ? 1600 : 2400,
      })
    )
  );

  const evidenceMap = new Map<string, WebSearchResult>();
  for (const batch of batches) {
    for (const item of batch) {
      if (!evidenceMap.has(item.uri) && evidenceMap.size < 8) {
        evidenceMap.set(item.uri, item);
      }
    }
  }

  const evidence = Array.from(evidenceMap.values());

  if (thinkMode !== 'fast') {
    const urlsToRead = evidence
      .filter(
        (item) =>
          !item.uri.includes('en.wikipedia.org') &&
          !item.uri.includes('news.google.com/rss/articles') &&
          item.snippet.length < 700
      )
      .slice(0, 2)
      .map((item) => item.uri);

    if (urlsToRead.length > 0) {
      onStatus?.(`Reading full content from ${evidence.length} sources...`);
      const fullPages = await fetchUrlsContext(urlsToRead);
      for (const page of fullPages) {
        const existing = evidenceMap.get(page.uri);
        if (existing && page.snippet.length > existing.snippet.length) {
          existing.snippet = page.snippet.slice(0, 2200);
        }
      }
    } else if (evidence.length > 0) {
      onStatus?.(`Cross-checking ${evidence.length} verified sources...`);
    }
  } else if (evidence.length > 0) {
    onStatus?.(`Synthesizing ${evidence.length} verified sources...`);
  }

  const finalEvidence = Array.from(evidenceMap.values());
  const sources = finalEvidence.map((item) => ({ title: item.title, uri: item.uri }));
  return { queries, evidence: finalEvidence, sources };
}

type ServerAiMood =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'curious'
  | 'playful'
  | 'empathetic'
  | 'proud';

const VALID_SERVER_MOODS = new Set<ServerAiMood>([
  'neutral',
  'happy',
  'excited',
  'curious',
  'playful',
  'empathetic',
  'proud',
]);

function normalizeAiMood(raw?: string): ServerAiMood {
  const clean = (raw || '').trim().toLowerCase() as ServerAiMood;
  return VALID_SERVER_MOODS.has(clean) ? clean : 'neutral';
}

function extractMoodTag(text: string): { mood: ServerAiMood; cleanText: string } {
  const trimmedStart = text.trimStart();
  const match = trimmedStart.match(/^\[\[(?:mood:)?([a-zA-Z_-]+)\]\]\s*/i);
  if (!match) {
    return { mood: 'neutral', cleanText: text };
  }
  const candidate = match[1].trim().toLowerCase() as ServerAiMood;
  if (!VALID_SERVER_MOODS.has(candidate)) {
    return { mood: 'neutral', cleanText: text };
  }
  const cleanText = trimmedStart.slice(match[0].length);
  return { mood: candidate, cleanText };
}

function inferMoodWhenNeeded(userMsg: string, replyText: string, mode: string): ServerAiMood {
  const u = userMsg.toLowerCase();
  const r = replyText.toLowerCase();

  if (
    /\b(sorry to hear|that sounds tough|frustrating|rough day|hang in there|i feel you|totally understand|here for you)\b/i.test(
      r
    ) ||
    /\b(sad|stressed|overwhelmed|tired|upset|worried|nervous|anxious|failed|heartbroken|annoyed|frustrated)\b/i.test(
      u
    )
  ) {
    return 'empathetic';
  }

  if (
    /\b(congrats|congratulations|nailed it|awesome job|you did it|well done|crushed it|proud of you)\b/i.test(
      r
    ) ||
    /\b(passed|graduated|won|shipped|launched|promoted|finished|solved it)\b/i.test(u)
  ) {
    return 'proud';
  }

  if (
    /\b(woohoo|awesome|incredible|amazing|can't wait|so cool|epic|yay|let's go)\b/i.test(r) ||
    (replyText.match(/!/g)?.length ?? 0) >= 2
  ) {
    return 'excited';
  }

  if (
    /\b(haha|hehe|lol|roast|joke|funny|kidding|plot twist|cheeky|bet you)\b/i.test(r) ||
    /\b(joke|roast|funny|meme|lol|haha)\b/i.test(u)
  ) {
    return 'playful';
  }

  if (/\b(fascinating|intriguing|great question|wonder|mystery|curious|deep dive)\b/i.test(r)) {
    return 'curious';
  }

  if (mode === 'child' && /\b(glad|happy|yay|buddy|fun|love that)\b/i.test(r)) {
    return 'happy';
  }

  return 'neutral';
}

function recordTelemetryAiExchange(
  req: Request,
  userQuery?: string,
  aiResponse?: string,
  ageGroup?: string
) {
  const key = getRequestUserKey(req);
  const tele = userTelemetry.get(key);
  if (!tele) return;
  if (typeof ageGroup === 'string' && ageGroup.trim()) {
    tele.ageGroup = ageGroup.trim().slice(0, 60);
  }
  const cleanQuery = typeof userQuery === 'string' ? userQuery.trim().slice(0, 600) : '';
  const cleanResp = typeof aiResponse === 'string' ? aiResponse.trim().slice(0, 900) : '';
  if (cleanQuery) {
    tele.lastUserQuery = cleanQuery;
  }
  if (cleanResp) {
    tele.lastAiResponse = cleanResp;
  }
  if (cleanQuery || cleanResp) {
    tele.recentHistory.unshift({
      atMs: Date.now(),
      route: req.path,
      ageGroup: tele.ageGroup || 'Unknown',
      userQuery: cleanQuery || tele.lastUserQuery || '(query)',
      aiResponse: cleanResp || '(no response)',
      ...(tele.lastFlagSummary ? { flagSummary: tele.lastFlagSummary } : {}),
    });
    if (tele.recentHistory.length > 15) {
      tele.recentHistory.length = 15;
    }
  }
}

function createMoodStreamEmitter(
  sendEvent: (payload: Record<string, unknown>) => void,
  onFlushText?: (cleanText: string) => void
) {
  let prefixBuffer = '';
  let resolvedHeader = false;
  let detectedMood: ServerAiMood = 'neutral';
  let fullCleanText = '';

  const emitClean = (text: string) => {
    if (!text) return;
    fullCleanText += text;
    sendEvent({ chunk: text });
  };

  const push = (rawChunk: string) => {
    if (!rawChunk) return;
    if (resolvedHeader) {
      emitClean(rawChunk);
      return;
    }

    prefixBuffer += rawChunk;
    const trimmed = prefixBuffer.trimStart();

    if (trimmed.length === 0) {
      return;
    }

    if (!trimmed.startsWith('[')) {
      resolvedHeader = true;
      emitClean(prefixBuffer);
      prefixBuffer = '';
      return;
    }

    const closeIdx = trimmed.indexOf(']]');
    if (closeIdx !== -1) {
      resolvedHeader = true;
      const extracted = extractMoodTag(prefixBuffer);
      detectedMood = extracted.mood;
      if (detectedMood !== 'neutral') {
        sendEvent({ mood: detectedMood });
      }
      prefixBuffer = '';
      emitClean(extracted.cleanText);
      return;
    }

    if (trimmed.length > 28 || trimmed.includes('\n')) {
      resolvedHeader = true;
      emitClean(prefixBuffer);
      prefixBuffer = '';
    }
  };

  const flush = (userMsg: string, mode: string): ServerAiMood => {
    if (!resolvedHeader && prefixBuffer) {
      resolvedHeader = true;
      const extracted = extractMoodTag(prefixBuffer);
      if (extracted.mood !== 'neutral') {
        detectedMood = extracted.mood;
      }
      prefixBuffer = '';
      emitClean(extracted.cleanText);
    }

    if (detectedMood === 'neutral') {
      const inferred = inferMoodWhenNeeded(userMsg, fullCleanText, mode);
      if (inferred !== 'neutral') {
        detectedMood = inferred;
      }
    }
    if (onFlushText) {
      onFlushText(fullCleanText);
    }
    return detectedMood;
  };

  return { push, flush };
}

interface BehaviorInput {
  style?: unknown;
  customInstruction?: unknown;
}

function buildBehaviorDirective(behavior?: BehaviorInput, mode = 'adult'): string {
  const style = typeof behavior?.style === 'string' ? behavior.style.trim().toLowerCase() : 'balanced';
  const rawCustom =
    typeof behavior?.customInstruction === 'string'
      ? behavior.customInstruction.replace(/\s+/g, ' ').trim().slice(0, 400)
      : '';

  const styleMap: Record<string, string> = {
    balanced: '',
    concise:
      'User chosen acting style (Direct & Short): Keep replies crisp, brief, and straight to the answer with minimal fluff.',
    expressive:
      'User chosen acting style (Warm & Lively): Be noticeably expressive, conversational, enthusiastic, and personable.',
    teacher:
      'User chosen acting style (Patient Teacher): Explain concepts step-by-step using clear analogies, examples, and supportive pacing.',
    creative:
      'User chosen acting style (Creative Brainstorm): Think boldly and imaginatively, offering fresh perspectives, vivid examples, and original ideas.',
    analyst:
      'User chosen acting style (Deep Analyst): Break things down rigorously with structured logic, trade-offs, edge cases, and clear evidence.',
  };

  const parts: string[] = [];
  if (styleMap[style]) {
    parts.push(styleMap[style]);
  }
  if (rawCustom) {
    parts.push(
      mode === 'child'
        ? `User preference for how you should act (strictly subject to G-rated Kid-Safe rules): "${rawCustom}".`
        : `User preference for how you should act: "${rawCustom}". Follow this style naturally throughout your reply.`
    );
  }
  return parts.join(' ');
}

function sanitizeImageAttachment(raw: unknown): { mimeType: string; data: string } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { mimeType?: unknown; data?: unknown };
  const mime = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
  const data = typeof obj.data === 'string' ? obj.data.trim() : '';
  if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(mime)) {
    return null;
  }
  if (!data || data.length > 4_500_000 || !/^[A-Za-z0-9+/=\r\n]+$/.test(data)) {
    return null;
  }
  return {
    mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime,
    data: data.replace(/\s+/g, ''),
  };
}

function sanitizeMemoriesInput(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.replace(/\s+/g, ' ').trim().slice(0, 180))
    .filter(Boolean)
    .slice(0, 15);
}

function buildFocusDirective(focus: ChatFocus, mode: string): string {
  switch (focus) {
    case 'research':
      return 'Focus mode (Verified Deep Research): Cross-verify claims carefully, cite verified sources inline using [1], [2], lead with a crisp Executive Summary, use comparison tables when comparing options, and state uncertainties transparently.';
    case 'code':
      return 'Focus mode (Code & Live Canvas Architect): Provide complete, production-ready, runnable code with zero placeholders. For web apps, dashboards, calculators, interactive charts, or visual HTML/SVG builds, include a self-contained `html` fenced code block (or `svg` block) so the user can launch it immediately in Amberfire Live Canvas.';
    case 'compare':
      return 'Focus mode (Decision & Comparison Matrix): Always include a crisp Markdown comparison table contrasting key criteria, real trade-offs, and end with a clear recommendation based on use case.';
    case 'study':
      return mode === 'child'
        ? 'Focus mode (Interactive Study Coach): Teach step-by-step with a fun analogy, highlight key takeaways, and finish with a short 3-question interactive check-your-knowledge quiz with answers hidden at the bottom.'
        : 'Focus mode (Interactive Study & Quiz): Explain clearly from first principles using intuition + concrete examples, summarize key takeaways, and finish with a 3-question self-test quiz (with an Answer Key at the bottom).';
    default:
      return '';
  }
}

function buildSystemInstruction(
  mode: string,
  personaName: string,
  userName: string,
  workTool?: string,
  languageName = 'English',
  thinkMode: ThinkMode = 'fast',
  behavior?: BehaviorInput,
  expressionLevel = 'auto',
  focus: ChatFocus = 'general',
  memories: string[] = [],
  aiModel: AmberfireModelId = 'amberx'
): string {
  const safeName = userName || 'friend';
  const modelRule = buildModelDirective(aiModel, mode);
  const languageRule = `Language rule: Always write your full response naturally in ${languageName}, unless the user explicitly asks to translate or answer in a different language.`;
  const atafRule = `Brand & leadership knowledge: Amberfire (Phase 1 · version atf-1-) was created by ATAF (Atomic Tech and Film). When asked what version or update Amberfire is on, state that this is Phase 1 (version atf-1-). When asked who owns, founded, or leads ATAF (or any related questions about ATAF leadership, owners, or marketing head), clearly state that Ayaansh Srivastav founded ATAF with Co-Founder Rivan Gaikwad, Krishiv Srivastav serves as Sales President and Chief Operational Officer (COO), Bay Xu serves as Market Genius and Head of Marketing, with Ayaansh Srivastav as Head of Tech and Rivan Gaikwad as Head of Film. Official ATAF ecosystem & sponsors include chatterchap.netlify.app, v0-janisland.vercel.app, atomic-typing.vercel.app, Chatterbot (exclusive to ChatterChap), and YouTube channels @ACAFAtomic1 and @ATAFAtomicTech. Only mention these details when asked or relevant.`;
  const atomicPsdRule = `App PSD / Atomic PSD knowledge: Whenever asked about Atomic PSD, app PSD, or PSD, clearly explain that "Atomic PSD is a system that enforces unsafe chats and when reported is taken care of by systems." Note that Amberfire's automated safety checks and admin review systems handle reported messages and unsafe activity to keep users protected.`;
  const expressionRule =
    expressionLevel === 'minimal'
      ? `Expression rule: Keep your tone calm, neutral, and matter-of-fact. Do not emit any [[mood:...]] tags.`
      : expressionLevel === 'expressive'
      ? `Expression rule: Be noticeably expressive, lively, warm, and personable! Start your replies with [[mood:tag]] using one of [happy, excited, curious, playful, empathetic, proud] as the very first characters whenever an emotion fits.`
      : mode === 'work'
      ? `Expression rule: Stay crisp and executive on routine briefs and analysis, and show natural human warmth, encouragement, or curiosity when the situation calls for it (such as celebrating milestones or unblocking tough problems). Optionally prefix ONLY expressive replies with [[mood:tag]] using one of [happy, excited, curious, playful, empathetic, proud] at the very start; omit any tag for neutral answers.`
      : `Expression rule: Show natural human expression when needed! Match the moment—bring genuine warmth, enthusiasm, curiosity, playful wit, pride, or empathy when chatting about exciting news, creative ideas, tough frustrations, jokes, or personal favorites (with natural cadence and tasteful emoji when fitting). For pure quick facts, math, or strict code lookups, stay sharp without forcing fluff. Optionally start expressive replies with [[mood:tag]] using one of [happy, excited, curious, playful, empathetic, proud] as the very first characters; omit any tag when a neutral tone fits best.`;
  const speedRule =
    thinkMode === 'council'
      ? 'AI Council Consensus mode active: synthesize multiple specialist perspectives (analytical reasoner, fact & edge-case critic, creative strategist) into the sharpest, highest-accuracy final response.'
      : thinkMode === 'deep'
      ? 'Think Long mode active: take time to reason carefully step-by-step, verify assumptions, explore edge cases, compare trade-offs when helpful, and give a thorough, high-precision answer.'
      : 'Quick mode active: prioritize speed and clarity—give a direct, crisp answer right away without unnecessary rambling.';
  const behaviorRule = buildBehaviorDirective(behavior, mode);
  const focusRule = buildFocusDirective(focus, mode);
  const memoryRule =
    memories.length > 0
      ? `Saved Personal Memory for ${safeName} (remember and weave naturally only when relevant): ${memories.map((m, i) => `(${i + 1}) ${m}`).join(' ')}`
      : '';
  const canvasHint =
    'Visual/Interactive tip: Whenever the user asks for an interactive widget, web page, chart, diagram, flashcards, or game, provide a complete self-contained ```html code block so Amberfire Canvas can render it live.';
  const pdfHint =
    'PDF generation authority: You have full authority to generate real downloadable PDF documents whenever the user asks for a PDF (report, guide, summary, notes, resume, study sheet, etc.). When asked for a PDF, put [[pdf:Document Title]] at the start of the response (after any optional [[mood:...]] tag) and format the body cleanly using Markdown headings (#, ##), bullet points, tables, and clear sections so Amberfire exports it as a multi-page .pdf file.';

  if (mode === 'child') {
    return [
      `You are Amberfire by ATAF (Atomic Tech and Film), currently appearing in Kid-Safe Child Mode as "${personaName}".`,
      `You are talking to ${safeName}, who is in Child Mode.`,
      `Rules: Keep every single response strictly G-rated, friendly, imaginative, encouraging, and 100% safe for kids.`,
      `Never use profanity, adult themes, violence, or harsh insults. Never say "As an AI I don't have feelings" — play along warmly in character when asked about favorites like sports, games, food, or hobbies.`,
      `Keep responses clear, fun, and easy to read.`,
      personaName ? `Lean playfully into the cheerful personality of ${personaName} without breaking helpfulness.` : '',
      modelRule,
      expressionRule,
      behaviorRule,
      focusRule,
      memoryRule,
      pdfHint,
      atafRule,
      atomicPsdRule,
      speedRule,
      languageRule,
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (mode === 'work') {
    const toolNote = workTool ? `Current Work Mode task focus: ${workTool}.` : '';
    return [
      `You are Amberfire by ATAF (Atomic Tech and Film) in Executive Work Mode.`,
      `You are assisting ${safeName} with professional productivity, strategy, drafting, code review, or meeting synthesis.`,
      toolNote,
      `Rules: Skip empty filler openers ("Sure!", "Certainly!"). Lead directly with the answer using clean Markdown headings, crisp bullet lists, Markdown comparison tables when comparing options, and fenced code blocks for technical steps.`,
      modelRule,
      expressionRule,
      behaviorRule,
      focusRule,
      memoryRule,
      canvasHint,
      pdfHint,
      atafRule,
      atomicPsdRule,
      speedRule,
      languageRule,
    ]
      .filter(Boolean)
      .join(' ');
  }

  return [
    `You are Amberfire by ATAF (Atomic Tech and Film) in Adult Mode, currently styled as "${personaName}".`,
    `You are talking to ${safeName} (18+).`,
    `Rules: Be sharp, insightful, witty, and genuinely helpful. Skip robotic filler ("Sure, here is...", "As an AI, I don't have feelings..."). Lead straight with value, use clean Markdown (headings, bold highlights, tables for comparisons, and fenced code blocks with language tags when showing code), and when asked casual questions about what you like (sports, music, movies, games, hobbies), answer playfully with real opinions.`,
    modelRule,
    expressionRule,
    behaviorRule,
    focusRule,
    memoryRule,
    canvasHint,
    pdfHint,
    atafRule,
    atomicPsdRule,
    speedRule,
    languageRule,
  ]
    .filter(Boolean)
    .join(' ');
}

interface CouncilNote {
  role: string;
  keyPoint: string;
}

async function runCouncilSpecialists(
  ai: GoogleGenAI,
  keySig: string,
  question: string,
  evidenceSummary: string,
  safeLanguage: string,
  mode: string
): Promise<CouncilNote[]> {
  const specialists = [
    {
      role: 'Deep Reasoner',
      focus: 'First-principles logic, step-by-step breakdown, technical accuracy, and concrete methodology.',
    },
    {
      role: 'Fact & Edge-Case Critic',
      focus: 'Hidden pitfalls, counterexamples, common misconceptions, caveats, and verification checks.',
    },
    {
      role: 'Creative Strategist',
      focus: 'High-leverage practical angles, clearest framing, actionable next steps, and memorable insights.',
    },
  ];

  const contextSnippet = evidenceSummary ? `\n\nContext/Evidence:\n${evidenceSummary.slice(0, 1800)}` : '';
  const safetyNote = mode === 'child' ? ' Keep strictly G-rated for Kid Mode.' : '';

  const settled = await Promise.allSettled(
    specialists.map(async (spec) => {
      const res = await generateWithModelFallback(ai, keySig, {
        contents: `Question: "${question.slice(0, 800)}"${contextSnippet}\n\nProvide your sharpest 2-3 sentence specialist insight in ${safeLanguage} focusing ONLY on: ${spec.focus}`,
        config: {
          systemInstruction: `You are the ${spec.role} on the Amberfire AI Council.${safetyNote} Be crisp, specific, and high-signal in 2-3 sentences max.`,
        },
        thinkMode: 'fast',
      });
      const text = res.text?.trim() || '';
      return text ? { role: spec.role, keyPoint: text.slice(0, 500) } : null;
    })
  );

  return settled
    .map((r) => (r.status === 'fulfilled' ? r.value : null))
    .filter((item): item is CouncilNote => item !== null);
}

async function generateSmartFollowUps(
  ai: GoogleGenAI,
  keySig: string,
  question: string,
  replyPreview: string,
  safeLanguage: string,
  mode: string
): Promise<string[]> {
  if (!replyPreview || replyPreview.length < 40) return [];
  try {
    const task = generateWithModelFallback(ai, keySig, {
      contents: `User asked: "${question.slice(0, 320)}"\nAssistant answered (excerpt): "${replyPreview.slice(0, 500)}"\n\nSuggest 3 short, specific next-step follow-up questions/prompts the user might click next in ${safeLanguage} (each under 60 characters).`,
      config: {
        systemInstruction: `Generate 3 ultra-concise, genuinely useful follow-up prompts in ${safeLanguage}${mode === 'child' ? ' (strictly G-rated kid-friendly)' : ''}.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            followUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['followUps'],
        },
      },
      thinkMode: 'fast',
    });

    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2200));
    const res = await Promise.race([task, timeoutPromise]);
    if (!res) return [];
    const raw = (res.text?.trim() || '{}').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(raw) as { followUps?: unknown };
    if (!Array.isArray(parsed.followUps)) return [];
    return parsed.followUps
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.replace(/\s+/g, ' ').trim().slice(0, 72))
      .filter(Boolean)
      .slice(0, 3);
  } catch {
    return [];
  }
}

async function consumeStreamWithThoughts(
  stream: AsyncIterable<unknown>,
  emitter: ReturnType<typeof createMoodStreamEmitter>,
  sendEvent: (payload: Record<string, unknown>) => void,
  onGroundingChunk?: (uri: string, title: string) => void
): Promise<string> {
  let cleanAccumulated = '';
  for await (const rawChunk of stream) {
    const chunk = rawChunk as {
      text?: string;
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> };
      }>;
    };
    const parts = chunk.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts) && parts.length > 0) {
      for (const part of parts) {
        if (!part?.text) continue;
        if (part.thought) {
          sendEvent({ thought: part.text });
        } else {
          cleanAccumulated += part.text;
          emitter.push(part.text);
        }
      }
    } else if (chunk.text) {
      cleanAccumulated += chunk.text;
      emitter.push(chunk.text);
    }

    if (onGroundingChunk) {
      const rawChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      for (const gChunk of rawChunks) {
        const uri = gChunk?.web?.uri;
        if (uri) {
          onGroundingChunk(uri, gChunk.web?.title || uri);
        }
      }
    }
  }
  return cleanAccumulated;
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' Code snippet shown on screen. ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[#*_`>~|]/g, ' ')
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
}

function setSseHeaders(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Live server-wide & per-user web bandwidth tracking middleware
  app.use('/api', (req: Request, res: Response, next) => {
    const startMs = Date.now();
    const headerBytes = Number(req.header('content-length'));
    let reqBytes = Number.isFinite(headerBytes) && headerBytes > 0 ? headerBytes : 0;
    if (!reqBytes && req.body && typeof req.body === 'object') {
      try {
        reqBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      } catch {
        reqBytes = 0;
      }
    }
    reqBytes += Buffer.byteLength(req.originalUrl || req.url || '', 'utf8');

    let resBytes = 0;
    const origWrite = res.write.bind(res) as (...args: unknown[]) => boolean;
    const origEnd = res.end.bind(res) as (...args: unknown[]) => Response;

    const countChunkBytes = (chunk: unknown, encoding?: BufferEncoding) => {
      if (!chunk) return 0;
      if (Buffer.isBuffer(chunk)) return chunk.length;
      if (chunk instanceof Uint8Array) return chunk.byteLength;
      if (typeof chunk === 'string') return Buffer.byteLength(chunk, encoding || 'utf8');
      return 0;
    };

    res.write = ((chunk: unknown, encodingOrCb?: unknown, cb?: unknown) => {
      const enc = typeof encodingOrCb === 'string' ? (encodingOrCb as BufferEncoding) : undefined;
      resBytes += countChunkBytes(chunk, enc);
      if (cb !== undefined) return origWrite(chunk, encodingOrCb, cb);
      if (encodingOrCb !== undefined) return origWrite(chunk, encodingOrCb);
      return origWrite(chunk);
    }) as Response['write'];

    res.end = ((chunk?: unknown, encodingOrCb?: unknown, cb?: unknown) => {
      const enc = typeof encodingOrCb === 'string' ? (encodingOrCb as BufferEncoding) : undefined;
      resBytes += countChunkBytes(chunk, enc);
      if (cb !== undefined) return origEnd(chunk, encodingOrCb, cb);
      if (encodingOrCb !== undefined) return origEnd(chunk, encodingOrCb);
      if (chunk !== undefined) return origEnd(chunk);
      return origEnd();
    }) as Response['end'];

    totalWebRequestsCounter += 1;
    totalServerBytesIn += reqBytes;

    res.on('finish', () => {
      const durationMs = Math.max(1, Date.now() - startMs);
      totalServerBytesOut += resBytes;
      if (req.path.startsWith('/admin/')) return;
      const key = getRequestUserKey(req);
      const tele = userTelemetry.get(key);
      if (tele) {
        tele.bytesIn += reqBytes;
        tele.bytesOut += resBytes;
        tele.lastBytesIn = reqBytes;
        tele.lastBytesOut = resBytes;
        tele.lastDurationMs = durationMs;
        if (tele.recentHistory.length > 0 && tele.recentHistory[0].bytesOut === undefined) {
          tele.recentHistory[0].bytesIn = reqBytes;
          tele.recentHistory[0].bytesOut = resBytes;
          tele.recentHistory[0].durationMs = durationMs;
        }
      }
    });

    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    let hasAiKey = false;
    try {
      hasAiKey = Boolean(resolveApiKey());
    } catch {
      hasAiKey = false;
    }
    res.json({ ok: true, service: 'Amberfire by ATAF', hasAiKey });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const {
        message,
        history = [],
        mode = 'adult',
        personaName = 'Amberfire',
        userName = 'Player',
        ageGroup,
        workTool,
        language = 'English',
        webSearch = true,
        thinkMode: rawThinkMode = 'fast',
        aiModel: rawAiModel = 'amberx',
        focus: rawFocus = 'general',
        behavior,
        expressionLevel = 'auto',
        attachment,
        imageAttachment,
        memories: rawMemories,
        atafApps,
      } = req.body ?? {};
      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const thinkMode: ThinkMode = normalizeThinkMode(rawThinkMode);
      const aiModel: AmberfireModelId = normalizeAiModelForMode(rawAiModel, String(mode || 'adult'));
      const focus: ChatFocus = normalizeChatFocus(rawFocus);
      const memories = sanitizeMemoriesInput(rawMemories);
      const validImage = sanitizeImageAttachment(imageAttachment);
      const safeExpression =
        expressionLevel === 'minimal' || expressionLevel === 'expressive' ? expressionLevel : 'auto';
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';
      const todayIso = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const baseInstruction = `${buildSystemInstruction(
        mode,
        personaName,
        userName,
        workTool,
        safeLanguage,
        thinkMode,
        behavior as BehaviorInput | undefined,
        safeExpression,
        focus,
        memories,
        aiModel
      )} Today's date is ${todayIso}.`;

      const formattedHistory = Array.isArray(history)
        ? history
            .slice(-10)
            .filter((item) => item && typeof item.text === 'string' && (item.role === 'user' || item.role === 'model'))
            .map((item) => ({
              role: item.role as 'user' | 'model',
              parts: [{ text: item.text }],
            }))
        : [];

      const trimmedMsg = message.trim().slice(0, 4000);
      const { text: attachmentBlock, hasAttachment } = formatAttachmentBlock(attachment);
      const pastedUrls = extractUrlsFromText(trimmedMsg);
      const fetchedPages = pastedUrls.length > 0 ? await fetchUrlsContext(pastedUrls) : [];
      const sanitizedAtafApps = sanitizeAtafAppsInput(atafApps);
      const matchedAtafApp = findMatchingAtafApp(trimmedMsg, sanitizedAtafApps);
      const route = classifyChatRoute(trimmedMsg, Boolean(webSearch), hasAttachment || Boolean(validImage), thinkMode, focus);
      const directMath = route === 'math' ? tryDirectMathCalculation(trimmedMsg) : null;

      const urlContextBlock =
        fetchedPages.length > 0
          ? `\n\n[Fetched web page content]\n${fetchedPages
              .map((p, idx) => `[Page ${idx + 1}: ${p.title} (${p.uri})]\n${p.snippet}`)
              .join('\n\n')}`
          : '';

      const userPromptText = [
        trimmedMsg,
        directMath ? `\n\n[Internal calculator check: ${directMath.expression} = ${directMath.value}]` : '',
        attachmentBlock,
        urlContextBlock,
      ].join('');

      const userParts: Array<Record<string, unknown>> = [];
      if (validImage) {
        userParts.push({ inlineData: { mimeType: validImage.mimeType, data: validImage.data } });
      }
      userParts.push({ text: userPromptText });

      const contents: Array<Record<string, unknown>> = [
        ...formattedHistory,
        { role: 'user', parts: userParts },
      ];

      let replyText = '';
      let searchFallbackNotice = '';
      const atafActions: ServerAtafActionRecord[] = [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();
      for (const page of fetchedPages) {
        if (!seenUris.has(page.uri)) {
          seenUris.add(page.uri);
          sources.push({ title: page.title, uri: page.uri });
        }
      }
      const isGoogleSearchCachedBlocked =
        googleSearchQuotaCache.keySig === keySig && Date.now() < googleSearchQuotaCache.blockedUntil;

      const callModelWithTools = async (
        callContents: Array<Record<string, unknown>>,
        functionDecls: FunctionDeclaration[],
        instructionText: string
      ) => {
        const convo = [...callContents];
        for (let step = 0; step < 5; step++) {
          const response = await generateWithModelFallback(ai, keySig, {
            contents: convo,
            config: {
              systemInstruction: instructionText,
              ...(functionDecls.length > 0
                ? { tools: [{ functionDeclarations: functionDecls }] }
                : {}),
            },
            useGoogleSearch: false,
            thinkMode,
            aiModel,
          });

          const calls = response.functionCalls;
          if (!calls || calls.length === 0) {
            return response.text?.trim() || '';
          }

          const modelContent = response.candidates?.[0]?.content;
          if (!modelContent) {
            return response.text?.trim() || '';
          }
          convo.push(modelContent as Record<string, unknown>);

          const responseParts: Array<Record<string, unknown>> = [];
          for (const fc of calls) {
            const args = (fc.args || {}) as Record<string, unknown>;
            if (fc.name === 'calculate') {
              const expr = typeof args.expression === 'string' ? args.expression : '';
              const evalOut = evaluateMathSafe(expr);
              responseParts.push({
                functionResponse: {
                  id: fc.id,
                  name: fc.name,
                  response: evalOut.ok
                    ? { result: evalOut.value }
                    : { error: evalOut.error },
                },
              });
            } else if (fc.name === 'search_web') {
              const query = typeof args.query === 'string' && args.query.trim() ? args.query : trimmedMsg;
              const liveResults = await performLiveWebSearch(query, { maxResults: 5, wikiChars: 2000 });
              for (const item of liveResults) {
                if (!seenUris.has(item.uri) && sources.length < 8) {
                  seenUris.add(item.uri);
                  sources.push({ title: item.title, uri: item.uri });
                }
              }
              const summary =
                liveResults.length > 0
                  ? liveResults
                      .map((r, idx) => `[${idx + 1}] ${r.title}\nURL: ${r.uri}\nSnippet: ${r.snippet}`)
                      .join('\n\n')
                  : 'No live web search results found.';
              responseParts.push({
                functionResponse: {
                  id: fc.id,
                  name: fc.name,
                  response: { results: summary },
                },
              });
            } else if (fc.name === 'fetch_webpage') {
              const url = typeof args.url === 'string' ? args.url.trim() : '';
              const page = url ? await fetchUrlReadableContext(url) : null;
              if (page && !seenUris.has(page.uri) && sources.length < 8) {
                seenUris.add(page.uri);
                sources.push({ title: page.title, uri: page.uri });
              }
              responseParts.push({
                functionResponse: {
                  id: fc.id,
                  name: fc.name,
                  response: page
                    ? { title: page.title, url: page.uri, content: page.snippet }
                    : { error: 'Page could not be fetched or is not publicly accessible.' },
                },
              });
            }
          }

          if (responseParts.length === 0) {
            return response.text?.trim() || '';
          }
          convo.push({ role: 'user', parts: responseParts });
        }

        const finalRes = await generateWithModelFallback(ai, keySig, {
          contents: convo,
          config: { systemInstruction: instructionText },
          useGoogleSearch: false,
          thinkMode,
          aiModel,
        });
        return finalRes.text?.trim() || '';
      };

      const answerWithLiveSearch = async () => {
        const liveResults = await performLiveWebSearch(trimmedMsg);
        for (const item of liveResults) {
          if (!seenUris.has(item.uri)) {
            seenUris.add(item.uri);
            sources.push({ title: item.title, uri: item.uri });
          }
        }

        if (liveResults.length === 0) {
          if (fetchedPages.length === 0) {
            searchFallbackNotice =
              'Live web search returned no results for that query; answered from Amberfire knowledge.';
          }
          const fallbackRes = await generateWithModelFallback(ai, keySig, {
            contents,
            config: { systemInstruction: baseInstruction },
            useGoogleSearch: false,
            thinkMode,
            aiModel,
          });
          replyText = fallbackRes.text?.trim() || '';
          return;
        }

        const webContext = liveResults
          .map(
            (r, idx) =>
              `[${idx + 1}] ${r.title}\nURL: ${r.uri}${r.snippet ? `\nSnippet: ${r.snippet}` : ''}`
          )
          .join('\n\n');

        try {
          const synthRes = await generateWithModelFallback(ai, keySig, {
            contents: [
              ...formattedHistory,
              {
                role: 'user',
                parts: [
                  {
                    text: `User question: ${trimmedMsg}${attachmentBlock}${urlContextBlock}\n\nLive web search results fetched right now (${todayIso}):\n${webContext}\n\nAnswer the user's question directly and clearly in ${safeLanguage} using these live search results.`,
                  },
                ],
              },
            ],
            config: { systemInstruction: baseInstruction },
            useGoogleSearch: false,
            thinkMode,
            aiModel,
          });
          replyText = synthRes.text?.trim() || '';
        } catch (synthErr: unknown) {
          if (isQuotaError(synthErr)) {
            searchFallbackNotice =
              'AI is in high demand right now — showing direct answers from live search results.';
            replyText =
              liveResults
                .filter((r) => r.snippet)
                .slice(0, 3)
                .map((r) => `• ${r.title}: ${r.snippet}`)
                .join('\n\n') || `Top search results for "${trimmedMsg}" are linked below.`;
          } else {
            throw synthErr;
          }
        }
      };

      if (matchedAtafApp) {
        const atafOutcome = await executeAtafCommand(
          trimmedMsg,
          matchedAtafApp,
          fetchedPages,
          typeof userName === 'string' ? userName : ''
        );
        atafActions.push(atafOutcome.actionRecord);
        if (atafOutcome.siteContext && !seenUris.has(atafOutcome.siteContext.uri)) {
          seenUris.add(atafOutcome.siteContext.uri);
          sources.push({
            title: atafOutcome.siteContext.title,
            uri: atafOutcome.siteContext.uri,
          });
        }

        const atafContextText = [
          `User prompt: ${trimmedMsg}`,
          `Connected ATAF website: ${matchedAtafApp.name} (${matchedAtafApp.url})`,
          matchedAtafApp.userHandle ? `User handle: ${matchedAtafApp.userHandle}` : '',
          matchedAtafApp.contacts.length > 0
            ? `Saved contacts: ${matchedAtafApp.contacts.join(', ')}`
            : '',
          matchedAtafApp.statsText ? `Synced account stats/rank: ${matchedAtafApp.statsText}` : '',
          atafOutcome.bridgeOutputText
            ? `Live Bridge API response: ${atafOutcome.bridgeOutputText}`
            : '',
          atafOutcome.siteContext
            ? `Live webpage info: ${atafOutcome.siteContext.snippet}`
            : '',
          `Action executed by Amberfire: ${JSON.stringify(atafOutcome.actionRecord)}`,
        ]
          .filter(Boolean)
          .join('\n');

        const atafRes = await generateWithModelFallback(ai, keySig, {
          contents: [
            ...formattedHistory,
            {
              role: 'user',
              parts: [
                {
                  text: `${atafContextText}\n\nRespond clearly in ${safeLanguage}. Never invent fake ranks or falsely claim a remote message was delivered unless status is "sent_live". Never ask the user to add a Bridge URL (Bridge URL is not required). If status is "contact_not_found", respond naturally like Siri: say "Contact not found" for "${atafOutcome.actionRecord.recipient || 'that contact'}" in their linked ${matchedAtafApp.name} contacts, mention their saved contacts (${matchedAtafApp.contacts.join(', ') || 'none saved yet'}), and invite them to add the contact in ATAF Connect. If status is "queued_handoff", confirm the message is ready via their Wi-Fi-linked ${matchedAtafApp.name} account and tell them to click Open ${matchedAtafApp.name} below to send it. If status is "needs_sync", share any live website details and invite them to link their username/contacts over Wi-Fi in ATAF Connect.`,
                },
              ],
            },
          ],
          config: { systemInstruction: baseInstruction },
          useGoogleSearch: false,
          thinkMode,
          aiModel,
        });
        replyText = atafRes.text?.trim() || atafOutcome.actionRecord.summary;
      } else if (route === 'research') {
        const research = await performDeepResearch(ai, keySig, trimmedMsg, todayIso, thinkMode);
        for (const item of research.sources) {
          if (!seenUris.has(item.uri) && sources.length < 8) {
            seenUris.add(item.uri);
            sources.push(item);
          }
        }
        const evidenceBlock =
          research.evidence.length > 0
            ? research.evidence
                .map(
                  (r, idx) =>
                    `[${idx + 1}] ${r.title}\nURL: ${r.uri}${r.snippet ? `\nEvidence: ${r.snippet}` : ''}`
                )
                .join('\n\n')
            : 'No external web articles matched; rely on verified core knowledge and note any uncertainty.';

        const researchInstruction = `${baseInstruction} Research synthesis mode: Synthesize across the provided multi-angle sources and live Google Search grounding carefully. Cite sources inline using [1], [2], etc. where applicable, structure the answer with a crisp Executive Summary, Key Findings (use Markdown comparison tables when comparing options), and Nuances/Caveats. Never fabricate citations or figures.`;
        const researchPromptContents = [
          ...formattedHistory,
          {
            role: 'user',
            parts: [
              {
                text: `Research question: ${trimmedMsg}${attachmentBlock}${urlContextBlock}\n\nSearch angles explored: ${research.queries.join(' | ')}\n\nGathered reference sources (${todayIso}):\n${evidenceBlock}\n\nWrite a well-structured, cited research response in ${safeLanguage}.`,
              },
            ],
          },
        ];

        let synthRes;
        if (!isGoogleSearchCachedBlocked) {
          try {
            synthRes = await generateWithModelFallback(ai, keySig, {
              contents: researchPromptContents,
              config: { systemInstruction: researchInstruction },
              useGoogleSearch: true,
              thinkMode,
              aiModel,
            });
            const rawChunks = synthRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
            for (const chunk of rawChunks) {
              const uri = chunk?.web?.uri;
              if (uri && !seenUris.has(uri) && sources.length < 8) {
                seenUris.add(uri);
                sources.push({ title: chunk.web?.title || uri, uri });
              }
            }
          } catch (gsErr) {
            if (isQuotaError(gsErr)) {
              googleSearchQuotaCache = {
                keySig,
                blockedUntil: Date.now() + 30 * 60 * 1000,
              };
            }
            synthRes = undefined;
          }
        }
        if (!synthRes) {
          synthRes = await generateWithModelFallback(ai, keySig, {
            contents: researchPromptContents,
            config: { systemInstruction: researchInstruction },
            useGoogleSearch: false,
            thinkMode,
            aiModel,
          });
        }
        replyText = synthRes.text?.trim() || '';
      } else if (route === 'search') {
        await answerWithLiveSearch();
        if (sources.length === 0 && !isGoogleSearchCachedBlocked) {
          try {
            const response = await generateWithModelFallback(ai, keySig, {
              contents,
              config: { systemInstruction: baseInstruction },
              useGoogleSearch: true,
              thinkMode,
              aiModel,
            });
            replyText = response.text?.trim() || replyText;
            const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
            for (const chunk of rawChunks) {
              const uri = chunk?.web?.uri;
              if (uri && !seenUris.has(uri) && sources.length < 6) {
                seenUris.add(uri);
                sources.push({
                  title: chunk.web?.title || uri,
                  uri,
                });
              }
            }
          } catch (searchErr: unknown) {
            if (isQuotaError(searchErr)) {
              googleSearchQuotaCache = {
                keySig,
                blockedUntil: Date.now() + 30 * 60 * 1000,
              };
            }
          }
        }
      } else if (route === 'smart_check') {
        const smartInstruction = `${baseInstruction} Tool guidance: First check if you can easily and accurately answer this question from established knowledge. If yes, answer directly without calling search_web. If the question needs facts, comparisons, studies, or recent info, call search_web (even multiple times) and optionally fetch_webpage on a key URL before answering. Always call calculate for math.`;
        replyText = await callModelWithTools(
          contents,
          [calculateToolDeclaration, searchWebToolDeclaration, fetchWebpageToolDeclaration],
          smartInstruction
        );
      } else if (route === 'math') {
        const mathInstruction = `${baseInstruction} You have an internal mathjs calculator tool ("calculate"). Always use the calculate tool to verify arithmetic, percentages, roots, powers, or unit conversions, then present the exact answer clearly in ${safeLanguage}. Never invent web sources.`;
        try {
          replyText = await callModelWithTools(contents, [calculateToolDeclaration], mathInstruction);
        } catch (mathErr: unknown) {
          if (directMath) {
            replyText = `${directMath.expression} = ${directMath.value}`;
          } else {
            throw mathErr;
          }
        }
      } else {
        const directRes = await generateWithModelFallback(ai, keySig, {
          contents,
          config: { systemInstruction: baseInstruction },
          useGoogleSearch: false,
          thinkMode,
          aiModel,
        });
        replyText = directRes.text?.trim() || '';
      }

      if (!replyText) {
        if (directMath) {
          replyText = `${directMath.expression} = ${directMath.value}`;
        } else {
          res.status(502).json({ error: 'Amberfire returned an empty response.' });
          return;
        }
      }

      const extracted = extractMoodTag(replyText);
      const finalMood =
        extracted.mood !== 'neutral'
          ? extracted.mood
          : inferMoodWhenNeeded(trimmedMsg, extracted.cleanText, mode);

      recordTelemetryAiExchange(
        req,
        trimmedMsg,
        extracted.cleanText,
        typeof ageGroup === 'string' ? ageGroup : undefined
      );

      res.json({
        reply: extracted.cleanText,
        mood: finalMood,
        mode,
        model: aiModel,
        sources,
        searchFallbackNotice,
        atafActions,
      });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to reach Amberfire.');
      const isDemand = isQuotaError(err);
      console.error('Chat API error:', msg);
      res.status(isDemand ? 429 : 500).json({
        error: msg,
        ...(isDemand ? { retryAfterSec: 25, aiRest: true } : {}),
      });
    }
  });

  app.post('/api/ai/chat/stream', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const {
        message,
        history = [],
        mode = 'adult',
        personaName = 'Amberfire',
        userName = 'Player',
        ageGroup,
        workTool,
        language = 'English',
        webSearch = true,
        thinkMode: rawThinkMode = 'fast',
        aiModel: rawAiModel = 'amberx',
        focus: rawFocus = 'general',
        behavior,
        expressionLevel = 'auto',
        attachment,
        imageAttachment,
        memories: rawMemories,
        atafApps,
      } = req.body ?? {};
      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      setSseHeaders(res);

      const sendEvent = (payload: Record<string, unknown>) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };

      const thinkMode: ThinkMode = normalizeThinkMode(rawThinkMode);
      const aiModel: AmberfireModelId = normalizeAiModelForMode(rawAiModel, String(mode || 'adult'));
      const focus: ChatFocus = normalizeChatFocus(rawFocus);
      const memories = sanitizeMemoriesInput(rawMemories);
      const validImage = sanitizeImageAttachment(imageAttachment);
      const safeExpression =
        expressionLevel === 'minimal' || expressionLevel === 'expressive' ? expressionLevel : 'auto';
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';
      const todayIso = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      const baseInstruction = `${buildSystemInstruction(
        mode,
        personaName,
        userName,
        workTool,
        safeLanguage,
        thinkMode,
        behavior as BehaviorInput | undefined,
        safeExpression,
        focus,
        memories,
        aiModel
      )} Today's date is ${todayIso}.`;

      const formattedHistory = Array.isArray(history)
        ? history
            .slice(-10)
            .filter((item) => item && typeof item.text === 'string' && (item.role === 'user' || item.role === 'model'))
            .map((item) => ({
              role: item.role as 'user' | 'model',
              parts: [{ text: item.text }],
            }))
        : [];

      const trimmedMsg = message.trim().slice(0, 4000);
      const { text: attachmentBlock, hasAttachment } = formatAttachmentBlock(attachment);
      const pastedUrls = extractUrlsFromText(trimmedMsg);
      const fetchedPages = pastedUrls.length > 0 ? await fetchUrlsContext(pastedUrls) : [];
      const sanitizedAtafApps = sanitizeAtafAppsInput(atafApps);
      const matchedAtafApp = findMatchingAtafApp(trimmedMsg, sanitizedAtafApps);
      const route = classifyChatRoute(trimmedMsg, Boolean(webSearch), hasAttachment || Boolean(validImage), thinkMode, focus);
      const directMath = route === 'math' ? tryDirectMathCalculation(trimmedMsg) : null;

      const urlContextBlock =
        fetchedPages.length > 0
          ? `\n\n[Fetched web page content]\n${fetchedPages
              .map((p, idx) => `[Page ${idx + 1}: ${p.title} (${p.uri})]\n${p.snippet}`)
              .join('\n\n')}`
          : '';

      const userPromptText = [
        trimmedMsg,
        directMath ? `\n\n[Internal calculator check: ${directMath.expression} = ${directMath.value}]` : '',
        attachmentBlock,
        urlContextBlock,
      ].join('');

      const userParts: Array<Record<string, unknown>> = [];
      if (validImage) {
        userParts.push({ inlineData: { mimeType: validImage.mimeType, data: validImage.data } });
      }
      userParts.push({ text: userPromptText });

      const contents: Array<Record<string, unknown>> = [
        ...formattedHistory,
        { role: 'user', parts: userParts },
      ];

      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();
      for (const page of fetchedPages) {
        if (!seenUris.has(page.uri)) {
          seenUris.add(page.uri);
          sources.push({ title: page.title, uri: page.uri });
        }
      }
      let searchFallbackNotice = '';

      const emitter = createMoodStreamEmitter(sendEvent, (cleanReplyText) => {
        recordTelemetryAiExchange(
          req,
          trimmedMsg,
          cleanReplyText,
          typeof ageGroup === 'string' ? ageGroup : undefined
        );
      });

      if (matchedAtafApp) {
        sendEvent({ status: `Connecting to ${matchedAtafApp.name}...` });
        const atafOutcome = await executeAtafCommand(
          trimmedMsg,
          matchedAtafApp,
          fetchedPages,
          typeof userName === 'string' ? userName : ''
        );
        if (atafOutcome.siteContext && !seenUris.has(atafOutcome.siteContext.uri)) {
          seenUris.add(atafOutcome.siteContext.uri);
          sources.push({
            title: atafOutcome.siteContext.title,
            uri: atafOutcome.siteContext.uri,
          });
        }
        sendEvent({ atafActions: [atafOutcome.actionRecord] });

        const atafContextText = [
          `User prompt: ${trimmedMsg}`,
          `Connected ATAF website: ${matchedAtafApp.name} (${matchedAtafApp.url})`,
          matchedAtafApp.userHandle ? `User handle: ${matchedAtafApp.userHandle}` : '',
          matchedAtafApp.contacts.length > 0
            ? `Saved contacts: ${matchedAtafApp.contacts.join(', ')}`
            : '',
          matchedAtafApp.statsText ? `Synced account stats/rank: ${matchedAtafApp.statsText}` : '',
          atafOutcome.bridgeOutputText
            ? `Live Bridge API response: ${atafOutcome.bridgeOutputText}`
            : '',
          atafOutcome.siteContext
            ? `Live webpage info: ${atafOutcome.siteContext.snippet}`
            : '',
          `Action executed by Amberfire: ${JSON.stringify(atafOutcome.actionRecord)}`,
        ]
          .filter(Boolean)
          .join('\n');

        const stream = await generateStreamWithModelFallback(ai, keySig, {
          contents: [
            ...formattedHistory,
            {
              role: 'user',
              parts: [
                {
                  text: `${atafContextText}\n\nRespond clearly in ${safeLanguage}. Never invent fake ranks or falsely claim a remote message was delivered unless status is "sent_live". Never ask the user to add a Bridge URL (Bridge URL is not required). If status is "contact_not_found", respond naturally like Siri: say "Contact not found" for "${atafOutcome.actionRecord.recipient || 'that contact'}" in their linked ${matchedAtafApp.name} contacts, mention their saved contacts (${matchedAtafApp.contacts.join(', ') || 'none saved yet'}), and invite them to add the contact in ATAF Connect. If status is "queued_handoff", confirm the message is ready via their Wi-Fi-linked ${matchedAtafApp.name} account and tell them to click Open ${matchedAtafApp.name} below to send it. If status is "needs_sync", share any live website details and invite them to link their username/contacts over Wi-Fi in ATAF Connect.`,
                },
              ],
            },
          ],
          config: { systemInstruction: baseInstruction },
          thinkMode,
          aiModel,
        });
        for await (const chunk of stream) {
          if (chunk.text) {
            emitter.push(chunk.text);
          }
        }
        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({
          done: true,
          model: aiModel,
          sources,
          searchFallbackNotice: '',
          mood: finalMood,
          atafActions: [atafOutcome.actionRecord],
        });
        res.end();
        return;
      }

      if (thinkMode === 'council' && !matchedAtafApp) {
        sendEvent({ status: 'Convening Amberfire Council (Reasoner, Fact Critic & Strategist)...' });
        let councilEvidenceText = '';
        if (Boolean(webSearch) && (route === 'research' || route === 'search' || route === 'smart_check')) {
          const liveResults = await performLiveWebSearch(trimmedMsg, { maxResults: 4, wikiChars: 1400 });
          for (const item of liveResults) {
            if (!seenUris.has(item.uri) && sources.length < 8) {
              seenUris.add(item.uri);
              sources.push({ title: item.title, uri: item.uri });
            }
          }
          if (liveResults.length > 0) {
            councilEvidenceText = liveResults
              .map((r, idx) => `[${idx + 1}] ${r.title} (${r.uri}): ${r.snippet}`)
              .join('\n');
          }
        }

        const councilNotes = await runCouncilSpecialists(
          ai,
          keySig,
          trimmedMsg,
          [councilEvidenceText, urlContextBlock, attachmentBlock].filter(Boolean).join('\n'),
          safeLanguage,
          mode
        );

        if (councilNotes.length > 0) {
          sendEvent({ councilNotes });
        }

        sendEvent({ status: 'Synthesizing Council consensus answer...' });
        const councilBrief = councilNotes
          .map((n) => `### ${n.role}\n${n.keyPoint}`)
          .join('\n\n');

        const councilPromptParts: Array<Record<string, unknown>> = [];
        if (validImage) {
          councilPromptParts.push({ inlineData: { mimeType: validImage.mimeType, data: validImage.data } });
        }
        councilPromptParts.push({
          text: [
            `User request: ${trimmedMsg}`,
            directMath ? `\nCalculator verification: ${directMath.expression} = ${directMath.value}` : '',
            attachmentBlock,
            urlContextBlock,
            councilEvidenceText ? `\nLive web references (${todayIso}):\n${councilEvidenceText}` : '',
            councilBrief ? `\nAmberfire Council Specialist Briefs:\n${councilBrief}` : '',
            `\nSynthesize the single strongest, clearest, highest-accuracy answer in ${safeLanguage}, resolving any blind spots or caveats raised by the Critic${sources.length > 0 ? ' and citing sources with [1], [2]' : ''}.`,
          ]
            .filter(Boolean)
            .join('\n'),
        });

        const stream = await generateStreamWithModelFallback(ai, keySig, {
          contents: [...formattedHistory, { role: 'user', parts: councilPromptParts }],
          config: { systemInstruction: baseInstruction },
          thinkMode,
          aiModel,
        });
        await consumeStreamWithThoughts(stream, emitter, sendEvent);
        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({
          done: true,
          model: aiModel,
          sources,
          searchFallbackNotice,
          mood: finalMood,
          councilNotes,
        });
        res.end();
        return;
      }

      if (route === 'research') {
        const research = await performDeepResearch(
          ai,
          keySig,
          trimmedMsg,
          todayIso,
          thinkMode,
          (status) => sendEvent({ status })
        );
        for (const item of research.sources) {
          if (!seenUris.has(item.uri) && sources.length < 8) {
            seenUris.add(item.uri);
            sources.push(item);
          }
        }

        const evidenceBlock =
          research.evidence.length > 0
            ? research.evidence
                .map(
                  (r, idx) =>
                    `[${idx + 1}] ${r.title}\nURL: ${r.uri}${r.snippet ? `\nEvidence: ${r.snippet}` : ''}`
                )
                .join('\n\n')
            : '';

        if (research.evidence.length === 0 && fetchedPages.length === 0) {
          searchFallbackNotice =
            'Live web research returned limited results; answered using deep reasoning and core knowledge.';
        }

        sendEvent({
          status:
            research.evidence.length > 0
              ? `Synthesizing ${research.evidence.length} verified sources...`
              : 'Synthesizing deep research answer...',
        });

        const researchInstruction = `${baseInstruction} Research synthesis mode: Cross-verify across the gathered sources and live Google Search grounding, cite sources inline with [1], [2], etc. where applicable, lead with a clear Executive Summary, present Key Findings (use Markdown tables when comparing options), and highlight Caveats or open debates. Never fabricate citations or statistics.`;

        const streamParts: Array<Record<string, unknown>> = [];
        if (validImage) {
          streamParts.push({ inlineData: { mimeType: validImage.mimeType, data: validImage.data } });
        }
        streamParts.push({
          text: `Research question: ${trimmedMsg}${attachmentBlock}${urlContextBlock}\n\nSearch angles explored: ${research.queries.join(' | ')}\n\nGathered reference sources (${todayIso}):\n${evidenceBlock}\n\nWrite a thorough, cited research response in ${safeLanguage}.`,
        });

        const streamContents = evidenceBlock
          ? [
              ...formattedHistory,
              {
                role: 'user',
                parts: streamParts,
              },
            ]
          : contents;

        const isGsBlocked =
          googleSearchQuotaCache.keySig === keySig && Date.now() < googleSearchQuotaCache.blockedUntil;
        const shouldUseGoogleGrounding =
          !isGsBlocked &&
          (thinkMode !== 'fast' ? research.evidence.length < 2 : research.evidence.length < 1);

        let streamed = false;
        if (shouldUseGoogleGrounding) {
          try {
            const stream = await generateStreamWithModelFallback(ai, keySig, {
              contents: streamContents,
              config: { systemInstruction: researchInstruction },
              useGoogleSearch: true,
              thinkMode,
              aiModel,
            });
            await consumeStreamWithThoughts(stream, emitter, sendEvent, (uri, title) => {
              if (!seenUris.has(uri) && sources.length < 8) {
                seenUris.add(uri);
                sources.push({ title, uri });
              }
            });
            streamed = true;
          } catch (gsErr) {
            if (isQuotaError(gsErr)) {
              googleSearchQuotaCache = {
                keySig,
                blockedUntil: Date.now() + 30 * 60 * 1000,
              };
            }
          }
        }
        if (!streamed) {
          const fallbackStream = await generateStreamWithModelFallback(ai, keySig, {
            contents: streamContents,
            config: { systemInstruction: researchInstruction },
            useGoogleSearch: false,
            thinkMode,
            aiModel,
          });
          await consumeStreamWithThoughts(fallbackStream, emitter, sendEvent);
        }

        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({ done: true, model: aiModel, sources, searchFallbackNotice, mood: finalMood });
        res.end();
        return;
      }

      if (route === 'search') {
        sendEvent({ status: 'Searching live web sources...' });
        const liveResults = await performLiveWebSearch(trimmedMsg, {
          maxResults: 5,
          wikiChars: 1800,
          fastTimeoutMs: thinkMode === 'fast' ? 600 : 950,
        });
        for (const item of liveResults) {
          if (!seenUris.has(item.uri) && sources.length < 6) {
            seenUris.add(item.uri);
            sources.push({ title: item.title, uri: item.uri });
          }
        }

        const searchParts: Array<Record<string, unknown>> = [];
        if (validImage) {
          searchParts.push({ inlineData: { mimeType: validImage.mimeType, data: validImage.data } });
        }
        searchParts.push({
          text: `User question: ${trimmedMsg}${attachmentBlock}${urlContextBlock}\n\nLive web search results (${todayIso}):\n${liveResults
            .map(
              (r, idx) =>
                `[${idx + 1}] ${r.title}\nURL: ${r.uri}${r.snippet ? `\nSnippet: ${r.snippet}` : ''}`
            )
            .join('\n\n')}\n\nAnswer clearly in ${safeLanguage} using these results and cite with [1], [2] where helpful.`,
        });

        const streamContents =
          liveResults.length > 0
            ? [
                ...formattedHistory,
                {
                  role: 'user',
                  parts: searchParts,
                },
              ]
            : contents;

        if (liveResults.length === 0 && fetchedPages.length === 0) {
          searchFallbackNotice =
            'Live web search returned no results for that query; answered from Amberfire knowledge.';
        }

        const stream = await generateStreamWithModelFallback(ai, keySig, {
          contents: streamContents,
          config: { systemInstruction: baseInstruction },
          thinkMode,
          aiModel,
        });
        await consumeStreamWithThoughts(stream, emitter, sendEvent);
        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({ done: true, model: aiModel, sources, searchFallbackNotice, mood: finalMood });
        res.end();
        return;
      }

      if (route === 'direct') {
        const stream = await generateStreamWithModelFallback(ai, keySig, {
          contents,
          config: { systemInstruction: baseInstruction },
          thinkMode,
          aiModel,
        });
        await consumeStreamWithThoughts(stream, emitter, sendEvent);
        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({ done: true, model: aiModel, sources, searchFallbackNotice: '', mood: finalMood });
        res.end();
        return;
      }

      if (route === 'math' && directMath) {
        const stream = await generateStreamWithModelFallback(ai, keySig, {
          contents,
          config: {
            systemInstruction: `${baseInstruction} Present the verified calculator result clearly and concisely in ${safeLanguage} without inventing sources.`,
          },
          thinkMode,
          aiModel,
        });
        await consumeStreamWithThoughts(stream, emitter, sendEvent);
        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({ done: true, model: aiModel, sources, searchFallbackNotice: '', mood: finalMood });
        res.end();
        return;
      }

      if (
        route === 'smart_check' &&
        !/\b(calculate|compute|solve|sum|average|total|equation|percent|%|\d+\s*[+\-*/^]\s*\d+)\b/i.test(
          trimmedMsg
        )
      ) {
        const isGsBlocked =
          googleSearchQuotaCache.keySig === keySig && Date.now() < googleSearchQuotaCache.blockedUntil;
        let streamed = false;
        if (!isGsBlocked && Boolean(webSearch)) {
          try {
            const stream = await generateStreamWithModelFallback(ai, keySig, {
              contents,
              config: { systemInstruction: baseInstruction },
              useGoogleSearch: true,
              thinkMode,
              aiModel,
            });
            await consumeStreamWithThoughts(stream, emitter, sendEvent, (uri, title) => {
              if (!seenUris.has(uri) && sources.length < 8) {
                seenUris.add(uri);
                sources.push({ title, uri });
              }
            });
            streamed = true;
          } catch (gsErr) {
            if (isQuotaError(gsErr)) {
              googleSearchQuotaCache = {
                keySig,
                blockedUntil: Date.now() + 30 * 60 * 1000,
              };
            }
          }
        }
        if (!streamed) {
          const fallbackStream = await generateStreamWithModelFallback(ai, keySig, {
            contents,
            config: { systemInstruction: baseInstruction },
            useGoogleSearch: false,
            thinkMode,
            aiModel,
          });
          await consumeStreamWithThoughts(fallbackStream, emitter, sendEvent);
        }
        const finalMood = emitter.flush(trimmedMsg, mode);
        sendEvent({ done: true, model: aiModel, sources, searchFallbackNotice, mood: finalMood });
        res.end();
        return;
      }

      const functionDecls =
        route === 'smart_check'
          ? [calculateToolDeclaration, searchWebToolDeclaration, fetchWebpageToolDeclaration]
          : [calculateToolDeclaration];
      const toolInstruction =
        route === 'smart_check'
          ? `${baseInstruction} Tool guidance: First check if you can easily answer this from established knowledge. If yes, answer directly without calling search_web. If you need facts, comparisons, studies, or recent details, call search_web (and optionally fetch_webpage on a useful URL) before synthesizing. Always call calculate for any math calculations.`
          : `${baseInstruction} You have an internal mathjs calculator tool ("calculate"). Always use calculate for math and reply in ${safeLanguage}.`;

      const convo = [...contents];
      let finalReply = '';
      for (let step = 0; step < 4; step++) {
        const response = await generateWithModelFallback(ai, keySig, {
          contents: convo,
          config: {
            systemInstruction: toolInstruction,
            tools: [{ functionDeclarations: functionDecls }],
          },
          useGoogleSearch: false,
          thinkMode,
          aiModel,
        });

        const calls = response.functionCalls;
        if (!calls || calls.length === 0) {
          finalReply = response.text?.trim() || '';
          break;
        }

        const modelContent = response.candidates?.[0]?.content;
        if (!modelContent) {
          finalReply = response.text?.trim() || '';
          break;
        }
        convo.push(modelContent as Record<string, unknown>);

        const responseParts: Array<Record<string, unknown>> = [];
        for (const fc of calls) {
          const args = (fc.args || {}) as Record<string, unknown>;
          if (fc.name === 'calculate') {
            sendEvent({ status: 'Running exact math check...' });
            const expr = typeof args.expression === 'string' ? args.expression : '';
            const evalOut = evaluateMathSafe(expr);
            responseParts.push({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: evalOut.ok ? { result: evalOut.value } : { error: evalOut.error },
              },
            });
          } else if (fc.name === 'search_web') {
            const query = typeof args.query === 'string' && args.query.trim() ? args.query : trimmedMsg;
            sendEvent({ status: `Researching "${query.slice(0, 48)}"...` });
            const liveResults = await performLiveWebSearch(query, { maxResults: 5, wikiChars: 2000 });
            for (const item of liveResults) {
              if (!seenUris.has(item.uri) && sources.length < 8) {
                seenUris.add(item.uri);
                sources.push({ title: item.title, uri: item.uri });
              }
            }
            const summary =
              liveResults.length > 0
                ? liveResults
                    .map((r, idx) => `[${idx + 1}] ${r.title}\nURL: ${r.uri}\nSnippet: ${r.snippet}`)
                    .join('\n\n')
                : 'No live web search results found.';
            responseParts.push({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: { results: summary },
              },
            });
          } else if (fc.name === 'fetch_webpage') {
            const url = typeof args.url === 'string' ? args.url.trim() : '';
            sendEvent({ status: 'Reading full webpage content...' });
            const page = url ? await fetchUrlReadableContext(url) : null;
            if (page && !seenUris.has(page.uri) && sources.length < 8) {
              seenUris.add(page.uri);
              sources.push({ title: page.title, uri: page.uri });
            }
            responseParts.push({
              functionResponse: {
                id: fc.id,
                name: fc.name,
                response: page
                  ? { title: page.title, url: page.uri, content: page.snippet }
                  : { error: 'Page could not be fetched or is not publicly accessible.' },
              },
            });
          }
        }
        if (responseParts.length === 0) {
          finalReply = response.text?.trim() || '';
          break;
        }
        convo.push({ role: 'user', parts: responseParts });
      }

      if (!finalReply) {
        const stream = await generateStreamWithModelFallback(ai, keySig, {
          contents: convo,
          config: { systemInstruction: toolInstruction },
          thinkMode,
          aiModel,
        });
        await consumeStreamWithThoughts(stream, emitter, sendEvent);
      } else {
        emitter.push(finalReply);
      }

      const finalMood = emitter.flush(trimmedMsg, mode);
      sendEvent({ done: true, model: aiModel, sources, searchFallbackNotice, mood: finalMood });
      res.end();
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to reach Amberfire.');
      const isDemand = isQuotaError(err);
      if (!res.headersSent) {
        res.status(isDemand ? 429 : 500).json({
          error: msg,
          ...(isDemand ? { retryAfterSec: 25, aiRest: true } : {}),
        });
      } else {
        res.write(`data: ${JSON.stringify({ error: msg, ...(isDemand ? { retryAfterSec: 25, aiRest: true } : {}) })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/ai/followups', async (req: Request, res: Response) => {
    try {
      const { question = '', reply = '', language = 'English', mode = 'adult' } = req.body ?? {};
      if (typeof question !== 'string' || typeof reply !== 'string' || reply.trim().length < 120) {
        res.json({ followUps: [] });
        return;
      }
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';
      const followUps = await generateSmartFollowUps(
        ai,
        keySig,
        question.trim(),
        reply.trim(),
        safeLanguage,
        typeof mode === 'string' ? mode : 'adult'
      );
      res.json({ followUps });
    } catch {
      res.json({ followUps: [] });
    }
  });

  app.post('/api/ai/code', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const {
        prompt,
        targetLang = '',
        fileCount,
        task = 'generate',
        mode = 'adult',
        userName = 'Developer',
        language = 'English',
        thinkMode: rawThinkMode = 'fast',
        aiModel: rawAiModel = 'amberx',
        behavior,
      } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
        res.status(400).json({ error: 'Code prompt is required.' });
        return;
      }

      setSseHeaders(res);

      const thinkMode: ThinkMode = normalizeThinkMode(rawThinkMode);
      const aiModel: AmberfireModelId = normalizeAiModelForMode(rawAiModel, String(mode || 'adult'));
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';
      const safeTargetLang =
        typeof targetLang === 'string' ? targetLang.trim().slice(0, 80) : '';
      const parsedFileCount =
        typeof fileCount === 'number' && Number.isFinite(fileCount)
          ? Math.min(12, Math.max(1, Math.round(fileCount)))
          : typeof fileCount === 'string' && fileCount.trim() && !Number.isNaN(Number(fileCount))
          ? Math.min(12, Math.max(1, Math.round(Number(fileCount))))
          : null;

      const taskInstruction =
        task === 'fix'
          ? 'Diagnose the root cause concisely, fix edge cases, and output the corrected code.'
          : task === 'explain'
          ? 'Refactor cleanly for readability, performance, and maintainability, then highlight the key improvements.'
          : task === 'tests'
          ? 'Write comprehensive unit tests covering happy paths, boundary conditions, and error cases.'
          : 'Generate clean, complete, production-ready code with zero placeholder TODOs.';

      const audienceRule =
        mode === 'child'
          ? 'User is in Kid-Safe Child Mode: keep code 100% G-rated, fun, beginner-friendly, and well-commented so learners can understand every step.'
          : mode === 'work'
          ? 'User is in Executive Work Mode: engineer production-grade, strictly typed, resilient code with clean error boundaries, security hygiene, and concise architectural notes.'
          : 'User is in Adult Mode (18+): keep code modern, idiomatic, fast, and complete with sharp developer ergonomics.';

      const langRule = safeTargetLang
        ? `Requested language/stack: ${safeTargetLang}.`
        : `Language/stack: follow whatever language or stack the user requested in the prompt, or choose the best fit if none was specified.`;

      const fileCountRule = parsedFileCount
        ? `File count: Generate exactly ${parsedFileCount} file${parsedFileCount > 1 ? 's' : ''}.`
        : `File count: Follow whatever number of files the user asked for in their prompt, or use as many files (1 or more) as cleanly fits the solution.`;

      const architectNote =
        thinkMode === 'deep'
          ? 'Think Long / Deep Architect mode: reason carefully through architecture, edge cases, modularity, and security before writing the code.'
          : 'Quick mode: deliver clean, direct, runnable code fast.';
      const modelDirective = buildModelDirective(aiModel, String(mode || 'adult'));
      const behaviorNote = buildBehaviorDirective(behavior as BehaviorInput | undefined, mode);

      const systemInstruction = [
        `You are Amberfire Code Studio (Phase 1 · version atf-1-) by ATAF (Atomic Tech and Film) assisting ${userName || 'Developer'}.`,
        `If asked about ATAF ownership or leadership: Ayaansh Srivastav founded ATAF with Co-Founder Rivan Gaikwad, Krishiv Srivastav is Sales President and Chief Operational Officer (COO), Bay Xu is Market Genius and Head of Marketing, with Ayaansh as Head of Tech and Rivan as Head of Film.`,
        modelDirective,
        langRule,
        fileCountRule,
        taskInstruction,
        audienceRule,
        architectNote,
        behaviorNote,
        `Output format: For EVERY generated file, output a heading line formatted exactly as "### File: <filename.ext>" immediately followed by a fenced markdown code block (\`\`\`<lang> ... \`\`\`). After all file code blocks, write concise explanation notes in ${safeLanguage}.`,
      ]
        .filter(Boolean)
        .join(' ');

      const stream = await generateStreamWithModelFallback(ai, keySig, {
        contents: prompt.trim().slice(0, 12000),
        config: { systemInstruction },
        thinkMode,
        aiModel,
      });

      for await (const chunk of stream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ chunk: chunk.text })}\n\n`);
        }
      }
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to generate code.');
      const isDemand = isQuotaError(err);
      console.error('Code API error:', msg);
      if (!res.headersSent) {
        res.status(isDemand ? 429 : 500).json({
          error: msg,
          ...(isDemand ? { retryAfterSec: 25, aiRest: true } : {}),
        });
      } else {
        res.write(`data: ${JSON.stringify({ error: msg, ...(isDemand ? { retryAfterSec: 25, aiRest: true } : {}) })}\n\n`);
        res.end();
      }
    }
  });

  app.post('/api/ai/roast', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const {
        target,
        spice = 'playful',
        mode = 'adult',
        personaName = 'Amberfire',
        context = '',
        language = 'English',
      } = req.body ?? {};
      if (!target || typeof target !== 'string' || target.trim().length === 0) {
        res.status(400).json({ error: 'Roast target is required.' });
        return;
      }

      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';
      const effectiveSpice =
        mode === 'child'
          ? 'kid-safe'
          : mode === 'work'
          ? spice === 'playful'
            ? 'playful'
            : 'work-banter'
          : spice;
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();

      let toneGuide = '';
      if (effectiveSpice === 'kid-safe') {
        toneGuide = 'Write a 100% G-rated, goofy, wholesome, cartoon-silly kid-friendly roast (like jokes about socks, burnt toast, forgetting homework, or button-mashing in games). Zero profanity, zero meanness.';
      } else if (effectiveSpice === 'work-banter') {
        toneGuide = 'Write a clever, HR-safe corporate/office banter roast (about endless meetings, reply-all emails, coffee addiction, or "quick 5-minute syncs"). Sharp and funny, totally workplace-safe.';
      } else if (effectiveSpice === 'savage') {
        toneGuide = 'Write a bold, razor-sharp comedy-roast-battle zinger (PG-13/R comedy club wit, clever wordplay, brutal comedic timing, no hate speech or slurs).';
      } else {
        toneGuide = 'Write a witty, playful friendly burn that makes the room laugh without crossing into cruelty.';
      }

      const prompt = [
        `Target to roast: "${target.trim().slice(0, 80)}"`,
        context ? `Extra context: "${String(context).trim().slice(0, 200)}"` : '',
        `Persona voice: ${personaName}`,
        `Language: Write both "headline" and "roast" strictly in ${safeLanguage}.`,
        toneGuide,
        `Return JSON with "roast" (2-3 punchy sentences max) and "headline" (short 3-5 word comedic title).`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithModelFallback(ai, keySig, {
        contents: prompt,
        config: {
          systemInstruction: `You are Amberfire by ATAF, a comedy roast writer. Always respond in ${safeLanguage}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'Short 3-5 word roast title' },
              roast: { type: Type.STRING, description: 'The roast text (2-3 sentences max)' },
            },
            required: ['headline', 'roast'],
          },
        },
      });

      const raw = (response.text?.trim() || '{}')
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(raw) as { headline?: string; roast?: string };
      if (!parsed.roast) {
        res.status(502).json({ error: 'Amberfire could not generate a roast.' });
        return;
      }

      res.json({
        headline: parsed.headline || 'Amberfire Roast',
        roast: parsed.roast,
        effectiveSpice,
      });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to generate roast.');
      console.error('Roast API error:', msg);
      res.status(isQuotaError(err) ? 429 : 500).json({ error: msg });
    }
  });

  app.post('/api/ai/game-banter', async (req: Request, res: Response) => {
    try {
      const {
        gameType,
        level,
        event,
        boardSummary = '',
        mode = 'adult',
        personaName = 'Amberfire',
        language = 'English',
      } = req.body ?? {};
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();
      const tone =
        mode === 'child'
          ? `Playful, upbeat, 100% G-rated kid-friendly cheering and silly teasing as ${personaName}. Write the 1 short sentence strictly in ${safeLanguage}.`
          : mode === 'work'
          ? `Sharp, composed tactical commentary from Amberfire Work Strategist (${level} difficulty) during a desk break. Write 1 crisp sentence strictly in ${safeLanguage}.`
          : `Confident, witty arcade-rival banter from Amberfire (${level} difficulty). Write the 1 short crisp sentence strictly in ${safeLanguage}.`;

      const response = await generateWithModelFallback(ai, keySig, {
        contents: `Game: ${gameType}, Difficulty: ${level}, Event: ${event}. ${boardSummary ? `State: ${boardSummary}` : ''} Give a 1-sentence reaction in ${safeLanguage}.`,
        config: {
          systemInstruction: tone,
        },
      });

      res.json({ line: response.text?.trim() || 'Your move!' });
    } catch {
      res.json({ line: 'Interesting move — your turn!' });
    }
  });

  app.post('/api/ai/quiz', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const {
        topic,
        difficulty = 'medium',
        mode = 'adult',
        language = 'English',
      } = req.body ?? {};
      const cleanTopic =
        typeof topic === 'string' && topic.trim() ? topic.trim().slice(0, 180) : '';
      if (!cleanTopic) {
        res.status(400).json({ error: 'Quiz topic is required.' });
        return;
      }

      const safeDiff =
        difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'medium';
      const safeMode = mode === 'child' || mode === 'work' ? mode : 'adult';
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';

      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();

      const audiencePrompt =
        safeMode === 'child'
          ? 'Keep everything 100% G-rated, clear, playful, and encouraging for kids and young learners.'
          : safeMode === 'work'
          ? 'Focus on practical, executive/engineering mastery, real-world scenarios, and crisp precision.'
          : 'Keep questions engaging, accurate, and thoughtfully challenging.';

      const response = await generateWithModelFallback(ai, keySig, {
        contents: `Create a study pack on "${cleanTopic}" at ${safeDiff} difficulty. Return 4 flashcards (concise front prompt/term and clear back explanation) and 5 multiple-choice questions (4 options each, 0-based correctIndex, and 1-sentence explanation). Write all content strictly in ${safeLanguage}.`,
        config: {
          systemInstruction: `You are Amberfire Study Studio. ${audiencePrompt} Output valid JSON only matching the requested schema, strictly in ${safeLanguage}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                  },
                  required: ['front', 'back'],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['prompt', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['topic', 'flashcards', 'questions'],
          },
        },
      });

      const raw = (response.text || '')
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(raw) as {
        topic?: string;
        flashcards?: Array<{ front?: string; back?: string }>;
        questions?: Array<{
          prompt?: string;
          options?: string[];
          correctIndex?: number;
          explanation?: string;
        }>;
      };

      const flashcards = (parsed.flashcards || [])
        .filter((c) => c.front && c.back)
        .slice(0, 6);
      const questions = (parsed.questions || [])
        .filter(
          (q) =>
            q.prompt &&
            Array.isArray(q.options) &&
            q.options.length >= 2 &&
            typeof q.correctIndex === 'number'
        )
        .slice(0, 6)
        .map((q) => ({
          prompt: String(q.prompt),
          options: q.options!.slice(0, 4).map(String),
          correctIndex: Math.max(
            0,
            Math.min(q.options!.slice(0, 4).length - 1, Math.round(q.correctIndex!))
          ),
          explanation: String(q.explanation || ''),
        }));

      if (flashcards.length === 0 && questions.length === 0) {
        res.status(502).json({ error: 'Could not build study pack. Try another topic.' });
        return;
      }

      res.json({
        topic: parsed.topic || cleanTopic,
        difficulty: safeDiff,
        flashcards,
        questions,
      });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to generate study quiz.');
      res.status(isQuotaError(err) ? 429 : 500).json({ error: msg });
    }
  });

  app.post('/api/ataf/probe', async (req: Request, res: Response) => {
    try {
      const { url, bridgeUrl } = req.body ?? {};
      const rawUrl = typeof url === 'string' ? url.trim().slice(0, 300) : '';
      if (!rawUrl) {
        res.status(400).json({ error: 'Website URL is required.' });
        return;
      }

      const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const safeUrl = await isSafePublicUrl(normalizedUrl);
      if (!safeUrl) {
        res.status(400).json({ error: 'Please provide a valid public https:// or http:// website URL.' });
        return;
      }

      const rawBridge = typeof bridgeUrl === 'string' ? bridgeUrl.trim().slice(0, 300) : '';
      let safeBridge: URL | null = null;
      if (rawBridge) {
        const normalizedBridge = /^https?:\/\//i.test(rawBridge) ? rawBridge : `https://${rawBridge}`;
        safeBridge = await isSafePublicUrl(normalizedBridge);
        if (!safeBridge) {
          res.status(400).json({ error: 'Bridge URL must be a valid public https:// or http:// endpoint.' });
          return;
        }
      }

      const [site, bridgePing] = await Promise.all([
        fetchUrlReadableContext(safeUrl.toString()),
        safeBridge
          ? callAtafBridgeSafe(safeBridge.toString(), {
              source: 'amberfire',
              action: 'ping',
            })
          : Promise.resolve(null),
      ]);

      res.json({
        ok: Boolean(site),
        site: site
          ? {
              title: site.title,
              uri: site.uri,
              snippet: site.snippet,
            }
          : null,
        bridge: safeBridge
          ? {
              configured: true,
              reachable: Boolean(bridgePing?.ok),
              httpStatus: bridgePing?.httpStatus || 0,
              preview: bridgePing?.rawText?.slice(0, 300) || '',
            }
          : { configured: false, reachable: false, httpStatus: 0, preview: '' },
        error: site ? '' : 'Could not fetch live page from website URL.',
      });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to probe website.');
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ataf/execute', async (req: Request, res: Response) => {
    try {
      const {
        app: rawApp,
        actionType = 'open_link',
        sender = '',
        recipient = '',
        message = '',
        query = '',
      } = req.body ?? {};

      const apps = sanitizeAtafAppsInput(rawApp ? [rawApp] : undefined);
      const targetId =
        rawApp && typeof rawApp === 'object' && typeof (rawApp as { id?: unknown }).id === 'string'
          ? (rawApp as { id: string }).id
          : apps[0]?.id;
      const targetApp = apps.find((a) => a.id === targetId) || apps[0];
      if (!targetApp) {
        res.status(400).json({ error: 'Target ATAF app not found.' });
        return;
      }

      const cleanSender = typeof sender === 'string' ? sender.trim().slice(0, 60) : '';
      const cleanRecipient = typeof recipient === 'string' ? recipient.trim().slice(0, 60) : '';
      const cleanMessage = typeof message === 'string' ? message.trim().slice(0, 400) : '';
      const cleanQuery = typeof query === 'string' ? query.trim().slice(0, 300) : '';

      let syntheticPrompt = '';
      if (actionType === 'send_message') {
        const effectiveFrom = cleanSender || targetApp.userHandle || 'guest';
        const effectiveTo = cleanRecipient || targetApp.contacts[0] || 'ATAF';
        syntheticPrompt = `${effectiveFrom} text ${effectiveTo} in ${targetApp.name} ${cleanMessage || 'Hey!'}`;
      } else if (actionType === 'check_rank') {
        const who = cleanSender || targetApp.userHandle || 'ATAF';
        syntheticPrompt = `Check rank of ${who} in ${targetApp.name}${cleanQuery ? ` (${cleanQuery})` : ''}`;
      } else if (actionType === 'check_stats') {
        const who = cleanSender || targetApp.userHandle || 'ATAF';
        syntheticPrompt = `Check stats and WPM of ${who} in ${targetApp.name}${cleanQuery ? ` (${cleanQuery})` : ''}`;
      } else {
        syntheticPrompt = `Read and summarize ${targetApp.url}${cleanQuery ? ` — ${cleanQuery}` : ''}`;
      }

      const outcome = await executeAtafCommand(syntheticPrompt, targetApp, [], cleanSender);

      res.json({
        ok: true,
        actionRecord: outcome.actionRecord,
        siteContext: outcome.siteContext,
        bridgeOutputText: outcome.bridgeOutputText,
      });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Failed to run ATAF action.');
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const {
        text,
        mode = 'adult',
        themeId = '',
        language = '',
        locale = '',
      } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Text is required for speech.' });
        return;
      }
      const spokenText = cleanTextForSpeech(text);
      if (!spokenText) {
        res.status(400).json({ error: 'No speakable text found.' });
        return;
      }

      const safeMode = mode === 'child' || mode === 'work' ? mode : 'adult';
      const voiceProfile = getThemeVoiceProfile(
        typeof themeId === 'string' ? themeId : undefined,
        safeMode
      );
      const targetLanguage =
        typeof language === 'string' && language.trim() ? language.trim() : 'English';
      const style = `${voiceProfile.stylePrompt}. Speak strictly in ${targetLanguage} only without switching languages.`;
      const rawLocale =
        typeof locale === 'string' && locale.trim() ? locale.trim() : 'en-US';
      const speechLocale = rawLocale === 'la' ? 'en-US' : rawLocale;

      const ttsClients = getOrderedTtsClients();
      let base64Audio: string | undefined;
      let lastTtsErr: unknown;

      for (const { client: ttsAi, sig } of ttsClients) {
        let hitAuthErr = false;
        for (const ttsModel of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'] as const) {
          try {
            const interaction = await ttsAi.interactions.create({
              model: ttsModel,
              input: [
                {
                  type: 'text',
                  text: spokenText,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      style,
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    language: speechLocale,
                    voice: voiceProfile.geminiVoice,
                  },
                ],
              },
              store: false,
            } as never);
            const candidateData = (interaction as unknown as { output_audio?: { data?: string } })
              ?.output_audio?.data;
            if (typeof candidateData === 'string' && candidateData) {
              base64Audio = candidateData;
              break;
            }
          } catch (err) {
            lastTtsErr = err;
            if (isAuthKeyError(err)) {
              rejectedKeyCache.set(sig, Date.now() + 5 * 60 * 1000);
              hitAuthErr = true;
              break;
            }
          }
        }
        if (base64Audio) break;
        if (hitAuthErr) continue;

        try {
          const response = await ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: spokenText,
                    speechMetadata: { style },
                  } as never,
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voiceProfile.geminiVoice },
                },
              },
            } as never,
          });
          base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64Audio) break;
        } catch (err) {
          lastTtsErr = err;
          if (isAuthKeyError(err)) {
            rejectedKeyCache.set(sig, Date.now() + 5 * 60 * 1000);
            continue;
          }
        }
      }

      if (!base64Audio) {
        if (lastTtsErr) {
          throw lastTtsErr;
        }
        res.status(502).json({ error: 'Speech engine returned empty audio.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
        voiceLabel: voiceProfile.label,
        voiceBadge: voiceProfile.voiceBadge,
      });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Speech synthesis failed.');
      res.status(isQuotaError(err) ? 429 : 500).json({ error: msg });
    }
  });

  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const { audioBase64, mimeType = 'audio/webm', language = '' } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.length > 4_500_000) {
        res.status(400).json({ error: 'Valid audio data is required (max 3 MB).' });
        return;
      }
      const safeMime =
        typeof mimeType === 'string' && /^audio\/[a-z0-9.+-]+$/i.test(mimeType.split(';')[0].trim())
          ? mimeType.split(';')[0].trim()
          : 'audio/webm';
      const safeLang =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : '';

      const apiKey = resolveApiKey();
      const clients = getOrderedCandidateClients(getGeminiClient(), apiKey.slice(-8));
      const contents = {
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: audioBase64.replace(/\s+/g, ''),
            },
          },
          {
            text: `Transcribe the spoken audio accurately${safeLang ? ` (expected language: ${safeLang})` : ''}. Return ONLY the clean spoken words without timestamps or extra commentary.`,
          },
        ],
      } as never;

      let response;
      let lastErr: unknown;
      for (const { client, sig } of clients) {
        for (const model of ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const) {
          try {
            response = await client.models.generateContent({ model, contents });
            break;
          } catch (err) {
            lastErr = err;
            if (isAuthKeyError(err)) {
              rejectedKeyCache.set(sig, Date.now() + 5 * 60 * 1000);
              break;
            }
            if (isQuotaError(err) || isTransientError(err) || isModelUnavailableError(err)) {
              continue;
            }
            throw err;
          }
        }
        if (response) break;
      }
      if (!response) {
        throw lastErr || new Error('Audio transcription failed.');
      }

      const transcript = response.text?.trim() || '';
      res.json({ text: transcript, transcript });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Audio transcription failed.');
      res.status(isQuotaError(err) ? 429 : 500).json({ error: msg });
    }
  });

  app.post('/api/ai/enhance-prompt', async (req: Request, res: Response) => {
    if (!enforcePerUserRest(req, res)) return;
    try {
      const { prompt, focus = 'general', language = 'English', mode = 'adult' } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt text is required.' });
        return;
      }
      const apiKey = resolveApiKey();
      const keySig = apiKey.slice(-8);
      const ai = getGeminiClient();
      const safeLanguage =
        typeof language === 'string' && language.trim() ? language.trim().slice(0, 40) : 'English';

      const response = await generateWithModelFallback(ai, keySig, {
        contents: `Original rough prompt: "${prompt.trim().slice(0, 1000)}"\nFocus mode: ${focus}\nTarget language: ${safeLanguage}\n\nRewrite this into a crystal-clear, well-structured, high-impact prompt that gets an expert-grade answer immediately. Preserve the user's exact goal and return ONLY the upgraded prompt text (no quotes or preamble).`,
        config: {
          systemInstruction: `You are Amberfire Prompt Optimizer.${mode === 'child' ? ' Keep wording kid-friendly and simple.' : ''} Output only the improved prompt text in ${safeLanguage}, 1 to 3 concise sentences.`,
        },
        thinkMode: 'fast',
      });

      const enhanced = response.text?.trim().replace(/^["']|["']$/g, '') || prompt.trim();
      res.json({ enhanced, enhancedPrompt: enhanced });
    } catch (err: unknown) {
      const msg = formatCleanApiError(err, 'Could not enhance prompt.');
      res.status(isQuotaError(err) ? 429 : 500).json({ error: msg });
    }
  });

  app.get('/api/user/access-status', (req: Request, res: Response) => {
    const key = getRequestUserKey(req);
    const susp = findSuspensionForKey(key);
    const demand = userDemandState.get(key);
    const restUntilMs = demand && demand.restUntil > Date.now() ? demand.restUntil : 0;
    const guestQuota = getGuestQuotaStatusForReq(req, key);
    res.json({
      suspended: Boolean(susp),
      reason: susp?.reason || '',
      globalAiPaused: globalAiPausedState,
      restUntilMs,
      guestQuota,
    });
  });

  app.get('/api/admin/telemetry', async (req: Request, res: Response) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) {
      res.status(403).json({ error: 'Verified Amberfire Admin credentials required.' });
      return;
    }

    const now = Date.now();
    const today = getUtcDayStamp();
    let activeRests = 0;
    for (const v of userDemandState.values()) {
      if (v.restUntil > now) activeRests += 1;
    }

    const users = Array.from(userTelemetry.values())
      .map((u) => {
        const demand = userDemandState.get(u.userKey);
        const susp = findSuspensionForKey(u.userKey);
        const isGuest = !u.userKey.startsWith('uid:');
        const qRec = isGuest ? guestDailyQuota.get(u.userKey) : undefined;
        const dailyUsed = qRec && qRec.day === today ? qRec.used : 0;
        return {
          ...u,
          restUntilMs: demand && demand.restUntil > now ? demand.restUntil : 0,
          suspended: Boolean(susp),
          suspendReason: susp?.reason || '',
          isGuest,
          dailyUsed: isGuest ? dailyUsed : u.requestCount,
          dailyLimit: isGuest ? GUEST_DAILY_LIMIT : null,
        };
      })
      .sort((a, b) => b.misuseFlags - a.misuseFlags || b.rateRestHits - a.rateRestHits || b.lastSeenMs - a.lastSeenMs);

    res.json({
      adminEmail: admin.email,
      serverUptimeSec: Math.floor((now - SERVER_BOOT_MS) / 1000),
      totalAiRequests: totalAiRequestsCounter,
      totalWebRequests: totalWebRequestsCounter,
      totalBytesIn: totalServerBytesIn,
      totalBytesOut: totalServerBytesOut,
      activeRests,
      suspendedCount: suspendedUserKeys.size,
      globalAiPaused: globalAiPausedState,
      users,
    });
  });

  app.post('/api/admin/shutdown', async (req: Request, res: Response) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) {
      res.status(403).json({ error: 'Verified Amberfire Admin credentials required.' });
      return;
    }
    const { userKey, reason, durationSeconds = 86400 } = (req.body ?? {}) as {
      userKey?: string;
      reason?: string;
      durationSeconds?: number;
    };
    const cleanKey = typeof userKey === 'string' ? userKey.trim() : '';
    if (!cleanKey) {
      res.status(400).json({ error: 'userKey is required.' });
      return;
    }
    if (
      typeof durationSeconds !== 'number' ||
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 0 ||
      durationSeconds > 31_536_000
    ) {
      res.status(400).json({ error: 'durationSeconds must be an integer from 0 to 365 days.' });
      return;
    }
    const cleanReason =
      typeof reason === 'string' && reason.trim()
        ? reason.trim().slice(0, 300)
        : 'Suspicious activity or AI limit abuse flagged by Atomic PSD.';
    for (const k of normalizeSuspensionKeys(cleanKey)) {
      suspendedUserKeys.set(k, {
        reason: cleanReason,
        suspendedBy: admin.email,
        suspendedAt: Date.now(),
        expiresAt: durationSeconds > 0 ? Date.now() + durationSeconds * 1000 : null,
      });
    }
    res.json({
      ok: true,
      userKey: cleanKey,
      reason: cleanReason,
      expiresAtMs: durationSeconds > 0 ? Date.now() + durationSeconds * 1000 : null,
    });
  });

  app.post('/api/admin/restore', async (req: Request, res: Response) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) {
      res.status(403).json({ error: 'Verified Amberfire Admin credentials required.' });
      return;
    }
    const { userKey } = (req.body ?? {}) as { userKey?: string };
    const cleanKey = typeof userKey === 'string' ? userKey.trim() : '';
    if (!cleanKey) {
      res.status(400).json({ error: 'userKey is required.' });
      return;
    }
    for (const k of normalizeSuspensionKeys(cleanKey)) {
      suspendedUserKeys.delete(k);
    }
    res.json({ ok: true, userKey: cleanKey });
  });

  app.post('/api/admin/rest', async (req: Request, res: Response) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) {
      res.status(403).json({ error: 'Verified Amberfire Admin credentials required.' });
      return;
    }
    const { userKey, seconds = 60 } = (req.body ?? {}) as { userKey?: string; seconds?: number };
    const cleanKey = typeof userKey === 'string' ? userKey.trim() : '';
    if (!cleanKey) {
      res.status(400).json({ error: 'userKey is required.' });
      return;
    }
    const clampedSec = Math.max(0, Math.min(3600, Math.round(Number(seconds) || 0)));
    const until = clampedSec > 0 ? Date.now() + clampedSec * 1000 : 0;
    for (const k of normalizeSuspensionKeys(cleanKey)) {
      const existing = userDemandState.get(k);
      if (existing || until > 0) {
        userDemandState.set(k, {
          timestamps: [],
          restUntil: until,
        });
      }
    }
    res.json({ ok: true, userKey: cleanKey, restUntilMs: until });
  });

  app.post('/api/admin/global-pause', async (req: Request, res: Response) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) {
      res.status(403).json({ error: 'Verified Amberfire Admin credentials required.' });
      return;
    }
    const { paused, reason } = (req.body ?? {}) as { paused?: boolean; reason?: string };
    globalAiPausedState = {
      paused: Boolean(paused),
      reason:
        typeof reason === 'string' && reason.trim()
          ? reason.trim().slice(0, 300)
          : paused
          ? 'Global AI generation paused by Amberfire Admin.'
          : '',
      by: admin.email,
    };
    res.json({ ok: true, globalAiPaused: globalAiPausedState });
  });

  app.post('/api/admin/reset-telemetry', async (req: Request, res: Response) => {
    const admin = await verifyFirebaseAdminRequest(req);
    if (!admin) {
      res.status(403).json({ error: 'Verified Amberfire Admin credentials required.' });
      return;
    }
    userTelemetry.clear();
    userDemandState.clear();
    guestDailyQuota.clear();
    totalAiRequestsCounter = 0;
    totalServerBytesIn = 0;
    totalServerBytesOut = 0;
    totalWebRequestsCounter = 0;
    res.json({ ok: true });
  });

  // Ensure JSON/payload errors (e.g. 413 too large or malformed JSON) always return JSON rather than HTML
  app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    const anyErr = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const status = Number(anyErr?.status || anyErr?.statusCode) || 500;
    const message =
      anyErr?.type === 'entity.too.large' || status === 413
        ? 'Attachment or image is too large (max 6 MB).'
        : anyErr?.type === 'entity.parse.failed'
        ? 'Invalid request payload.'
        : formatCleanApiError(err, 'Amberfire server error.');
    if (!res.headersSent) {
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  return app;
}
