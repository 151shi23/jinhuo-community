'use client';

import React, { useState, useCallback } from 'react';

interface MarkdownProps {
  content: string;
  className?: string;
}

// Utility: wrap download for cross-origin
async function downloadImage(url: string, filename: string) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(blobUrl);
  } catch {
    window.open(url, '_blank');
  }
}

// Image renderer with download button
function ImageBlock({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const handleDownload = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const filename = (alt || 'image').replace(/[^\w\u4e00-\u9fa5-]/g, '_') + '.png';
    downloadImage(src, filename);
  }, [src, alt]);

  const handleError = () => {
    if (retryCount < 2) {
      // Retry with no-referrer
      setRetryCount(r => r + 1);
    } else {
      setError(true);
    }
  };

  return (
    <span className="inline-block my-2 relative group/img max-w-full">
      {!loaded && !error && (
        <span className="inline-block w-40 h-40 bg-[#23272f] rounded-lg animate-pulse flex items-center justify-center">
          <span className="text-[#6b7280] text-xs">加载中...</span>
        </span>
      )}
      {error ? (
        <a href={src} target="_blank" rel="noopener noreferrer"
           className="text-amber-400 hover:text-amber-300 text-xs underline break-all inline-block max-w-full">
          🖼️ {alt || '图片'}
        </a>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            crossOrigin="anonymous"
            className={`max-w-[240px] max-h-[240px] rounded-lg border border-[#23272f] object-contain bg-[#0f1117] ${loaded ? 'opacity-100' : 'absolute w-0 h-0'}`}
            onLoad={() => setLoaded(true)}
            onError={handleError}
            loading="eager"
          />
          {loaded && (
            <span className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover/img:opacity-100 transition-opacity">
              <button
                onClick={handleDownload}
                className="w-6 h-6 bg-[#0f1117]/80 hover:bg-amber-500 hover:text-[#0f1117] text-white rounded flex items-center justify-center"
                title="下载图片"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </button>
              <a
                href={src}
                target="_blank"
                rel="noopener noreferrer"
                className="w-6 h-6 bg-[#0f1117]/80 hover:bg-amber-500 hover:text-[#0f1117] text-white rounded flex items-center justify-center"
                title="新标签页打开"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </span>
          )}
        </>
      )}
    </span>
  );
}

