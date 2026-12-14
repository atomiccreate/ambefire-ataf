import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, Eye, Sparkles, X } from 'lucide-react';
import { AppLanguage, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';

interface LiveCanvasPanelProps {
  code: string;
  title?: string;
  theme: ThemeDefinition;
  language: AppLanguage;
  onChangeCode: (nextCode: string) => void;
  onClose: () => void;
  onAskAiEdit: (instruction: string) => void;
  busy?: boolean;
}

function buildRenderableDoc(rawCode: string, isDark: boolean): string {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    return '<!DOCTYPE html><html><body style="font-family:system-ui;padding:24px;color:#64748b;"></body></html>';
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('<!doctype') || lower.includes('<html')) {
    return trimmed;
  }
  const bg = isDark ? '#0B0F19' : '#FFFFFF';
  const fg = isDark ? '#F1F5F9' : '#0F172A';
  if (lower.startsWith('<svg')) {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 16px;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: ${bg};
      color: ${fg};
      font-family: system-ui, -apple-system, sans-serif;
    }
    svg { max-width: 100%; max-height: 85vh; height: auto; }
  </style>
</head>
<body>${trimmed}</body>
</html>`;
  }
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: ${bg};
      color: ${fg};
      font-family: system-ui, -apple-system, sans-serif;
    }
  </style>
</head>
<body>${trimmed}</body>
</html>`;
}

export function LiveCanvasPanel({
  code,
  title,
  theme,
  language,
  onChangeCode,
  onClose,
  onAskAiEdit,
  busy = false,
}: LiveCanvasPanelProps) {
  const t = getTranslations(language);
  const [tab, setTab] = useState<'preview' | 'code'>('preview');
  const [copied, setCopied] = useState(false);
  const [refineInput, setRefineInput] = useState('');

  const srcDoc = useMemo(() => buildRenderableDoc(code, theme.isDark), [code, theme.isDark]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([srcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'amberfire-canvas').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitRefine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = refineInput.trim();
    if (!trimmed || busy) return;
    setRefineInput('');
    onAskAiEdit(trimmed);
  };

  return (
    <div
      className={`flex flex-col h-full rounded-xl border ${theme.border} ${theme.bgSurface} overflow-hidden`}
    >
      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b ${theme.border} ${theme.bgSubtle}`}
      >
        <div className="min-w-0 flex items-center gap-2">
          <Eye className="w-4 h-4 text-blue-500 shrink-0" />
          <div className="min-w-0">
            <div className={`text-xs font-bold font-display truncate ${theme.textPrimary}`}>
              {title || t.canvas.title}
            </div>
            <div className={`text-[11px] truncate ${theme.textSecondary}`}>{t.canvas.title}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className={`inline-flex rounded-lg border ${theme.border} p-0.5 ${theme.bgSurface}`}>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === 'preview' ? `${theme.accentBg} text-white` : theme.textSecondary
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {t.canvas.livePreview}
            </button>
            <button
              type="button"
              onClick={() => setTab('code')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === 'code' ? `${theme.accentBg} text-white` : theme.textSecondary
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              {t.canvas.editCode}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${theme.border} ${theme.textSecondary} hover:opacity-85`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? t.common.copied : t.common.copy}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium whitespace-nowrap ${theme.border} ${theme.textSecondary} hover:opacity-85`}
          >
            <Download className="w-3.5 h-3.5" />
            {t.common.download}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className={`p-1.5 rounded-lg border ${theme.border} ${theme.textSecondary} hover:opacity-85`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-hidden bg-white dark:bg-[#090D16]">
        {!code.trim() ? (
          <div className={`h-full flex items-center justify-center p-6 text-center text-xs ${theme.textSecondary}`}>
            {t.canvas.emptyCode}
          </div>
        ) : tab === 'preview' ? (
          <iframe
            title={title || t.canvas.defaultTitle}
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="w-full h-full border-0 bg-white"
          />
        ) : (
          <textarea
            value={code}
            onChange={(e) => onChangeCode(e.target.value)}
            spellCheck={false}
            className="w-full h-full p-3.5 bg-[#090D16] text-slate-100 font-mono text-xs leading-relaxed resize-none focus:outline-none"
          />
        )}
      </div>

      {/* Refine Bar */}
      <form
        onSubmit={handleSubmitRefine}
        className={`flex items-center gap-2 px-3 py-2 border-t ${theme.border} ${theme.bgSubtle}`}
      >
        <input
          type="text"
          value={refineInput}
          onChange={(e) => setRefineInput(e.target.value)}
          placeholder={t.canvas.refinePlaceholder}
          className={`flex-1 min-w-0 px-3 py-1.5 rounded-lg border text-xs ${theme.bgSurface} ${theme.border} ${theme.textPrimary}`}
        />
        <button
          type="submit"
          disabled={!refineInput.trim() || busy}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 ${theme.accentBg} ${theme.accentHover} text-white`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {busy ? t.canvas.refining : t.canvas.refineBtn}
        </button>
      </form>
    </div>
  );
}
