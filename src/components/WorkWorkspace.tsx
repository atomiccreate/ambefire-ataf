import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Send,
  CheckSquare,
  FileText,
  Mail,
  Code2,
  Zap,
  Brain,
  Users,
  ExternalLink,
  Settings,
  Lock,
  FileDown,
} from 'lucide-react';
import { AiBehaviorConfig, AmberfireModelId, AppLanguage, ChatSource, ThemeDefinition, ThinkMode } from '../types';
import { getLanguageOption, getTranslations } from '../i18n';
import { resolveModelForMode } from '../models';
import { RichMessage } from './RichMessage';
import { playCompletionDing, warmUpAudio } from '../utils/sound';
import { downloadMarkdownAsPdf } from '../utils/pdf';
import { getAiUserHeaders } from '../utils/userRateKey';

interface WorkWorkspaceProps {
  theme: ThemeDefinition;
  userName: string;
  language: AppLanguage;
  defaultModel?: AmberfireModelId;
  defaultThinkMode?: ThinkMode;
  behavior?: AiBehaviorConfig;
  completionDing?: boolean;
  onOpenSettings?: (tab?: 'ai' | 'display' | 'workspace' | 'data') => void;
}

type WorkToolId = 'summary' | 'email' | 'review' | 'priority';

const WORK_TOOL_ICONS: Array<{ id: WorkToolId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'summary', icon: FileText },
  { id: 'email', icon: Mail },
  { id: 'review', icon: Code2 },
  { id: 'priority', icon: CheckSquare },
];

