import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Copy,
  Check,
  Download,
  Eye,
  Play,
  Trash2,
  Zap,
  Brain,
  Users,
  Square,
  Upload,
  FileCode2,
} from 'lucide-react';
import { AccountMode, AiBehaviorConfig, AmberfireModelId, AppLanguage, ThemeDefinition, ThinkMode } from '../types';
import { formatLocalizedTime, getLanguageOption, getTranslations } from '../i18n';
import { getModelsForMode, resolveModelForMode } from '../models';
import { RichMessage } from './RichMessage';
import { playCompletionDing, warmUpAudio } from '../utils/sound';

interface CodeStudioProps {
  mode: AccountMode;
  theme: ThemeDefinition;
  userName: string;
  language: AppLanguage;
  defaultModel?: AmberfireModelId;
  defaultThinkMode?: ThinkMode;
  behavior?: AiBehaviorConfig;
  completionDing?: boolean;
  clearHistoryNonce?: number;
}

type CodeTask = 'generate' | 'fix' | 'explain' | 'tests';

interface GeneratedFile {
  name: string;
  lang: string;
  code: string;
}

interface CodeSnippetItem {
  id: string;
  prompt: string;
  targetLang: string;
  fileCount: string;
  task: CodeTask;
  rawOutput: string;
  createdAt: string;
}

const LOCAL_CODE_HISTORY_KEY = 'vexel_ai_code_history_v1';

function inferExtFromLang(lang: string): string {
  const lower = lang.trim().toLowerCase();
  if (lower === 'typescript' || lower === 'ts') return 'ts';
  if (lower === 'tsx' || lower === 'react') return 'tsx';
  if (lower === 'javascript' || lower === 'js') return 'js';
  if (lower === 'jsx') return 'jsx';
  if (lower === 'python' || lower === 'py') return 'py';
  if (lower === 'html') return 'html';
  if (lower === 'css') return 'css';
  if (lower === 'rust' || lower === 'rs') return 'rs';
  if (lower === 'go' || lower === 'golang') return 'go';
  if (lower === 'cpp' || lower === 'c++') return 'cpp';
  if (lower === 'c') return 'c';
  if (lower === 'java') return 'java';
  if (lower === 'sql') return 'sql';
  if (lower === 'bash' || lower === 'sh' || lower === 'shell') return 'sh';
  if (lower === 'json') return 'json';
  return 'txt';
}

