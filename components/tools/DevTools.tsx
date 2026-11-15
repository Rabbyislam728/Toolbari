'use client';

import React, { useState, useEffect, useMemo } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { format as formatSql } from 'sql-formatter';
import jsBeautify from 'js-beautify';

interface DevToolsProps {
  tool: ToolDefinition;
}

// ─── Color Helper Math ─────────────────────────────────────────
function parseHex(hex: string): [number, number, number] | null {
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const h = ((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b)).toString(16).slice(1).toUpperCase();
  return `#${h}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
      case gNorm: h = (bNorm - rNorm) / d + 2; break;
      case bNorm: h = (rNorm - gNorm) / d + 4; break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0, g = 0, b = 0;

  if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
  else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
  else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
  else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
  else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
  else if (h >= 300 && h < 360) { r = c; g = 0; b = x; }

  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (max !== min) {
    switch (max) {
      case rNorm: h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0); break;
      case gNorm: h = (bNorm - rNorm) / d + 2; break;
      case bNorm: h = (rNorm - gNorm) / d + 4; break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(v * 100)];
}

function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  // sRGB to XYZ
  let rN = r / 255;
  let gN = g / 255;
  let bN = b / 255;

  rN = rN > 0.04045 ? Math.pow((rN + 0.055) / 1.055, 2.4) : rN / 12.92;
  gN = gN > 0.04045 ? Math.pow((gN + 0.055) / 1.055, 2.4) : gN / 12.92;
  bN = bN > 0.04045 ? Math.pow((bN + 0.055) / 1.055, 2.4) : bN / 12.92;

  let x = (rN * 0.4124 + gN * 0.3576 + bN * 0.1805) / 0.95047;
  let y = (rN * 0.2126 + gN * 0.7152 + bN * 0.0722) / 1.00000;
  let z = (rN * 0.0193 + gN * 0.1192 + bN * 0.9505) / 1.08883;

  x = x > 0.008856 ? Math.pow(x, 1 / 3) : (7.787 * x) + (16 / 116);
  y = y > 0.008856 ? Math.pow(y, 1 / 3) : (7.787 * y) + (16 / 116);
  z = z > 0.008856 ? Math.pow(z, 1 / 3) : (7.787 * z) + (16 / 116);

  const L = (116 * y) - 16;
  const a = 500 * (x - y);
  const bVal = 200 * (y - z);
  return [L, a, bVal];
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  const [sR, sG, sB] = [r, g, b].map((v) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * sR + 0.7152 * sG + 0.0722 * sB;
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

  // Timestamp settings
  const [timestampInput, setTimestampInput] = useState<string>('1700000000');
  const [dateInput, setDateInput] = useState<string>('2026-01-01T00:00');

  // URL parser output
  const [parsedUrl, setParsedUrl] = useState<Record<string, string> | null>(null);

  // ─── Color Converter State ───
  const [colorHex, setColorHex] = useState<string>('#FF5B1F');
  const [colorRgb, setColorRgb] = useState<string>('rgb(255, 91, 31)');
  const [colorHsl, setColorHsl] = useState<string>('hsl(16, 100%, 56%)');
  const [colorHsv, setColorHsv] = useState<string>('hsv(16, 88%, 100%)');

  // ─── Color Diff Checker State ───
  const [diffColorA, setDiffColorA] = useState<string>('#FF5B1F');
  const [diffColorB, setDiffColorB] = useState<string>('#111111');

  // ─── Random Test Data Generator State ───
  const [randomSchema, setRandomSchema] = useState<string>('users');
  const [randomCount, setRandomCount] = useState<number>(10);
  const [randomFormat, setRandomFormat] = useState<'json' | 'csv' | 'text'>('json');

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Color Converter Sync
  const updateFromHex = (hex: string) => {
    setColorHex(hex);
    const rgb = parseHex(hex);
    if (!rgb) return;
    setColorRgb(`rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`);
    const [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    setColorHsl(`hsl(${h}, ${s}%, ${l}%)`);
    const [h2, s2, v] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
    setColorHsv(`hsv(${h2}, ${s2}%, ${v}%)`);
  };

  const updateFromRgb = (rgbStr: string) => {
    setColorRgb(rgbStr);
    const match = rgbStr.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (!match) return;
    const r = parseInt(match[1], 10);
    const g = parseInt(match[2], 10);
    const b = parseInt(match[3], 10);
    if (r > 255 || g > 255 || b > 255) return;
    const hex = rgbToHex(r, g, b);
    setColorHex(hex);
    const [h, s, l] = rgbToHsl(r, g, b);
    setColorHsl(`hsl(${h}, ${s}%, ${l}%)`);
    const [h2, s2, v] = rgbToHsv(r, g, b);
    setColorHsv(`hsv(${h2}, ${s2}%, ${v}%)`);
  };

  const updateFromHsl = (hslStr: string) => {
    setColorHsl(hslStr);
    const match = hslStr.match(/(\d+)\s*,\s*(\d+)%?\s*,\s*(\d+)%?/);
    if (!match) return;
    const h = parseInt(match[1], 10);
    const s = parseInt(match[2], 10);
    const l = parseInt(match[3], 10);
    const [r, g, b] = hslToRgb(h, s, l);
    setColorHex(rgbToHex(r, g, b));
    setColorRgb(`rgb(${r}, ${g}, ${b})`);
    const [h2, s2, v] = rgbToHsv(r, g, b);
    setColorHsv(`hsv(${h2}, ${s2}%, ${v}%)`);
  };

  // Color Diff Calculation
  const colorDiffData = useMemo(() => {
    const rgbA = parseHex(diffColorA);
    const rgbB = parseHex(diffColorB);
    if (!rgbA || !rgbB) return null;

    // Euclidean Distance
    const eucDist = Math.sqrt(
      Math.pow(rgbA[0] - rgbB[0], 2) +
      Math.pow(rgbA[1] - rgbB[1], 2) +
      Math.pow(rgbA[2] - rgbB[2], 2)
    );
    const eucPercent = Math.min(100, Math.round((eucDist / 441.67) * 100));

    // Delta E (CIELAB Delta E76)
    const labA = rgbToLab(rgbA[0], rgbA[1], rgbA[2]);
    const labB = rgbToLab(rgbB[0], rgbB[1], rgbB[2]);
    const deltaE = Math.sqrt(
      Math.pow(labA[0] - labB[0], 2) +
      Math.pow(labA[1] - labB[1], 2) +
      Math.pow(labA[2] - labB[2], 2)
    );

    let perception = 'Imperceptible to the human eye';
    if (deltaE > 50) perception = 'Completely different colors (opposite hues)';
    else if (deltaE > 10) perception = 'Substantial difference perceptible at a glance';
    else if (deltaE > 2) perception = 'Perceptible through close observation';
    else if (deltaE > 1) perception = 'Barely perceptible difference';

    // WCAG Contrast Ratio
    const lumA = getRelativeLuminance(rgbA[0], rgbA[1], rgbA[2]);
    const lumB = getRelativeLuminance(rgbB[0], rgbB[1], rgbB[2]);
    const maxLum = Math.max(lumA, lumB);
    const minLum = Math.min(lumA, lumB);
    const ratio = (maxLum + 0.05) / (minLum + 0.05);

    return {
      eucDist: eucDist.toFixed(1),
      eucPercent,
      deltaE: deltaE.toFixed(2),
      perception,
      contrastRatio: ratio.toFixed(2),
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3.0,
      aaaNormal: ratio >= 7.0,
    };
  }, [diffColorA, diffColorB]);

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

  // 10. RANDOM TEST DATA GENERATOR
  const generateRandomData = () => {
    setError(null);
    const firstNames = ['James', 'Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Ethan', 'Sophia', 'Lucas', 'Mia', 'Alex', 'Elena', 'Benjamin', 'Chloe', 'Daniel'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Wilson', 'Anderson', 'Taylor'];
    const domains = ['example.com', 'testmail.org', 'clouddev.io', 'samplecorp.net', 'databari.co'];
    const cities = ['New York', 'London', 'Tokyo', 'Berlin', 'Paris', 'Sydney', 'Toronto', 'Singapore', 'San Francisco', 'Amsterdam'];
    const streets = ['Main St', 'Oak Ave', 'Broadway', 'Maple Lane', 'Sunset Blvd', 'Cedar Rd', 'Pine St'];

    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

    const list: any[] = [];
    for (let i = 0; i < randomCount; i++) {
      const fn = pick(firstNames);
      const ln = pick(lastNames);
      const email = `${fn.toLowerCase()}.${ln.toLowerCase()}${randInt(10, 99)}@${pick(domains)}`;
      const phone = `+1 (${randInt(200, 999)}) ${randInt(100, 999)}-${randInt(1000, 9999)}`;
      const address = `${randInt(100, 9999)} ${pick(streets)}, ${pick(cities)}`;
      const date = new Date(Date.now() - randInt(0, 365 * 4) * 86400000).toISOString().split('T')[0];
      const uuid = crypto.randomUUID();
      const password = Math.random().toString(36).slice(2, 10) + '!A' + randInt(10, 99);

      if (randomSchema === 'users') {
        list.push({ id: i + 1, name: `${fn} ${ln}`, email, phone, address, joined: date });
      } else if (randomSchema === 'names') {
        list.push(`${fn} ${ln}`);
      } else if (randomSchema === 'emails') {
        list.push(email);
      } else if (randomSchema === 'phones') {
        list.push(phone);
      } else if (randomSchema === 'addresses') {
        list.push(address);
      } else if (randomSchema === 'uuids') {
        list.push(uuid);
      } else if (randomSchema === 'passwords') {
        list.push(password);
      } else if (randomSchema === 'dates') {
        list.push(date);
      }
    }

    if (randomFormat === 'json') {
      setOutput(JSON.stringify(list, null, 2));
    } else if (randomFormat === 'csv') {
      if (randomSchema === 'users') {
        const headers = ['id', 'name', 'email', 'phone', 'address', 'joined'];
        const rows = list.map((u) => `${u.id},"${u.name}","${u.email}","${u.phone}","${u.address}","${u.joined}"`);
        setOutput([headers.join(','), ...rows].join('\n'));
      } else {
        setOutput(list.join('\n'));
      }
    } else {
      setOutput(list.map((item) => (typeof item === 'object' ? JSON.stringify(item) : String(item))).join('\n'));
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
    } else if (tool.slug === 'random-data-generator') {
      generateRandomData();
    } else if (tool.slug === 'color-converter') {
      updateFromHex('#FF5B1F');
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
      {/* ─── COLOR CONVERTER VIEW ────────────────────────── */}
      {tool.slug === 'color-converter' ? (
        <div className="card" style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                width: 90,
                height: 90,
                borderRadius: 'var(--radius-md)',
                backgroundColor: colorHex,
                border: '2px solid var(--color-border)',
                boxShadow: 'var(--shadow-sm)',
                flexShrink: 0,
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                Pick Visual Color:
              </label>
              <input
                type="color"
                value={colorHex}
                onChange={(e) => updateFromHex(e.target.value)}
                style={{ width: 140, height: 42, borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', cursor: 'pointer' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            {/* HEX Input */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, backgroundColor: 'var(--color-bg-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>HEX</span>
                <button onClick={() => handleCopy(colorHex)} className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: 11 }}>
                  Copy
                </button>
              </div>
              <input
                type="text"
                value={colorHex}
                onChange={(e) => updateFromHex(e.target.value)}
                className="input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
              />
            </div>

            {/* RGB Input */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, backgroundColor: 'var(--color-bg-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>RGB</span>
                <button onClick={() => handleCopy(colorRgb)} className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: 11 }}>
                  Copy
                </button>
              </div>
              <input
                type="text"
                value={colorRgb}
                onChange={(e) => updateFromRgb(e.target.value)}
                className="input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
              />
            </div>

            {/* HSL Input */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, backgroundColor: 'var(--color-bg-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>HSL</span>
                <button onClick={() => handleCopy(colorHsl)} className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: 11 }}>
                  Copy
                </button>
              </div>
              <input
                type="text"
                value={colorHsl}
                onChange={(e) => updateFromHsl(e.target.value)}
                className="input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
              />
            </div>

            {/* HSV Input */}
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, backgroundColor: 'var(--color-bg-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>HSV / HSB</span>
                <button onClick={() => handleCopy(colorHsv)} className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: 11 }}>
                  Copy
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={colorHsv}
                className="input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
              />
            </div>
          </div>
        </div>
      ) : tool.slug === 'color-diff' ? (
        /* ─── COLOR DIFF CHECKER VIEW ────────────────────── */
        <div className="card" style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Dual Color Selectors */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 20 }}>
            {/* Color A */}
            <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, backgroundColor: 'var(--color-bg-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Color A</span>
                <div style={{ width: 28, height: 28, borderRadius: 'var(--radius-sm)', backgroundColor: diffColorA, border: '1px solid var(--color-border)' }} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  type="text"
                  value={diffColorA}
                  onChange={(e) => setDiffColorA(e.target.value)}
                  className="input"
                  style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
                />
                <input
                  type="color"
                  value={parseHex(diffColorA) ? diffColorA : '#000000'}
                  onChange={(e) => setDiffColorA(e.target.value)}
                  style={{ width: 44, height: 38, border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
                />
              </div>
            </div>

            {/* Color B */}
            <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, backgroundColor: 'var(--color-bg-alt)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>Color B</span>
                <div style={{ width: 28, height: 28, borderRadius: 'var(--radius-sm)', backgroundColor: diffColorB, border: '1px solid var(--color-border)' }} />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  type="text"
                  value={diffColorB}
                  onChange={(e) => setDiffColorB(e.target.value)}
                  className="input"
                  style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
                />
                <input
                  type="color"
                  value={parseHex(diffColorB) ? diffColorB : '#000000'}
                  onChange={(e) => setDiffColorB(e.target.value)}
                  style={{ width: 44, height: 38, border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
                />
              </div>
            </div>
          </div>

          {/* Color Comparison Visual Strip */}
          <div style={{ display: 'flex', height: 80, borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--color-border)' }}>
            <div style={{ flex: 1, backgroundColor: diffColorA, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: diffColorB, fontWeight: 700, fontSize: 13, padding: '4px 8px', borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.1)' }}>
                Text A on B
              </span>
            </div>
            <div style={{ flex: 1, backgroundColor: diffColorB, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: diffColorA, fontWeight: 700, fontSize: 13, padding: '4px 8px', borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)' }}>
                Text B on A
              </span>
            </div>
          </div>

          {/* Diff Metrics Results */}
          {colorDiffData ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
              <div className="card" style={{ padding: 16, textAlign: 'center', backgroundColor: 'var(--color-bg-alt)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                  Perceptual Distance (ΔE)
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-accent)', marginTop: 4 }}>
                  {colorDiffData.deltaE}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
                  {colorDiffData.perception}
                </div>
              </div>

              <div className="card" style={{ padding: 16, textAlign: 'center', backgroundColor: 'var(--color-bg-alt)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                  RGB Euclidean Distance
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text)', marginTop: 4 }}>
                  {colorDiffData.eucDist}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
                  {colorDiffData.eucPercent}% difference
                </div>
              </div>

              <div className="card" style={{ padding: 16, textAlign: 'center', backgroundColor: 'var(--color-bg-alt)' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                  WCAG Contrast Ratio
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, color: colorDiffData.aaNormal ? 'var(--color-success)' : 'var(--color-error)', marginTop: 4 }}>
                  {colorDiffData.contrastRatio}:1
                </div>
                <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 8 }}>
                  <span className="badge" style={{ backgroundColor: colorDiffData.aaNormal ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)', color: colorDiffData.aaNormal ? 'var(--color-success)' : 'var(--color-error)', fontSize: 11 }}>
                    AA {colorDiffData.aaNormal ? 'PASS' : 'FAIL'}
                  </span>
                  <span className="badge" style={{ backgroundColor: colorDiffData.aaaNormal ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)', color: colorDiffData.aaaNormal ? 'var(--color-success)' : 'var(--color-error)', fontSize: 11 }}>
                    AAA {colorDiffData.aaaNormal ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--color-error)', fontSize: 13 }}>
              Please enter valid HEX colors (e.g. #FF5B1F) to compare.
            </div>
          )}
        </div>
      ) : tool.slug === 'random-data-generator' ? (
        /* ─── RANDOM TEST DATA GENERATOR VIEW ─────────────── */
        <div className="card" style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Controls Toolbar */}
          <div
            style={{
              display: 'flex',
              gap: 16,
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
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Type:</label>
              <select
                value={randomSchema}
                onChange={(e) => setRandomSchema(e.target.value)}
                className="input"
                style={{ height: 38, fontSize: 13 }}
              >
                <option value="users">User Profiles (Full Data)</option>
                <option value="names">Full Names</option>
                <option value="emails">Email Addresses</option>
                <option value="phones">Phone Numbers</option>
                <option value="addresses">Street Addresses</option>
                <option value="dates">Dates</option>
                <option value="uuids">UUIDs</option>
                <option value="passwords">Mock Passwords</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Count:</label>
              <input
                type="number"
                min="1"
                max="50"
                value={randomCount}
                onChange={(e) => setRandomCount(Math.min(50, Math.max(1, Number(e.target.value))))}
                className="input"
                style={{ width: 70, textAlign: 'center', height: 38 }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Format:</label>
              <select
                value={randomFormat}
                onChange={(e) => setRandomFormat(e.target.value as any)}
                className="input"
                style={{ height: 38, fontSize: 13 }}
              >
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
                <option value="text">Plain Text</option>
              </select>
            </div>

            <button
              onClick={generateRandomData}
              className="btn btn-primary"
              style={{ padding: '9px 20px', fontSize: 13 }}
            >
              Generate Test Data
            </button>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                Generated Output ({output.trim() ? output.trim().split('\n').length : 0} lines)
              </span>
              <button
                onClick={() => handleCopy(output)}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                {copied ? (
                  <span style={{ color: 'var(--color-success)' }}>Copied!</span>
                ) : (
                  'Copy All'
                )}
              </button>
            </div>
            <textarea
              readOnly
              value={output}
              className="input"
              style={{
                height: 280,
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 13,
                lineHeight: 1.6,
                backgroundColor: 'var(--color-bg-alt)',
              }}
            />
          </div>
        </div>
      ) : tool.slug === 'uuid-generator' ? (
        /* ─── UUID GENERATOR VIEW ────────────────────────── */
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
                  <span style={{ color: 'var(--color-success)' }}>Copied!</span>
                ) : (
                  'Copy All'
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
