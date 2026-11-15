'use client';

import React, { useState, useMemo } from 'react';
import type { ToolDefinition } from '@/config/tools';
import * as diff from 'diff';
import { marked } from 'marked';

interface TextToolsProps {
  tool: ToolDefinition;
}

export function TextTools({ tool }: TextToolsProps) {
  const [input, setInput] = useState<string>('');
  const [output, setOutput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // URL Encoder / Decoder
  const encodeUrlComponent = () => {
    setError(null);
    try {
      setOutput(encodeURIComponent(input));
    } catch (err: any) {
      setError('URL encoding failed: ' + (err?.message || 'Invalid characters'));
    }
  };

  const decodeUrlComponent = () => {
    setError(null);
    try {
      setOutput(decodeURIComponent(input.replace(/\+/g, ' ')));
    } catch (err: any) {
      setError('Malformed URI sequence: ' + (err?.message || 'Invalid percent encoding'));
    }
  };

  const encodeFullUrl = () => {
    setError(null);
    try {
      setOutput(encodeURI(input));
    } catch (err: any) {
      setError('Full URL encoding failed: ' + (err?.message || 'Invalid URI'));
    }
  };

  // HTML Entity Encoder / Escape
  const escapeHtml = () => {
    setError(null);
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    setOutput(input.replace(/[&<>"']/g, (m) => map[m]));
  };

  const encodeAllEntities = () => {
    setError(null);
    setOutput(
      input.replace(/[\u00A0-\u9999<>&"']/gim, (i) => `&#${i.charCodeAt(0)};`)
    );
  };

  const unescapeHtml = () => {
    setError(null);
    try {
      const doc = new DOMParser().parseFromString(input, 'text/html');
      setOutput(doc.documentElement.textContent || '');
    } catch (err: any) {
      setError('HTML unescape failed: ' + (err?.message || 'Invalid HTML entity sequence'));
    }
  };

  // Text diff states
  const [diffOriginal, setDiffOriginal] = useState<string>('The quick brown fox jumps over the lazy dog.');
  const [diffModified, setDiffModified] = useState<string>('The fast brown fox leaps over the sleepy dog.');

  // Find & replace states
  const [findStr, setFindStr] = useState<string>('');
  const [replaceStr, setReplaceStr] = useState<string>('');
  const [matchCase, setMatchCase] = useState<boolean>(false);
  const [useRegex, setUseRegex] = useState<boolean>(false);

  // Lorem ipsum states
  const [loremCount, setLoremCount] = useState<number>(3);
  const [loremType, setLoremType] = useState<'paragraphs' | 'sentences' | 'words'>('paragraphs');

  // Slug states
  const [slugSeparator, setSlugSeparator] = useState<string>('-');

  // Copy helper
  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Word & Character count metrics
  const stats = useMemo(() => {
    const text = input;
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    const characters = text.length;
    const charactersNoSpaces = text.replace(/\s/g, '').length;
    const lines = text ? text.split('\n').length : 0;
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter(Boolean).length : 0;
    const paragraphs = trimmed ? trimmed.split(/\n+/).filter(Boolean).length : 0;
    const readingTimeMin = Math.ceil(words / 200);
    const speakingTimeMin = Math.ceil(words / 130);

    return {
      words,
      characters,
      charactersNoSpaces,
      lines,
      sentences,
      paragraphs,
      readingTimeMin,
      speakingTimeMin,
    };
  }, [input]);

  // Case Conversion functions
  const convertCase = (type: string) => {
    if (!input) return;
    let res = '';
    switch (type) {
      case 'upper':
        res = input.toUpperCase();
        break;
      case 'lower':
        res = input.toLowerCase();
        break;
      case 'title':
        res = input.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
        break;
      case 'sentence':
        res = input.toLowerCase().replace(/(^\s*\w|[.!?]\s*\w)/g, (c) => c.toUpperCase());
        break;
      case 'camel':
        res = input
          .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
          .replace(/^[A-Z]/, (c) => c.toLowerCase());
        break;
      case 'pascal':
        res = input
          .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
          .replace(/^[a-z]/, (c) => c.toUpperCase());
        break;
      case 'snake':
        res = input
          .trim()
          .toLowerCase()
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '');
        break;
      case 'kebab':
        res = input
          .trim()
          .toLowerCase()
          .replace(/[^a-zA-Z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        break;
      case 'constant':
        res = input
          .trim()
          .toUpperCase()
          .replace(/[^a-zA-Z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '');
        break;
      default:
        res = input;
    }
    setOutput(res);
  };

  // Duplicate Lines cleaner
  const removeDuplicates = () => {
    const lines = input.split('\n');
    const seen = new Set<string>();
    const filtered = lines.filter((line) => {
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    });
    setOutput(filtered.join('\n'));
  };

  // Text Sorter
  const sortText = (order: 'az' | 'za' | 'length' | 'reverse') => {
    const lines = input.split('\n');
    let sorted = [...lines];
    if (order === 'az') sorted.sort((a, b) => a.localeCompare(b));
    else if (order === 'za') sorted.sort((a, b) => b.localeCompare(a));
    else if (order === 'length') sorted.sort((a, b) => a.length - b.length);
    else if (order === 'reverse') sorted.reverse();
    setOutput(sorted.join('\n'));
  };

  // Whitespace Cleaner
  const cleanWhitespace = () => {
    const cleaned = input
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join('\n');
    setOutput(cleaned);
  };

  // Find & Replace
  const doFindReplace = () => {
    if (!findStr) {
      setOutput(input);
      return;
    }
    try {
      const flags = matchCase ? 'g' : 'gi';
      const regex = useRegex ? new RegExp(findStr, flags) : new RegExp(findStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
      setOutput(input.replace(regex, replaceStr));
    } catch {
      setOutput(input);
    }
  };

  // Generate Lorem Ipsum
  const generateLorem = () => {
    const wordsPool = [
      'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'curabitur', 'vel',
      'hendrerit', 'libero', 'eleifend', 'blandit', 'nunc', 'ornare', 'odio', 'ut', 'orci', 'gravida',
      'imperdiet', 'nullam', 'purus', 'lacinia', 'a', 'pretium', 'quis', 'congue', 'praesent', 'sagittis'
    ];

    if (loremType === 'words') {
      const words: string[] = [];
      for (let i = 0; i < loremCount; i++) {
        words.push(wordsPool[i % wordsPool.length]);
      }
      setOutput(words.join(' '));
    } else if (loremType === 'sentences') {
      const sentences: string[] = [];
      for (let i = 0; i < loremCount; i++) {
        const len = 8 + (i % 6);
        const w = [];
        for (let j = 0; j < len; j++) {
          w.push(wordsPool[(i * 3 + j) % wordsPool.length]);
        }
        const s = w.join(' ');
        sentences.push(s.charAt(0).toUpperCase() + s.slice(1) + '.');
      }
      setOutput(sentences.join(' '));
    } else {
      const paras: string[] = [];
      for (let p = 0; p < loremCount; p++) {
        const sentences: string[] = [];
        for (let s = 0; s < 4; s++) {
          const len = 9 + (s % 5);
          const w = [];
          for (let j = 0; j < len; j++) {
            w.push(wordsPool[(p * 5 + s * 3 + j) % wordsPool.length]);
          }
          const str = w.join(' ');
          sentences.push(str.charAt(0).toUpperCase() + str.slice(1) + '.');
        }
        paras.push(sentences.join(' '));
      }
      setOutput(paras.join('\n\n'));
    }
  };

  // Slugifier
  const generateSlug = () => {
    const slug = input
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, slugSeparator)
      .replace(new RegExp(`^${slugSeparator}+|${slugSeparator}+$`, 'g'), '');
    setOutput(slug);
  };

  // Diff comparison
  const diffResult = useMemo(() => {
    if (tool.slug !== 'text-diff') return [];
    return diff.diffWords(diffOriginal, diffModified);
  }, [tool.slug, diffOriginal, diffModified]);

  // Markdown rendering
  const renderedMarkdown = useMemo(() => {
    if (tool.slug !== 'markdown-preview' || !input) return '';
    try {
      return marked.parse(input) as string;
    } catch {
      return '';
    }
  }, [tool.slug, input]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* 1. TEXT DIFF COMPARISON */}
      {tool.slug === 'text-diff' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Original Text
              </label>
              <textarea
                value={diffOriginal}
                onChange={(e) => setDiffOriginal(e.target.value)}
                className="input"
                style={{ height: 200, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }}
              />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Modified Text
              </label>
              <textarea
                value={diffModified}
                onChange={(e) => setDiffModified(e.target.value)}
                className="input"
                style={{ height: 200, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }}
              />
            </div>
          </div>

          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Visual Word Diff:</div>
            <div
              style={{
                padding: 16,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-bg-alt)',
                fontFamily: 'monospace',
                fontSize: 14,
                lineHeight: 1.8,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {diffResult.map((part, index) => {
                const color = part.added ? '#15803d' : part.removed ? '#b91c1c' : 'inherit';
                const bg = part.added ? 'rgba(34, 197, 94, 0.2)' : part.removed ? 'rgba(239, 68, 68, 0.2)' : 'transparent';
                const decoration = part.removed ? 'line-through' : 'none';
                return (
                  <span
                    key={index}
                    style={{
                      color,
                      backgroundColor: bg,
                      textDecoration: decoration,
                      borderRadius: 3,
                      padding: '1px 3px',
                    }}
                  >
                    {part.value}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      ) : tool.slug === 'markdown-preview' ? (
        /* 2. MARKDOWN LIVE PREVIEW */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Markdown Input:</label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="# Heading 1&#10;&#10;Write some **bold** and *italic* markdown here..."
              className="input"
              style={{ height: 400, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>HTML Preview:</label>
              <button
                onClick={() => handleCopy(renderedMarkdown)}
                className="btn btn-secondary"
                style={{ fontSize: 12, padding: '4px 10px' }}
              >
                {copied ? 'Copied HTML!' : 'Copy HTML'}
              </button>
            </div>
            <div
              className="card"
              style={{
                height: 400,
                overflowY: 'auto',
                padding: 20,
                backgroundColor: 'var(--color-bg-card)',
              }}
              dangerouslySetInnerHTML={{ __html: renderedMarkdown || '<span style="color:var(--color-text-muted)">Preview will appear here...</span>' }}
            />
          </div>
        </div>
      ) : tool.slug === 'lorem-ipsum' ? (
        /* 3. LOREM IPSUM GENERATOR */
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Generate:</label>
              <input
                type="number"
                min="1"
                max="50"
                value={loremCount}
                onChange={(e) => setLoremCount(Number(e.target.value))}
                className="input"
                style={{ width: 80 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              {(['paragraphs', 'sentences', 'words'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setLoremType(t)}
                  className={`btn ${loremType === t ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: 13, textTransform: 'capitalize' }}
                >
                  {t}
                </button>
              ))}
            </div>

            <button onClick={generateLorem} className="btn btn-primary" style={{ fontSize: 13 }}>
              Generate
            </button>
          </div>

          {output && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button onClick={() => handleCopy(output)} className="btn btn-secondary" style={{ fontSize: 12 }}>
                  {copied ? 'Copied!' : 'Copy Text'}
                </button>
              </div>
              <textarea
                readOnly
                value={output}
                className="input"
                style={{ height: 260, fontSize: 14, lineHeight: 1.6 }}
              />
            </div>
          )}
        </div>
      ) : (
        /* 4. STANDARD TEXT PROCESSING INTERFACE */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Word Counter Live Metrics */}
          {(tool.slug === 'word-counter' || tool.slug === 'character-counter' || tool.slug === 'reading-time') && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: 12,
              }}
            >
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-accent)' }}>{stats.words}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Words</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stats.characters}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Characters</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stats.charactersNoSpaces}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Without Spaces</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stats.sentences}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Sentences</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stats.readingTimeMin} min</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Reading Time</div>
              </div>
              <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stats.speakingTimeMin} min</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Speaking Time</div>
              </div>
            </div>
          )}

          {/* Text Input Area */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Input Text:</label>
              {input && (
                <button onClick={() => { setInput(''); setOutput(''); }} className="btn btn-ghost" style={{ fontSize: 12 }}>
                  Clear
                </button>
              )}
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste or type your text here..."
              className="input"
              style={{ height: 180, fontSize: 14, lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>

          {/* Action Toolbar depending on tool - Centered */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', alignItems: 'center', padding: '14px 16px', backgroundColor: 'var(--color-bg-alt)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--color-border)' }}>
            {tool.slug === 'case-converter' && (
              <>
                <button onClick={() => convertCase('upper')} className="btn btn-secondary btn-sm">UPPERCASE</button>
                <button onClick={() => convertCase('lower')} className="btn btn-secondary btn-sm">lowercase</button>
                <button onClick={() => convertCase('title')} className="btn btn-secondary btn-sm">Title Case</button>
                <button onClick={() => convertCase('sentence')} className="btn btn-secondary btn-sm">Sentence case</button>
                <button onClick={() => convertCase('camel')} className="btn btn-secondary btn-sm">camelCase</button>
                <button onClick={() => convertCase('pascal')} className="btn btn-secondary btn-sm">PascalCase</button>
                <button onClick={() => convertCase('kebab')} className="btn btn-secondary btn-sm">kebab-case</button>
                <button onClick={() => convertCase('snake')} className="btn btn-secondary btn-sm">snake_case</button>
                <button onClick={() => convertCase('constant')} className="btn btn-secondary btn-sm">CONSTANT_CASE</button>
              </>
            )}

            {tool.slug === 'remove-duplicates' && (
              <button onClick={removeDuplicates} className="btn btn-primary btn-sm">
                Remove Duplicate Lines
              </button>
            )}

            {tool.slug === 'text-sorter' && (
              <>
                <button onClick={() => sortText('az')} className="btn btn-secondary btn-sm">A to Z</button>
                <button onClick={() => sortText('za')} className="btn btn-secondary btn-sm">Z to A</button>
                <button onClick={() => sortText('length')} className="btn btn-secondary btn-sm">By Line Length</button>
                <button onClick={() => sortText('reverse')} className="btn btn-secondary btn-sm">Reverse Lines</button>
              </>
            )}

            {tool.slug === 'whitespace-cleaner' && (
              <button onClick={cleanWhitespace} className="btn btn-primary btn-sm">
                Clean Trailing & Redundant Whitespace
              </button>
            )}

            {tool.slug === 'text-to-slug' && (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <label style={{ fontSize: 13, fontWeight: 500 }}>Separator:</label>
                <select
                  value={slugSeparator}
                  onChange={(e) => setSlugSeparator(e.target.value)}
                  className="input"
                  style={{ width: 110, height: 34, fontSize: 13 }}
                >
                  <option value="-">Hyphen (-)</option>
                  <option value="_">Underscore (_)</option>
                </select>
                <button onClick={generateSlug} className="btn btn-primary btn-sm">
                  Generate Slug
                </button>
              </div>
            )}

            {tool.slug === 'find-replace' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                  <input
                    type="text"
                    placeholder="Find..."
                    value={findStr}
                    onChange={(e) => setFindStr(e.target.value)}
                    className="input"
                  />
                  <input
                    type="text"
                    placeholder="Replace with..."
                    value={replaceStr}
                    onChange={(e) => setReplaceStr(e.target.value)}
                    className="input"
                  />
                </div>
                <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                  <label className="checkbox-wrapper" style={{ fontSize: 13 }}>
                    <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />
                    <span>Match Case</span>
                  </label>
                  <label className="checkbox-wrapper" style={{ fontSize: 13 }}>
                    <input type="checkbox" checked={useRegex} onChange={(e) => setUseRegex(e.target.checked)} />
                    <span>Regex</span>
                  </label>
                  <button onClick={doFindReplace} className="btn btn-primary" style={{ fontSize: 13 }}>
                    Replace All
                  </button>
                </div>
              </div>
            )}

            {tool.slug === 'url-encoder' && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button onClick={encodeUrlComponent} className="btn btn-primary btn-sm">
                  Encode Component (encodeURIComponent)
                </button>
                <button onClick={decodeUrlComponent} className="btn btn-secondary btn-sm">
                  Decode Component (decodeURIComponent)
                </button>
                <button onClick={encodeFullUrl} className="btn btn-secondary btn-sm">
                  Encode Full URL (encodeURI)
                </button>
              </div>
            )}

            {tool.slug === 'html-entity-encoder' && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button onClick={escapeHtml} className="btn btn-primary btn-sm">
                  Escape HTML (&lt;, &gt;, &amp;, &quot;, &#39;)
                </button>
                <button onClick={encodeAllEntities} className="btn btn-secondary btn-sm">
                  Encode All Entities (&#NNN;)
                </button>
                <button onClick={unescapeHtml} className="btn btn-secondary btn-sm">
                  Unescape / Decode Entities
                </button>
              </div>
            )}
          </div>

          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: 'var(--color-error)',
                fontSize: 13,
                textAlign: 'center',
              }}
            >
              {error}
            </div>
          )}

          {/* Processed Output */}
          {output && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-success)' }}>Result:</label>
                <button onClick={() => handleCopy(output)} className="btn btn-secondary" style={{ fontSize: 12 }}>
                  {copied ? 'Copied!' : 'Copy Result'}
                </button>
              </div>
              <textarea
                readOnly
                value={output}
                className="input"
                style={{ height: 160, fontSize: 14, lineHeight: 1.5, resize: 'vertical' }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
