'use client';

import React, { useState, useEffect } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { format as formatSql } from 'sql-formatter';
import jsBeautify from 'js-beautify';

interface DevToolsProps {
  tool: ToolDefinition;
}

export function DevTools({ tool }: DevToolsProps) {
  const [input, setInput] = useState<string>('');
  const [output, setOutput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // JSON indentation
  const [indentSpaces, setIndentSpaces] = useState<number>(2);

  // Base64 mode
  const [b64Mode, setB64Mode] = useState<'encode' | 'decode'>('encode');

  // UUID generator settings
  const [uuidCount, setUuidCount] = useState<number>(5);
  const [uuidHyphens, setUuidHyphens] = useState<boolean>(true);
  const [uuidUppercase, setUuidUppercase] = useState<boolean>(false);

  // Hash generator settings
  const [hashAlgorithm, setHashAlgorithm] = useState<'SHA-256' | 'SHA-1' | 'SHA-384' | 'SHA-512'>('SHA-256');

  // Regex tester settings
  const [regexPattern, setRegexPattern] = useState<string>('(\\w+)@(\\w+\\.\\w+)');
  const [regexFlags, setRegexFlags] = useState<string>('g');
  const [regexMatches, setRegexMatches] = useState<string[]>([]);

  // Timestamp settings (static default for stable SSR/prerender)
  const [timestampInput, setTimestampInput] = useState<string>('1700000000');
  const [dateInput, setDateInput] = useState<string>('2026-01-01T00:00');

  // URL parser output
  const [parsedUrl, setParsedUrl] = useState<Record<string, string> | null>(null);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 1. JSON FORMATTER & MINIFIER
  const formatJson = () => {
    setError(null);
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, indentSpaces));
    } catch (e: any) {
      setError('Invalid JSON syntax: ' + e.message);
    }
  };

  const minifyJson = () => {
    setError(null);
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed));
    } catch (e: any) {
      setError('Invalid JSON syntax: ' + e.message);
    }
  };

  // 2. JSON TO CSV & CSV TO JSON
  const jsonToCsv = () => {
    setError(null);
    try {
      const data = JSON.parse(input);
      if (!Array.isArray(data) || !data.length) {
        throw new Error('Input must be a non-empty array of JSON objects.');
      }
      const headers = Object.keys(data[0]);
      const csvLines = [headers.join(',')];
      data.forEach((row) => {
        const values = headers.map((h) => {
          const val = row[h] !== undefined ? String(row[h]) : '';
          return val.includes(',') ? `"${val}"` : val;
        });
        csvLines.push(values.join(','));
      });
      setOutput(csvLines.join('\n'));
    } catch (e: any) {
      setError('Conversion error: ' + e.message);
    }
  };

  const csvToJson = () => {
    setError(null);
    try {
      const lines = input.trim().split('\n');
      if (lines.length < 2) throw new Error('CSV must contain at least a header row and 1 data row.');
      const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
      const result = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = values[idx] || '';
        });
        result.push(obj);
      }
      setOutput(JSON.stringify(result, null, 2));
    } catch (e: any) {
      setError('Conversion error: ' + e.message);
    }
  };

  // 3. BASE64
  const processBase64 = (modeOverride?: 'encode' | 'decode') => {
    setError(null);
    const activeMode = modeOverride || b64Mode;
    try {
      if (activeMode === 'encode') {
        setOutput(btoa(unescape(encodeURIComponent(input))));
      } else {
        setOutput(decodeURIComponent(escape(atob(input))));
      }
    } catch (e: any) {
      setError('Base64 processing error: ' + e.message);
    }
  };

  // 4. CODE FORMATTERS (HTML, CSS, JS, SQL)
  const formatCode = () => {
    setError(null);
    try {
      if (tool.slug === 'html-formatter') {
        setOutput(jsBeautify.html(input, { indent_size: 2, wrap_line_length: 80 }));
      } else if (tool.slug === 'css-formatter') {
        setOutput(jsBeautify.css(input, { indent_size: 2 }));
      } else if (tool.slug === 'js-formatter') {
        setOutput(jsBeautify.js(input, { indent_size: 2 }));
      } else if (tool.slug === 'sql-formatter') {
        setOutput(formatSql(input));
      }
    } catch (e: any) {
      setError('Formatting error: ' + e.message);
    }
  };

  // 5. UUID GENERATOR
  const generateUuids = () => {
    const list: string[] = [];
    for (let i = 0; i < uuidCount; i++) {
      let id = crypto.randomUUID();
      if (!uuidHyphens) id = id.replace(/-/g, '');
      if (uuidUppercase) id = id.toUpperCase();
      list.push(id);
    }
    setOutput(list.join('\n'));
  };

  // 6. CRYPTOGRAPHIC HASH (SHA-256, SHA-1, etc.)
  const generateHash = async () => {
    setError(null);
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(input);
      const hashBuffer = await crypto.subtle.digest(hashAlgorithm, data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      setOutput(hashHex);
    } catch (e: any) {
      setError('Hash error: ' + e.message);
    }
  };

  // 7. REGEX TESTER
  const testRegex = () => {
    setError(null);
    try {
      const re = new RegExp(regexPattern, regexFlags);
      const matches = Array.from(input.matchAll(re));
      const results: string[] = [];
      matches.forEach((m, idx) => {
        results.push(`Match ${idx + 1}: "${m[0]}" (Index: ${m.index})`);
        if (m.length > 1) {
          for (let g = 1; g < m.length; g++) {
            results.push(`  Group ${g}: "${m[g]}"`);
          }
        }
      });
      setRegexMatches(results);
    } catch (e: any) {
      setError('Invalid Regex: ' + e.message);
      setRegexMatches([]);
    }
  };

  // 8. JWT DECODER
  const decodeJwt = () => {
    setError(null);
    try {
      const parts = input.trim().split('.');
      if (parts.length < 2) throw new Error('Invalid JWT token structure.');
      const header = JSON.parse(decodeURIComponent(escape(atob(parts[0].replace(/-/g, '+').replace(/_/g, '/')))));
      const payload = JSON.parse(decodeURIComponent(escape(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))));

      const decoded = {
        Header: header,
        Payload: payload,
      };

      let extra = '';
      if (payload.exp) {
        const expDate = new Date(payload.exp * 1000);
        const isExpired = Date.now() > payload.exp * 1000;
        extra = `\n// Token Status: ${isExpired ? 'EXPIRED' : 'VALID'} (Expires: ${expDate.toUTCString()})`;
      }

      setOutput(JSON.stringify(decoded, null, 2) + extra);
    } catch (e: any) {
      setError('JWT decoding failed: ' + e.message);
    }
  };

  // 9. URL PARSER
  const parseUrl = () => {
    setError(null);
    try {
      const parsed = new URL(input.trim());
      const components: Record<string, string> = {
        Protocol: parsed.protocol,
        Hostname: parsed.hostname,
        Port: parsed.port || '(default)',
        Pathname: parsed.pathname,
        'Search Query': parsed.search || '(none)',
        Hash: parsed.hash || '(none)',
        Origin: parsed.origin,
      };
      parsed.searchParams.forEach((val, key) => {
        components[`Query Param: ${key}`] = val;
      });
      setParsedUrl(components);
    } catch (e: any) {
      setError('Invalid URL: ' + e.message);
      setParsedUrl(null);
    }
  };

  // Initialize sample data on tool load
  useEffect(() => {
    if (tool.slug === 'timestamp-converter') {
      const now = Date.now();
      setTimestampInput(String(Math.floor(now / 1000)));
      setDateInput(new Date(now).toISOString().slice(0, 16));
    } else if (tool.slug === 'uuid-generator') {
      generateUuids();
    } else if (tool.slug === 'json-formatter' || tool.slug === 'json-minifier') {
      setInput('{\n  "name": "ToolBari",\n  "type": "platform",\n  "features": ["fast", "private", "client-side"]\n}');
    } else if (tool.slug === 'sql-formatter') {
      setInput('SELECT u.id, u.name, o.total FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.total > 100 ORDER BY o.total DESC;');
    } else if (tool.slug === 'regex-tester') {
      setInput('Contact us at support@toolbari.com or admin@example.org today!');
    }
  }, [tool.slug]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      {/* ─── UUID GENERATOR VIEW ────────────────────────── */}
      {tool.slug === 'uuid-generator' ? (
        <div className="card" style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Centered Controls Toolbar */}
          <div
            style={{
              display: 'flex',
              gap: 20,
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              padding: '16px 20px',
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Quantity:</label>
              <input
                type="number"
                min="1"
                max="50"
                value={uuidCount}
                onChange={(e) => setUuidCount(Number(e.target.value))}
                className="input"
                style={{ width: 72, textAlign: 'center', height: 38, padding: '4px 8px' }}
              />
            </div>

            <label className="checkbox-wrapper" style={{ fontSize: 13, userSelect: 'none' }}>
              <input type="checkbox" checked={uuidHyphens} onChange={(e) => setUuidHyphens(e.target.checked)} />
              <span style={{ fontWeight: 500 }}>Include Hyphens</span>
            </label>

            <label className="checkbox-wrapper" style={{ fontSize: 13, userSelect: 'none' }}>
              <input type="checkbox" checked={uuidUppercase} onChange={(e) => setUuidUppercase(e.target.checked)} />
              <span style={{ fontWeight: 500 }}>Uppercase</span>
            </label>

            <button
              onClick={generateUuids}
              className="btn btn-primary"
              style={{ padding: '9px 20px', fontSize: 13 }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
              </svg>
              Generate New UUIDs
            </button>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                Generated Output ({output.trim() ? output.trim().split('\n').length : 0} UUIDs)
              </span>
              <button
                onClick={() => handleCopy(output)}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {copied ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span style={{ color: 'var(--color-success)' }}>Copied!</span>
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copy All
                  </>
                )}
              </button>
            </div>
            <textarea
              readOnly
              value={output}
              className="input"
              style={{
                height: 220,
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 14,
                lineHeight: 1.7,
                backgroundColor: 'var(--color-bg-alt)',
              }}
            />
          </div>
        </div>
      ) : tool.slug === 'timestamp-converter' ? (
        /* ─── TIMESTAMP CONVERTER VIEW ────────────────────── */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Unix Timestamp to Date</h3>
            <input
              type="text"
              value={timestampInput}
              onChange={(e) => setTimestampInput(e.target.value)}
              className="input"
              style={{ fontFamily: 'monospace' }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              {(() => {
                const ts = parseInt(timestampInput, 10);
                const ms = ts > 10000000000 ? ts : ts * 1000;
                const d = new Date(ms);
                return !isNaN(d.getTime()) ? (
                  <>
                    <div style={{ fontSize: 13, padding: '8px 12px', background: 'var(--color-bg-alt)', borderRadius: 'var(--radius-sm)' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>UTC: </span>
                      <strong>{d.toUTCString()}</strong>
                    </div>
                    <div style={{ fontSize: 13, padding: '8px 12px', background: 'var(--color-bg-alt)', borderRadius: 'var(--radius-sm)' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>Local: </span>
                      <strong>{d.toLocaleString()}</strong>
                    </div>
                    <div style={{ fontSize: 13, padding: '8px 12px', background: 'var(--color-bg-alt)', borderRadius: 'var(--radius-sm)' }}>
                      <span style={{ color: 'var(--color-text-muted)' }}>ISO 8601: </span>
                      <strong>{d.toISOString()}</strong>
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 13, color: 'var(--color-error)' }}>Invalid timestamp format</div>
                );
              })()}
            </div>
          </div>

          <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Date to Unix Timestamp</h3>
            <input
              type="datetime-local"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="input"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              <div style={{ fontSize: 13, padding: '10px 12px', background: 'var(--color-bg-alt)', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Seconds:</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                  {Math.floor(new Date(dateInput).getTime() / 1000)}
                </span>
              </div>
              <div style={{ fontSize: 13, padding: '10px 12px', background: 'var(--color-bg-alt)', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Milliseconds:</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>
                  {new Date(dateInput).getTime()}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : tool.slug === 'regex-tester' ? (
        /* ─── REGEX TESTER VIEW ──────────────────────────── */
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'flex',
              gap: 12,
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--color-border)',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: 18, fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>/</span>
            <input
              type="text"
              placeholder="Regex pattern..."
              value={regexPattern}
              onChange={(e) => setRegexPattern(e.target.value)}
              className="input"
              style={{ flex: 1, minWidth: 200, fontFamily: 'JetBrains Mono, monospace' }}
            />
            <span style={{ fontSize: 18, fontFamily: 'monospace', color: 'var(--color-text-muted)' }}>/</span>
            <input
              type="text"
              placeholder="flags (g, i, m)"
              value={regexFlags}
              onChange={(e) => setRegexFlags(e.target.value)}
              className="input"
              style={{ width: 80, fontFamily: 'JetBrains Mono, monospace', textAlign: 'center' }}
            />
            <button onClick={testRegex} className="btn btn-primary" style={{ padding: '9px 20px', fontSize: 13 }}>
              Test Pattern
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8, color: 'var(--color-text-secondary)' }}>
                Test String
              </label>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="input"
                style={{ height: 220, fontSize: 13, lineHeight: 1.6 }}
              />
            </div>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8, color: 'var(--color-text-secondary)' }}>
                Matches Breakdown ({regexMatches.filter((m) => m.startsWith('Match')).length})
              </label>
              <div
                style={{
                  height: 220,
                  overflowY: 'auto',
                  backgroundColor: 'var(--color-bg-alt)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)',
                  padding: 14,
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 12,
                  lineHeight: 1.7,
                }}
              >
                {regexMatches.length ? (
                  regexMatches.map((m, i) => <div key={i}>{m}</div>)
                ) : (
                  <span style={{ color: 'var(--color-text-muted)' }}>Click &quot;Test Pattern&quot; to inspect matches.</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : tool.slug === 'url-parser' ? (
        /* ─── URL PARSER VIEW ────────────────────────────── */
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', maxWidth: 700, margin: '0 auto', width: '100%' }}>
            <input
              type="text"
              placeholder="https://example.com:8080/path/page?query=search&sort=desc#section"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="input"
              style={{ fontSize: 14 }}
            />
            <button onClick={parseUrl} className="btn btn-primary" style={{ fontSize: 13, flexShrink: 0, padding: '10px 20px' }}>
              Parse URL
            </button>
          </div>

          {parsedUrl && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 10 }}>
              {Object.entries(parsedUrl).map(([k, v]) => (
                <div key={k} style={{ padding: 12, borderRadius: 'var(--radius-md)', backgroundColor: 'var(--color-bg-alt)', border: '1px solid var(--color-border)' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{k}</div>
                  <div style={{ fontSize: 13, fontFamily: 'JetBrains Mono, monospace', fontWeight: 600, marginTop: 4, wordBreak: 'break-all', color: 'var(--color-text)' }}>
                    {v}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ─── GENERAL DEV DUAL-PANE VIEW ─────────────────── */
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Centered Controls Toolbar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'center',
              justifyContent: 'center',
              padding: '14px 20px',
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--color-border)',
            }}
          >
            {(tool.slug === 'json-formatter' || tool.slug === 'json-minifier') && (
              <>
                <button onClick={formatJson} className="btn btn-primary" style={{ padding: '8px 18px', fontSize: 13 }}>
                  Format JSON
                </button>
                <button onClick={minifyJson} className="btn btn-secondary" style={{ padding: '8px 18px', fontSize: 13 }}>
                  Minify JSON
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)' }}>Indent:</label>
                  <select
                    value={indentSpaces}
                    onChange={(e) => setIndentSpaces(Number(e.target.value))}
                    className="input"
                    style={{ width: 90, height: 34, fontSize: 12, padding: '2px 8px' }}
                  >
                    <option value={2}>2 spaces</option>
                    <option value={4}>4 spaces</option>
                  </select>
                </div>
              </>
            )}

            {tool.slug === 'json-to-csv' && (
              <button onClick={jsonToCsv} className="btn btn-primary" style={{ padding: '8px 20px', fontSize: 13 }}>
                Convert JSON to CSV
              </button>
            )}

            {tool.slug === 'csv-to-json' && (
              <button onClick={csvToJson} className="btn btn-primary" style={{ padding: '8px 20px', fontSize: 13 }}>
                Convert CSV to JSON
              </button>
            )}

            {tool.slug === 'base64-encoder' && (
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => { setB64Mode('encode'); processBase64('encode'); }}
                  className={`btn ${b64Mode === 'encode' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '8px 18px', fontSize: 13 }}
                >
                  Encode to Base64
                </button>
                <button
                  onClick={() => { setB64Mode('decode'); processBase64('decode'); }}
                  className={`btn ${b64Mode === 'decode' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '8px 18px', fontSize: 13 }}
                >
                  Decode from Base64
                </button>
              </div>
            )}

            {(tool.slug === 'html-formatter' || tool.slug === 'css-formatter' || tool.slug === 'js-formatter' || tool.slug === 'sql-formatter') && (
              <button onClick={formatCode} className="btn btn-primary" style={{ padding: '8px 22px', fontSize: 13 }}>
                Format Code
              </button>
            )}

            {tool.slug === 'jwt-decoder' && (
              <button onClick={decodeJwt} className="btn btn-primary" style={{ padding: '8px 22px', fontSize: 13 }}>
                Decode JWT Token
              </button>
            )}

            {tool.slug === 'sha256-generator' && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <select
                  value={hashAlgorithm}
                  onChange={(e) => setHashAlgorithm(e.target.value as any)}
                  className="input"
                  style={{ width: 120, height: 38, fontSize: 13 }}
                >
                  <option value="SHA-256">SHA-256</option>
                  <option value="SHA-1">SHA-1</option>
                  <option value="SHA-384">SHA-384</option>
                  <option value="SHA-512">SHA-512</option>
                </select>
                <button onClick={generateHash} className="btn btn-primary" style={{ padding: '8px 20px', fontSize: 13 }}>
                  Compute Hash
                </button>
              </div>
            )}
          </div>

          {/* Symmetrical Dual Textareas */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Input</label>
                {input && (
                  <button onClick={() => { setInput(''); setOutput(''); }} className="btn btn-ghost btn-sm" style={{ padding: '2px 8px', fontSize: 11 }}>
                    Clear
                  </button>
                )}
              </div>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste input here..."
                className="input"
                style={{ height: 280, fontFamily: 'JetBrains Mono, monospace', fontSize: 13, resize: 'vertical' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-accent)' }}>Result</label>
                {output && (
                  <button onClick={() => handleCopy(output)} className="btn btn-secondary btn-sm" style={{ padding: '2px 10px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {copied ? (
                      <span style={{ color: 'var(--color-success)' }}>Copied!</span>
                    ) : (
                      'Copy Output'
                    )}
                  </button>
                )}
              </div>
              <textarea
                readOnly
                value={output}
                placeholder="Output will appear here..."
                className="input"
                style={{
                  height: 280,
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 13,
                  resize: 'vertical',
                  backgroundColor: 'var(--color-bg-alt)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--color-error)',
            fontSize: 13,
            fontWeight: 500,
            textAlign: 'center',
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