// Simple but robust Markdown parser
function renderMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Split by images first to handle them inline
  // Pattern: ![alt](url)
  const parts: Array<{ type: 'text'; content: string } | { type: 'image'; alt: string; url: string }> = [];
  
  const imgRegex = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g;
  let lastIndex = 0;
  let match;
  while ((match = imgRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'image', alt: match[1], url: match[2] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ type: 'text', content: text.slice(lastIndex) });
  }

  let keyCounter = 0;

  for (const part of parts) {
    if (part.type === 'image') {
      nodes.push(<ImageBlock key={`img-${keyCounter++}`} src={part.url} alt={part.alt} />);
    } else {
      // Process text segments (split by lines for headers/lists/code)
      const lines = part.content.split('\n');
      const processedSegments: React.ReactNode[] = [];
      let inCodeBlock = false;
      let codeContent = '';
      let codeLang = '';
      let listBuffer: string[] = [];
      let listType: 'ul' | 'ol' | null = null;

      const flushList = () => {
        if (listBuffer.length === 0) return;
        if (listType === 'ul') {
          processedSegments.push(
            <ul key={`ul-${keyCounter++}`} className="list-disc pl-5 my-2 space-y-1">
              {listBuffer.map((item, i) => (
                <li key={i} className="text-[#e5e7eb]">{renderInline(item)}</li>
              ))}
            </ul>
          );
        } else if (listType === 'ol') {
          processedSegments.push(
            <ol key={`ol-${keyCounter++}`} className="list-decimal pl-5 my-2 space-y-1">
              {listBuffer.map((item, i) => (
                <li key={i} className="text-[#e5e7eb]">{renderInline(item)}</li>
              ))}
            </ol>
          );
        }
        listBuffer = [];
        listType = null;
      };

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Code block handling
        if (line.startsWith('```')) {
          flushList();
          if (!inCodeBlock) {
            inCodeBlock = true;
            codeLang = line.slice(3).trim();
            codeContent = '';
          } else {
            inCodeBlock = false;
            processedSegments.push(
              <div key={`code-${keyCounter++}`} className="relative group/code my-3 rounded-lg overflow-hidden border border-[#23272f] bg-[#0f1117]">
                {codeLang && (
                  <div className="px-3 py-1 bg-[#181b22] text-[#9ca3af] text-xs border-b border-[#23272f]">
                    {codeLang}
                  </div>
                )}
                <pre className="p-3 overflow-x-auto">
                  <code className="text-sm text-[#e5e7eb] font-mono whitespace-pre break-words">
                    {codeContent.trimEnd()}
                  </code>
                </pre>
                <button
                  onClick={() => navigator.clipboard.writeText(codeContent.trimEnd())}
                  className="absolute top-2 right-2 px-2 py-1 text-xs bg-[#23272f] hover:bg-[#2d323c] text-[#9ca3af] hover:text-white rounded transition-colors opacity-0 group-hover/code:opacity-100"
                >
                  复制
                </button>
              </div>
            );
          }
          continue;
        }

        if (inCodeBlock) {
          codeContent += line + '\n';
          continue;
        }

        // Headers
        const h1 = line.match(/^# (.+)/);
        const h2 = line.match(/^## (.+)/);
        const h3 = line.match(/^### (.+)/);
        if (h1 || h2 || h3) {
          flushList();
          const text = (h1 || h2 || h3)![1];
          const cls = h1 ? 'text-xl font-bold text-white my-3' : h2 ? 'text-lg font-bold text-white my-2' : 'text-base font-bold text-[#f9fafb] my-2';
          processedSegments.push(
            <h1 key={`h-${keyCounter++}`} className={cls}>{renderInline(text)}</h1>
          );
          continue;
        }

        // Lists
        const ulMatch = line.match(/^[-*] (.+)/);
        const olMatch = line.match(/^\d+\. (.+)/);
        if (ulMatch) {
          if (listType && listType !== 'ul') flushList();
          listType = 'ul';
          listBuffer.push(ulMatch[1]);
          continue;
        }
        if (olMatch) {
          if (listType && listType !== 'ol') flushList();
          listType = 'ol';
          listBuffer.push(olMatch[1]);
          continue;
        }

        // Empty line = list separator
        if (line.trim() === '' && listBuffer.length > 0) {
          flushList();
          continue;
        }

        // Regular paragraph
        flushList();
        if (line.trim() !== '') {
          processedSegments.push(
            <p key={`p-${keyCounter++}`} className="text-[#e5e7eb] text-sm leading-relaxed my-1 break-words">
              {renderInline(line)}
            </p>
          );
        }
      }

      // Flush remaining
      flushList();
      if (inCodeBlock) {
        // Unclosed code block
        processedSegments.push(
          <div key={`code-${keyCounter++}`} className="relative group/code my-3 rounded-lg overflow-hidden border border-[#23272f] bg-[#0f1117]">
            <pre className="p-3 overflow-x-auto">
              <code className="text-sm text-[#e5e7eb] font-mono whitespace-pre break-words">
                {codeContent}
              </code>
            </pre>
          </div>
        );
      }

      nodes.push(...processedSegments);
    }
  }

  return nodes;
}

// Inline formatter: bold, italic, code, links
function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Process in order: code, bold, italic, links
  const tokens: Array<{ type: 'text'; content: string } | { type: 'code'; content: string } | { type: 'bold'; content: string } | { type: 'italic'; content: string } | { type: 'link'; text: string; url: string }> = [];
  
  let remaining = text;
  // Simple sequential parser using regex
  const patterns = [
    { regex: /`([^`]+)`/, type: 'code' as const },
    { regex: /\*\*([^*]+)\*\*/, type: 'bold' as const },
    { regex: /\*([^*]+)\*/, type: 'italic' as const },
    { regex: /\[([^\]]+)\]\(([^)]+)\)/, type: 'link' as const },
  ];

  while (remaining.length > 0) {
    let earliestMatch: { index: number; length: number; match: RegExpExecArray; patternIndex: number } | null = null;
    for (let pi = 0; pi < patterns.length; pi++) {
      const m = patterns[pi].regex.exec(remaining);
      if (m && (!earliestMatch || m.index < earliestMatch.index)) {
        earliestMatch = { index: m.index, length: m[0].length, match: m, patternIndex: pi };
      }
    }
    if (!earliestMatch) {
      tokens.push({ type: 'text', content: remaining });
      break;
    }
    if (earliestMatch.index > 0) {
      tokens.push({ type: 'text', content: remaining.slice(0, earliestMatch.index) });
    }
    const p = patterns[earliestMatch.patternIndex];
    if (p.type === 'link') {
      tokens.push({ type: 'link', text: earliestMatch.match[1], url: earliestMatch.match[2] });
    } else {
      tokens.push({ type: p.type, content: earliestMatch.match[1] });
    }
    remaining = remaining.slice(earliestMatch.index + earliestMatch.length);
  }

  let k = 0;
  for (const t of tokens) {
    if (t.type === 'text') nodes.push(<React.Fragment key={`t-${k++}`}>{t.content}</React.Fragment>);
    else if (t.type === 'code') nodes.push(<code key={`ic-${k++}`} className="bg-[#23272f] text-amber-400 px-1.5 py-0.5 rounded text-xs font-mono break-all">{t.content}</code>);
    else if (t.type === 'bold') nodes.push(<strong key={`b-${k++}`} className="font-bold text-white">{t.content}</strong>);
    else if (t.type === 'italic') nodes.push(<em key={`i-${k++}`} className="italic text-[#fbbf24]">{t.content}</em>);
    else if (t.type === 'link') nodes.push(
      <a key={`l-${k++}`} href={t.url} target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:text-amber-300 underline break-all">{t.text}</a>
    );
  }

  return nodes;
}

export default function AIMarkdown({ content, className }: MarkdownProps) {
  return (
    <div className={`break-words overflow-hidden ${className || ''}`}>
      {renderMarkdown(content)}
    </div>
  );
}
