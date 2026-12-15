import React, { useState } from 'react';
import { Check, Copy, Eye, FileDown } from 'lucide-react';
import { AppLanguage, ChatSource, ThemeDefinition } from '../types';
import { getTranslations } from '../i18n';
import { downloadMarkdownAsPdf, extractPdfSpec } from '../utils/pdf';

interface RichMessageProps {
  text: string;
  theme: ThemeDefinition;
  sources?: ChatSource[];
  language?: AppLanguage;
  onOpenCanvas?: (code: string, lang: string) => void;
}

function isPreviewableMarkup(code: string, lang: string): boolean {
  const normalizedLang = lang.trim().toLowerCase();
  if (normalizedLang === 'html' || normalizedLang === 'htm' || normalizedLang === 'svg') {
    return true;
  }
  const trimmed = code.trim().toLowerCase();
  return (
    trimmed.startsWith('<!doctype html') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<svg')
  );
}

function CodeBlock({
  code,
  lang,
  language,
  onOpenCanvas,
}: {
  code: string;
  lang: string;
  language: AppLanguage;
  onOpenCanvas?: (code: string, lang: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const t = getTranslations(language);
  const canPreview = Boolean(onOpenCanvas) && isPreviewableMarkup(code, lang);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-2.5 rounded-lg border border-slate-700/70 bg-[#090D16] text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#111827] border-b border-slate-800 text-[11px] font-mono text-slate-300">
        <span>{lang || 'code'}</span>
        <div className="flex items-center gap-3">
          {canPreview && onOpenCanvas && (
            <button
              type="button"
              onClick={() => onOpenCanvas(code, lang || 'html')}
              className="flex items-center gap-1 text-blue-400 hover:text-blue-300 font-sans font-semibold transition-colors"
            >
              <Eye className="w-3 h-3" />
              {t.canvas.openCanvas}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? t.common.copied : t.common.copy}
          </button>
        </div>
      </div>
      <pre className="p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(
  line: string,
  keyPrefix: string,
  sources?: ChatSource[]
): React.ReactNode[] {
  // Tokenize inline code, markdown links, [1]-style citations, bare URLs, bold, and italic safely
  const tokenRegex =
    /(`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|\[\d{1,2}\]|https?:\/\/[^\s<>()]+|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-black/15 dark:bg-white/10 font-mono text-[0.85em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (/^\[\d{1,2}\]$/.test(token)) {
      const citationIdx = Number(token.slice(1, -1)) - 1;
      const matchedSource = sources && citationIdx >= 0 ? sources[citationIdx] : undefined;
      if (matchedSource?.uri) {
        parts.push(
          <a
            key={key}
            href={matchedSource.uri}
            target="_blank"
            rel="noopener noreferrer"
            title={matchedSource.title || matchedSource.uri}
            className="inline-flex items-center justify-center align-super mx-0.5 px-1.5 py-0 rounded bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 text-[10px] font-bold font-mono leading-tight transition-colors"
          >
            {token.slice(1, -1)}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-500 hover:underline font-medium"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        parts.push(token);
      }
    } else if (/^https?:\/\//i.test(token)) {
      const cleanUrl = token.replace(/[.,!?;:'")]+$/, '');
      const trailing = token.slice(cleanUrl.length);
      parts.push(
        <React.Fragment key={key}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-500 hover:underline font-medium break-all"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }

  return parts;
}

function renderMarkdownBlock(
  block: string,
  theme: ThemeDefinition,
  blockIdx: number,
  sources?: ChatSource[]
): React.ReactNode {
  const lines = block.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown table detection
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|/.test(lines[i + 1].trim())
    ) {
      const headerCells = trimmed
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((c) => c.trim());
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(
          lines[i]
            .trim()
            .replace(/^\||\|$/g, '')
            .split('|')
            .map((c) => c.trim())
        );
        i++;
      }
      elements.push(
        <div key={`tbl-${blockIdx}-${i}`} className={`my-2.5 overflow-x-auto rounded-lg border ${theme.border}`}>
          <table className="w-full text-xs text-left border-collapse">
            <thead className={theme.bgSurface}>
              <tr className={`border-b ${theme.border}`}>
                {headerCells.map((cell, ci) => (
                  <th key={ci} className="px-3 py-2 font-semibold">
                    {renderInline(cell, `th-${blockIdx}-${i}-${ci}`, sources)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className={`border-t ${theme.border}`}>
                  {headerCells.map((_, ci) => (
                    <td key={ci} className="px-3 py-2 align-top">
                      {renderInline(row[ci] || '', `td-${blockIdx}-${i}-${ri}-${ci}`, sources)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `h-${blockIdx}-${i}`, sources);
      if (level === 1) {
        elements.push(
          <h3 key={`h-${blockIdx}-${i}`} className="text-base font-bold font-display mt-2 mb-1">
            {content}
          </h3>
        );
      } else if (level === 2) {
        elements.push(
          <h4 key={`h-${blockIdx}-${i}`} className="text-sm font-bold font-display mt-2 mb-1">
            {content}
          </h4>
        );
      } else {
        elements.push(
          <h5 key={`h-${blockIdx}-${i}`} className="text-xs font-bold uppercase tracking-wide mt-2 mb-0.5 opacity-85">
            {content}
          </h5>
        );
      }
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`ul-${blockIdx}-${i}`} className="list-disc pl-5 space-y-1 my-1.5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `uli-${blockIdx}-${i}-${idx}`, sources)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`ol-${blockIdx}-${i}`} className="list-decimal pl-5 space-y-1 my-1.5">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `oli-${blockIdx}-${i}-${idx}`, sources)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <blockquote
          key={`bq-${blockIdx}-${i}`}
          className={`border-l-2 border-amber-500 pl-3 py-0.5 my-1.5 text-xs italic ${theme.textSecondary}`}
        >
          {renderInline(quoteLines.join(' '), `bqt-${blockIdx}-${i}`, sources)}
        </blockquote>
      );
      continue;
    }

    // Normal paragraph
    elements.push(
      <p key={`p-${blockIdx}-${i}`} className="my-1 leading-relaxed">
        {renderInline(line, `p-${blockIdx}-${i}`, sources)}
      </p>
    );
    i++;
  }

  return elements;
}

export const RichMessage = React.memo(function RichMessage({
  text,
  theme,
  sources,
  language = 'en',
  onOpenCanvas,
}: RichMessageProps) {
  const t = getTranslations(language);
  const pdfSpec = extractPdfSpec(text);
  const displayText = pdfSpec.hasPdfDirective ? pdfSpec.bodyText : text;

  const segments: Array<{ type: 'text' | 'code'; content: string; lang?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)(?:```|$)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(displayText)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', content: displayText.slice(lastIdx, match.index) });
    }
    segments.push({
      type: 'code',
      lang: match[1] || '',
      content: match[2].replace(/\n$/, ''),
    });
    lastIdx = fenceRegex.lastIndex;
  }

  if (lastIdx < displayText.length) {
    segments.push({ type: 'text', content: displayText.slice(lastIdx) });
  }

  if (segments.length === 0) {
    segments.push({ type: 'text', content: displayText });
  }

  return (
    <div className="space-y-1 text-sm">
      {pdfSpec.hasPdfDirective && (
        <div
          className={`mb-2.5 p-3 rounded-lg border ${theme.border} ${theme.bgSurface} flex flex-wrap items-center justify-between gap-2`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-500">
              {t.chat.pdfReadyLabel}
            </div>
            <div className="text-xs font-bold font-display truncate">{pdfSpec.title}</div>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadMarkdownAsPdf({
                title: pdfSpec.title,
                content: pdfSpec.bodyText,
              })
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${theme.accentBg} ${theme.accentHover} text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
          >
            <FileDown className="w-3.5 h-3.5" />
            {t.chat.downloadPdf}
          </button>
        </div>
      )}
      {segments.map((seg, idx) =>
        seg.type === 'code' ? (
          <CodeBlock
            key={`cb-${idx}`}
            code={seg.content}
            lang={seg.lang || ''}
            language={language}
            onOpenCanvas={onOpenCanvas}
          />
        ) : (
          <React.Fragment key={`tb-${idx}`}>
            {renderMarkdownBlock(seg.content, theme, idx, sources)}
          </React.Fragment>
        )
      )}
    </div>
  );
});