export function WorkWorkspace({
  theme,
  userName,
  language,
  defaultModel = 'workvx',
  defaultThinkMode = 'fast',
  behavior,
  completionDing = true,
  onOpenSettings,
}: WorkWorkspaceProps) {
  const [selectedToolId, setSelectedToolId] = useState<WorkToolId>('summary');
  const [promptInput, setPromptInput] = useState('');
  const [output, setOutput] = useState('');
  const [sources, setSources] = useState<ChatSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const langOpt = getLanguageOption(language);
  const t = getTranslations(language);
  const activeModel = resolveModelForMode(defaultModel, 'work');
  const thinkMode: ThinkMode = defaultThinkMode;

  const activeTemplate = t.work.templates[selectedToolId];

  const runWorkTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || loading) return;

    warmUpAudio(completionDing);
    setLoading(true);
    setError('');
    setOutput('');
    setSources([]);
    setStatusNote('');
    try {
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: getAiUserHeaders(userName),
        body: JSON.stringify({
          message: `[${activeTemplate.label}] ${promptInput.trim()}`,
          mode: 'work',
          aiModel: activeModel,
          personaName: 'Executive Slate',
          userName,
          workTool: activeTemplate.label,
          language: langOpt.aiLanguageName,
          webSearch: true,
          thinkMode,
          ...(behavior ? { behavior } : {}),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Work Assistant error.');
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const data = await res.json();
        setOutput(data.reply || '');
        setSources(Array.isArray(data.sources) ? data.sources : []);
        playCompletionDing(completionDing);
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let didFinish = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          const payload = JSON.parse(jsonStr) as {
            chunk?: string;
            status?: string;
            done?: boolean;
            sources?: ChatSource[];
            error?: string;
          };

          if (payload.error) {
            throw new Error(payload.error);
          }
          if (payload.status) {
            setStatusNote(payload.status);
          }
          if (payload.chunk) {
            setStatusNote('');
            accumulated += payload.chunk;
            setOutput(accumulated);
          }
          if (payload.done) {
            didFinish = true;
            setStatusNote('');
            if (Array.isArray(payload.sources)) {
              setSources(payload.sources);
            }
          }
        }
      }

      if (didFinish || accumulated) {
        playCompletionDing(completionDing);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach Work Assistant.');
    } finally {
      setStatusNote('');
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className={`lg:col-span-5 rounded-xl border ${theme.border} ${theme.bgSurface} p-6 space-y-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Briefcase className="w-6 h-6 text-blue-600 shrink-0" />
            <div>
              <h2 className="text-xl font-bold font-display">{t.work.title}</h2>
              <p className={`text-xs ${theme.textSecondary}`}>{t.work.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenSettings?.('ai')}
            title={t.chat.lockedInSettings}
            className={`flex items-center gap-1 p-0.5 rounded-lg border ${theme.border} ${theme.bgSubtle} hover:opacity-95 cursor-pointer`}
          >
            <span
              className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'fast'
                  ? `${theme.accentBg} text-white`
                  : `${theme.textSecondary} opacity-65`
              }`}
            >
              <Zap className="w-3 h-3" />
              {t.work.quick}
            </span>
            <span
              className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'deep'
                  ? 'bg-indigo-600 text-white'
                  : `${theme.textSecondary} opacity-65`
              }`}
            >
              <Brain className="w-3 h-3" />
              {t.work.thinkLong}
            </span>
            <span
              className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'council'
                  ? 'bg-emerald-600 text-white'
                  : `${theme.textSecondary} opacity-65`
              }`}
            >
              <Users className="w-3 h-3" />
              {t.work.council}
            </span>
            <Lock className={`w-3 h-3 mx-1 shrink-0 ${theme.textSecondary}`} />
          </button>
        </div>

        {/* Amberfire Model Indicator (Forwarded to Settings) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`text-xs ${theme.textSecondary}`}>
            {t.chat.modelLabel}: <strong className={theme.textPrimary}>{t.models[activeModel].name}</strong> ({t.models[activeModel].badge})
          </span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={() => onOpenSettings('ai')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.accentText} hover:opacity-100 inline-flex items-center gap-1.5 whitespace-nowrap`}
            >
              <Settings className="w-3 h-3" />
              {t.chat.settingsForwardBtn}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {WORK_TOOL_ICONS.map(({ id, icon: Icon }) => {
            const tpl = t.work.templates[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedToolId(id)}
                className={`p-3 rounded-lg border text-left transition-colors space-y-1 ${
                  selectedToolId === id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : `${theme.border} ${theme.bgSubtle} ${theme.textPrimary}`
                }`}
              >
                <Icon className="w-4 h-4" />
                <div className="text-xs font-semibold">{tpl.label}</div>
              </button>
            );
          })}
        </div>

        <form onSubmit={runWorkTool} className="space-y-3">
          <textarea
            rows={6}
            required
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={activeTemplate.placeholder}
            className={`w-full p-3.5 text-sm rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
          />
          {error && (
            <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading || !promptInput.trim()}
            className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2`}
          >
            <Send className="w-4 h-4" />
            {loading ? t.work.drafting : `${t.work.runPrefix} ${activeTemplate.label}`}
          </button>
        </form>
      </div>

      <div className={`lg:col-span-7 rounded-xl border ${theme.border} ${theme.bgSurface} p-6 min-h-[660px] flex flex-col`}>
        <div className={`pb-3 mb-4 border-b ${theme.border} flex flex-wrap items-center justify-between gap-2`}>
          <h3 className="text-base font-bold font-display">
            {activeTemplate.label} {t.work.outputSuffix}
          </h3>
          <div className="flex items-center gap-2">
            {output && (
              <button
                type="button"
                onClick={() =>
                  downloadMarkdownAsPdf({
                    title: activeTemplate.label,
                    content: output,
                  })
                }
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} hover:opacity-90 inline-flex items-center gap-1`}
              >
                <FileDown className="w-3.5 h-3.5" />
                {t.chat.downloadPdf}
              </button>
            )}
            <span className={`text-xs ${theme.textSecondary}`}>
              {t.models[activeModel].name} · Executive Slate
            </span>
          </div>
        </div>
        {output ? (
          <div className="flex-1 space-y-4">
            <div className="text-sm leading-relaxed">
              <RichMessage text={output} theme={theme} sources={sources} language={language} />
            </div>
            {sources.length > 0 && (
              <div className={`pt-3 border-t ${theme.border} space-y-1.5`}>
                <div className={`text-xs font-semibold ${theme.textSecondary}`}>
                  {t.work.verifiedSources} ({sources.slice(0, 8).length})
                </div>
                <div className="flex flex-col gap-1">
                  {sources.slice(0, 8).map((src, idx) => (
                    <a
                      key={`${src.uri}-${idx}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-500 hover:underline inline-flex items-center gap-1.5 truncate"
                    >
                      <span className="font-mono text-[10px] opacity-75 shrink-0">[{idx + 1}]</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className={`flex-1 flex items-center justify-center text-sm text-center ${theme.textSecondary}`}>
            {loading ? statusNote || t.work.drafting : t.work.emptyOutput}
          </div>
        )}
      </div>
    </div>
  );
}