function parseGeneratedOutput(markdown: string): {
  files: GeneratedFile[];
  explanation: string;
} {
  const files: GeneratedFile[] = [];
  const blockRegex =
    /(?:^|\n)#{1,4}\s*File:\s*([^\n]+)\n+```([a-zA-Z0-9_+-]*)\n([\s\S]*?)(?:\n```|$)/g;

  const consumedRanges: Array<[number, number]> = [];
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(markdown)) !== null) {
    const rawName = match[1].trim().replace(/^[`"']+|[`"']+$/g, '');
    const lang = match[2].trim();
    const code = match[3].replace(/\n$/, '');
    files.push({
      name: rawName || `file-${files.length + 1}.${inferExtFromLang(lang)}`,
      lang,
      code,
    });
    consumedRanges.push([match.index, blockRegex.lastIndex]);
  }

  if (files.length === 0) {
    const plainFenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)(?:\n```|$)/g;
    while ((match = plainFenceRegex.exec(markdown)) !== null) {
      const lang = match[1].trim();
      const code = match[2].replace(/\n$/, '');
      const ext = inferExtFromLang(lang);
      files.push({
        name: files.length === 0 ? `main.${ext}` : `file-${files.length + 1}.${ext}`,
        lang,
        code,
      });
      consumedRanges.push([match.index, plainFenceRegex.lastIndex]);
    }
  }

  let explanation = '';
  if (consumedRanges.length === 0) {
    explanation = markdown.trim();
  } else {
    let cursor = 0;
    const parts: string[] = [];
    for (const [start, end] of consumedRanges) {
      if (start > cursor) {
        parts.push(markdown.slice(cursor, start));
      }
      cursor = end;
    }
    if (cursor < markdown.length) {
      parts.push(markdown.slice(cursor));
    }
    explanation = parts.join('\n').trim();
  }

  return { files, explanation };
}

function buildHtmlPreviewDoc(files: GeneratedFile[]): string {
  const htmlFile =
    files.find((f) => f.name.toLowerCase().endsWith('.html') || f.lang.toLowerCase() === 'html') ||
    files.find((f) => /<(!doctype|html|body|style|script)\b/i.test(f.code));
  if (!htmlFile) return '';

  let doc = htmlFile.code;
  const cssFiles = files.filter((f) => f.name.toLowerCase().endsWith('.css') || f.lang.toLowerCase() === 'css');
  const jsFiles = files.filter((f) => f.name.toLowerCase().endsWith('.js') || f.lang.toLowerCase() === 'javascript' || f.lang.toLowerCase() === 'js');

  if (cssFiles.length > 0) {
    const combinedCss = cssFiles.map((c) => c.code).join('\n');
    const styleTag = `<style>\n${combinedCss}\n</style>`;
    if (/<\/head>/i.test(doc)) {
      doc = doc.replace(/<\/head>/i, `${styleTag}\n</head>`);
    } else {
      doc = `${styleTag}\n${doc}`;
    }
  }

  if (jsFiles.length > 0) {
    const combinedJs = jsFiles.map((j) => j.code).join('\n');
    const scriptTag = `<script>\n${combinedJs}\n</script>`;
    if (/<\/body>/i.test(doc)) {
      doc = doc.replace(/<\/body>/i, `${scriptTag}\n</body>`);
    } else {
      doc = `${doc}\n${scriptTag}`;
    }
  }

  return doc;
}

export function CodeStudio({
  mode,
  theme,
  userName,
  language,
  defaultModel = 'amberx',
  defaultThinkMode = 'fast',
  behavior,
  completionDing = true,
  clearHistoryNonce = 0,
}: CodeStudioProps) {
  const [targetLang, setTargetLang] = useState('');
  const [fileCountInput, setFileCountInput] = useState('');
  const [task, setTask] = useState<CodeTask>('generate');
  const [selectedModel, setSelectedModel] = useState<AmberfireModelId>(() =>
    resolveModelForMode(defaultModel, mode)
  );
  const [thinkMode, setThinkMode] = useState<ThinkMode>(defaultThinkMode);
  const [prompt, setPrompt] = useState('');
  const [rawOutput, setRawOutput] = useState('');
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('code');
  const [history, setHistory] = useState<CodeSnippetItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_CODE_HISTORY_KEY);
      return saved ? (JSON.parse(saved) as CodeSnippetItem[]) : [];
    } catch {
      return [];
    }
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const langOpt = getLanguageOption(language);
  const t = getTranslations(language);
  const availableModels = getModelsForMode(mode);
  const activeModel = resolveModelForMode(selectedModel, mode);

  useEffect(() => {
    setSelectedModel(resolveModelForMode(defaultModel, mode));
  }, [defaultModel, mode]);

  useEffect(() => {
    setThinkMode(defaultThinkMode);
  }, [defaultThinkMode]);

  useEffect(() => {
    if (clearHistoryNonce > 0) {
      setHistory([]);
    }
  }, [clearHistoryNonce]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_CODE_HISTORY_KEY, JSON.stringify(history.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  const { files, explanation } = useMemo(() => parseGeneratedOutput(rawOutput), [rawOutput]);
  const safeActiveIndex = files.length > 0 ? Math.min(activeFileIndex, files.length - 1) : 0;
  const activeFile = files[safeActiveIndex] || null;
  const previewDoc = useMemo(() => buildHtmlPreviewDoc(files), [files]);
  const canPreviewHtml = previewDoc.trim().length > 0;

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStreaming(false);
  };

  const handleLoadCodeFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 300_000) {
      setError(t.code.errFileSize);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) return;
      setError('');
      setPrompt((prev) =>
        prev.trim()
          ? `${prev.trim()}\n\n// File: ${file.name}\n${content.slice(0, 11_000)}`
          : `// File: ${file.name}\n${content.slice(0, 11_000)}`
      );
    };
    reader.readAsText(file);
  };

  const runCodeGeneration = async () => {
    const activePrompt = prompt.trim();
    if (!activePrompt || streaming) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    warmUpAudio(completionDing);
    setStreaming(true);
    setError('');
    setRawOutput('');
    setActiveFileIndex(0);
    setViewMode('code');

    let accumulated = '';
    try {
      const parsedCount =
        fileCountInput.trim() && !Number.isNaN(Number(fileCountInput))
          ? Math.min(12, Math.max(1, Math.round(Number(fileCountInput))))
          : undefined;

      const res = await fetch('/api/ai/code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: activePrompt,
          targetLang: targetLang.trim(),
          fileCount: parsedCount,
          task,
          mode,
          aiModel: activeModel,
          userName,
          language: langOpt.aiLanguageName,
          thinkMode,
          ...(behavior ? { behavior } : {}),
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Code generation failed.');
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Streaming is not supported in this browser.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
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
          try {
            const payload = JSON.parse(jsonStr) as {
              chunk?: string;
              error?: string;
              done?: boolean;
            };
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.chunk) {
              accumulated += payload.chunk;
              setRawOutput(accumulated);
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
              throw parseErr;
            }
          }
        }
      }

      if (accumulated.trim()) {
        const entry: CodeSnippetItem = {
          id: `code_${Date.now()}`,
          prompt: activePrompt,
          targetLang: targetLang.trim(),
          fileCount: fileCountInput.trim(),
          task,
          rawOutput: accumulated,
          createdAt: formatLocalizedTime(new Date(), language),
        };
        setHistory((prev) => [entry, ...prev].slice(0, 12));
        playCompletionDing(completionDing);
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to generate code.');
    } finally {
      abortControllerRef.current = null;
      setStreaming(false);
    }
  };

  const handleCopy = () => {
    const textToCopy = activeFile ? activeFile.code : rawOutput;
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const content = activeFile ? activeFile.code : rawOutput;
    if (!content) return;
    const filename = activeFile ? activeFile.name.split('/').pop() || 'amberfire-snippet.txt' : 'amberfire-snippet.txt';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Prompt & Controls Column */}
      <div className={`lg:col-span-5 rounded-xl border ${theme.border} ${theme.bgSurface} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-5 h-5 text-blue-500 shrink-0" />
            <div>
              <h2 className="text-lg font-bold font-display">{t.code.title}</h2>
              <p className={`text-xs ${theme.textSecondary}`}>{t.code.modeSubtitles[mode]}</p>
            </div>
          </div>

          {/* 3-Mode Thinking Toggle */}
          <div className={`flex items-center p-0.5 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
            <button
              type="button"
              onClick={() => setThinkMode('fast')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'fast'
                  ? `${theme.accentBg} text-white`
                  : `${theme.textSecondary} hover:opacity-100`
              }`}
            >
              <Zap className="w-3 h-3" />
              {t.code.quick}
            </button>
            <button
              type="button"
              onClick={() => setThinkMode('deep')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'deep'
                  ? 'bg-indigo-600 text-white'
                  : `${theme.textSecondary} hover:opacity-100`
              }`}
            >
              <Brain className="w-3 h-3" />
              {t.code.thinkLong}
            </button>
            <button
              type="button"
              onClick={() => setThinkMode('council')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 whitespace-nowrap ${
                thinkMode === 'council'
                  ? 'bg-emerald-600 text-white'
                  : `${theme.textSecondary} hover:opacity-100`
              }`}
            >
              <Users className="w-3 h-3" />
              {t.code.council}
            </button>
          </div>
        </div>

        {/* Amberfire Model Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-[11px] font-semibold uppercase tracking-wide ${theme.textSecondary}`}>
            {t.chat.modelLabel}
          </span>
          <div className={`flex flex-wrap items-center p-0.5 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
            {availableModels.map((m) => {
              const active = activeModel === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModel(m.id)}
                  title={`${t.models[m.id].name} (${t.models[m.id].badge}) — ${t.models[m.id].desc}`}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? `${theme.accentBg} text-white`
                      : `${theme.textSecondary} hover:opacity-100`
                  }`}
                >
                  {t.models[m.id].name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Task Mode Selector */}
        <div className={`grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg border ${theme.border} ${theme.bgSubtle}`}>
          {(['generate', 'fix', 'explain', 'tests'] as CodeTask[]).map((taskId) => (
            <button
              key={taskId}
              type="button"
              onClick={() => setTask(taskId)}
              className={`py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                task === taskId
                  ? `${theme.accentBg} text-white`
                  : `${theme.textSecondary} hover:opacity-100`
              }`}
            >
              {t.code.tasks[taskId]}
            </button>
          ))}
        </div>

        {/* User-Controlled Language & File Count */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className={`block text-xs font-semibold ${theme.textSecondary}`}>
              {t.code.langStackLabel}
            </label>
            <input
              type="text"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              placeholder={t.code.langStackPlaceholder}
              className={`w-full px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
          </div>

          <div className="space-y-1">
            <label className={`block text-xs font-semibold ${theme.textSecondary}`}>
              {t.code.fileCountLabel}
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={fileCountInput}
              onChange={(e) => setFileCountInput(e.target.value)}
              placeholder={t.code.fileCountPlaceholder}
              className={`w-full px-3 py-2 text-xs rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
          </div>
        </div>

        {/* Prompt Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runCodeGeneration();
          }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-semibold ${theme.textSecondary}`}>
              {t.code.promptInstrLabel}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ts,.tsx,.js,.jsx,.py,.sql,.html,.htm,.css,.json,.md,.txt,.sh,.go,.rs,.cpp,.c,.java"
              onChange={handleLoadCodeFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 inline-flex items-center gap-1`}
            >
              <Upload className="w-3 h-3" />
              {t.code.loadFile}
            </button>
          </div>

          <div className="space-y-1.5">
            <span className={`block text-[11px] font-semibold ${theme.textSecondary}`}>
              {t.code.starterLabel}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {t.code.starters[mode].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => setPrompt(starter)}
                  className={`px-2.5 py-1 text-[11px] rounded-md border ${theme.border} ${theme.bgSubtle} ${theme.textSecondary} hover:opacity-100 text-left`}
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={6}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t.code.placeholders[task]}
            className={`w-full p-3.5 text-sm font-mono rounded-lg border ${theme.border} ${theme.bgSubtle} ${theme.textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
          />

          {error && (
            <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-xs">
              {error}
            </div>
          )}

          {streaming ? (
            <button
              type="button"
              onClick={handleStop}
              className="w-full py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              {t.code.stopStreaming}
            </button>
          ) : (
            <button
              type="submit"
              disabled={!prompt.trim()}
              className={`w-full py-2.5 px-4 rounded-lg ${theme.accentBg} ${theme.accentHover} disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors`}
            >
              <Play className="w-4 h-4" />
              {t.code.generate}
            </button>
          )}
        </form>

        {/* Recent History */}
        {history.length > 0 && (
          <div className={`pt-3 border-t ${theme.border} space-y-2`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-semibold ${theme.textSecondary}`}>
                {t.code.historyTitle}
              </span>
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-[11px] text-red-400 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                {t.common.clear}
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTargetLang(item.targetLang || '');
                    setFileCountInput(item.fileCount || '');
                    setTask(item.task);
                    setPrompt(item.prompt);
                    setRawOutput(item.rawOutput);
                    setActiveFileIndex(0);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg border ${theme.border} ${theme.bgSubtle} text-xs flex items-center justify-between gap-2`}
                >
                  <span className="truncate">{item.prompt}</span>
                  <span className="text-[10px] font-mono opacity-60 shrink-0">
                    {item.targetLang || 'auto'} · {item.createdAt}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Multi-File Code / Preview Viewport */}
      <div className={`lg:col-span-7 rounded-xl border ${theme.border} ${theme.bgSurface} flex flex-col min-h-[600px] overflow-hidden`}>
        <div className={`px-5 py-3.5 border-b ${theme.border} flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('code')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'code'
                  ? `${theme.accentBg} text-white`
                  : `${theme.bgSubtle} ${theme.textSecondary}`
              }`}
            >
              {t.code.codeTab} {files.length > 1 ? `(${files.length})` : ''}
            </button>
            {canPreviewHtml && (
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors flex items-center gap-1.5 ${
                  viewMode === 'preview'
                    ? 'bg-emerald-600 text-white'
                    : `${theme.bgSubtle} ${theme.textSecondary}`
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {t.code.preview}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!rawOutput}
              onClick={handleCopy}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap`}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t.code.copied : t.code.copyCode}
            </button>
            <button
              type="button"
              disabled={!rawOutput}
              onClick={handleDownload}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${theme.border} ${theme.bgSubtle} disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap`}
            >
              <Download className="w-3.5 h-3.5" />
              {t.code.download}
            </button>
          </div>
        </div>

        {/* File Tabs Bar */}
        {files.length > 0 && viewMode === 'code' && (
          <div className={`px-4 py-2 border-b ${theme.border} ${theme.bgSubtle} flex items-center gap-1.5 overflow-x-auto`}>
            {files.map((file, idx) => (
              <button
                key={`${file.name}-${idx}`}
                type="button"
                onClick={() => setActiveFileIndex(idx)}
                className={`px-2.5 py-1.5 text-xs font-mono rounded-md border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  safeActiveIndex === idx
                    ? `${theme.accentBg} text-white border-transparent`
                    : `${theme.border} ${theme.bgSurface} ${theme.textSecondary} hover:opacity-100`
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                {file.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 flex flex-col">
          {!rawOutput && !streaming ? (
            <div className={`flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3 ${theme.textSecondary}`}>
              <Code2 className="w-10 h-10 opacity-40" />
              <p className="text-sm max-w-md">{t.code.emptyOutput}</p>
            </div>
          ) : viewMode === 'preview' && canPreviewHtml ? (
            <iframe
              title={t.code.preview}
              sandbox="allow-scripts"
              srcDoc={previewDoc}
              className="w-full flex-1 min-h-[540px] bg-white"
            />
          ) : (
            <div className="flex-1 flex flex-col divide-y divide-slate-800/40">
              {activeFile ? (
                <pre className="p-5 text-xs sm:text-sm font-mono overflow-x-auto bg-[#090D16] text-slate-100 leading-relaxed flex-1 max-h-[440px] overflow-y-auto">
                  <code>{activeFile.code}</code>
                </pre>
              ) : null}
              {(explanation || (!activeFile && rawOutput)) && (
                <div className="p-5">
                  <RichMessage text={explanation || rawOutput} theme={theme} language={language} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
