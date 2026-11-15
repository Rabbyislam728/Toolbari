'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import QRCode from 'qrcode';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import {
  QrCode,
  Link,
  Wifi,
  Mail,
  Phone,
  FileText,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';

interface QrCodeGeneratorProps {
  tool: ToolDefinition;
}

type InputType = 'url' | 'wifi' | 'email' | 'phone' | 'text';
type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

// Relative luminance for WCAG contrast ratio calculation
function getLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrastRatio(hex1: string, hex2: string): number {
  const parse = (hex: string) => {
    const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
  };
  const [r1, g1, b1] = parse(hex1);
  const [r2, g2, b2] = parse(hex2);
  const l1 = getLuminance(r1, g1, b1);
  const l2 = getLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function escapeWifiString(str: string): string {
  return str.replace(/([\\;,:"])/g, '\\$1');
}

export function QrCodeGenerator({ tool }: QrCodeGeneratorProps) {
  const [inputType, setInputType] = useState<InputType>('url');

  // Input states
  const [urlInput, setUrlInput] = useState<string>('https://toolbari.bond');
  const [wifiSsid, setWifiSsid] = useState<string>('');
  const [wifiPassword, setWifiPassword] = useState<string>('');
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState<boolean>(false);

  const [emailTo, setEmailTo] = useState<string>('');
  const [emailSubject, setEmailSubject] = useState<string>('');
  const [emailBody, setEmailBody] = useState<string>('');

  const [phoneInput, setPhoneInput] = useState<string>('');
  const [plainTextInput, setPlainTextInput] = useState<string>('');

  // Options
  const [size, setSize] = useState<number>(384);
  const [errorLevel, setErrorLevel] = useState<ErrorCorrectionLevel>('M');
  const [fgColor, setFgColor] = useState<string>('#000000');
  const [bgColor, setBgColor] = useState<string>('#FFFFFF');
  const [hasMargin, setHasMargin] = useState<boolean>(true);
  const [exportFormat, setExportFormat] = useState<'png' | 'svg'>('png');

  // Generation result states
  const [previewPngUrl, setPreviewPngUrl] = useState<string | null>(null);
  const [svgString, setSvgString] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadFileName, setDownloadFileName] = useState<string>('qrcode.png');
  const [capacityError, setCapacityError] = useState<string | null>(null);
  const [copiedSvg, setCopiedSvg] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Calculate payload based on active input type
  const payload = useMemo(() => {
    switch (inputType) {
      case 'url':
        return urlInput.trim();
      case 'wifi':
        if (!wifiSsid.trim()) return '';
        const enc = wifiEncryption === 'nopass' ? 'nopass' : wifiEncryption;
        const pass = wifiEncryption === 'nopass' ? '' : escapeWifiString(wifiPassword);
        return `WIFI:T:${enc};S:${escapeWifiString(wifiSsid)};P:${pass};H:${wifiHidden ? 'true' : 'false'};;`;
      case 'email':
        if (!emailTo.trim()) return '';
        const params = new URLSearchParams();
        if (emailSubject) params.set('subject', emailSubject);
        if (emailBody) params.set('body', emailBody);
        const qs = params.toString();
        return `mailto:${emailTo.trim()}${qs ? '?' + qs : ''}`;
      case 'phone':
        if (!phoneInput.trim()) return '';
        return `tel:${phoneInput.trim()}`;
      case 'text':
      default:
        return plainTextInput.trim();
    }
  }, [
    inputType,
    urlInput,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    emailTo,
    emailSubject,
    emailBody,
    phoneInput,
    plainTextInput,
  ]);

  // Contrast check
  const contrastRatio = useMemo(() => {
    return getContrastRatio(fgColor, bgColor);
  }, [fgColor, bgColor]);

  // Debounced QR code generation
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!payload) {
      setPreviewPngUrl(null);
      setSvgString(null);
      setDownloadUrl(null);
      setCapacityError(null);
      return;
    }

    setIsGenerating(true);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        setCapacityError(null);

        const qrOptions = {
          errorCorrectionLevel: errorLevel,
          margin: hasMargin ? 4 : 0,
          color: {
            dark: fgColor,
            light: bgColor,
          },
        };

        // 1. Generate PNG
        const pngUrl = await QRCode.toDataURL(payload, {
          ...qrOptions,
          width: size,
        });

        // 2. Generate SVG
        const svg = await QRCode.toString(payload, {
          ...qrOptions,
          type: 'svg',
          width: size,
        });

        setPreviewPngUrl(pngUrl);
        setSvgString(svg);

        // Prepare downloadable file based on selected exportFormat
        if (exportFormat === 'png') {
          // Convert dataURL to Blob for reliable object URL download
          const res = await fetch(pngUrl);
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          setDownloadUrl(objUrl);
          setDownloadFileName('toolbari-qrcode.png');
        } else {
          const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
          const objUrl = URL.createObjectURL(blob);
          setDownloadUrl(objUrl);
          setDownloadFileName('toolbari-qrcode.svg');
        }
      } catch (err: any) {
        const msg = err?.message || '';
        if (msg.toLowerCase().includes('too big') || msg.toLowerCase().includes('overflow') || msg.toLowerCase().includes('data amount')) {
          setCapacityError(
            `The entered content (${payload.length} chars) exceeds the maximum capacity of QR code error correction level '${errorLevel}'. Switch to level 'M' or 'L', or shorten your text.`
          );
        } else {
          setCapacityError('Failed to generate QR code: ' + msg);
        }
        setPreviewPngUrl(null);
        setDownloadUrl(null);
      } finally {
        setIsGenerating(false);
      }
    }, 150);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [payload, size, errorLevel, fgColor, bgColor, hasMargin, exportFormat]);

  const handleCopySvg = () => {
    if (!svgString) return;
    navigator.clipboard.writeText(svgString);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      {/* Type Selector Tabs */}
      <div
        className="card"
        style={{
          padding: '8px',
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          backgroundColor: 'var(--color-bg-alt)',
        }}
      >
        {[
          { id: 'url', label: 'URL / Website', icon: Link },
          { id: 'wifi', label: 'Wi-Fi Network', icon: Wifi },
          { id: 'email', label: 'Email Message', icon: Mail },
          { id: 'phone', label: 'Phone Call', icon: Phone },
          { id: 'text', label: 'Plain Text', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = inputType === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setInputType(tab.id as InputType)}
              className={`btn ${isActive ? 'btn-primary' : 'btn-ghost'}`}
              style={{
                fontSize: 13,
                padding: '8px 14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Workspace: Left Controls / Right Live Preview */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: 24,
        }}
      >
        {/* Left: Input Fields & Options */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Input Data Card */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
              1. Enter Content
            </div>

            {/* URL Input */}
            {inputType === 'url' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Website URL:
                </label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com"
                  className="input"
                  style={{ width: '100%', fontFamily: 'var(--font-mono)' }}
                />
              </div>
            )}

            {/* Wi-Fi Input */}
            {inputType === 'wifi' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Network SSID:
                  </label>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="e.g. Home_WiFi_5G"
                    className="input"
                    style={{ width: '100%' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                      Password:
                    </label>
                    <input
                      type="text"
                      value={wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      placeholder="Password"
                      disabled={wifiEncryption === 'nopass'}
                      className="input"
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                      Encryption:
                    </label>
                    <select
                      value={wifiEncryption}
                      onChange={(e) => setWifiEncryption(e.target.value as any)}
                      className="input"
                      style={{ width: '100%' }}
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">None (Open)</option>
                    </select>
                  </div>
                </div>

                <label className="checkbox-wrapper" style={{ fontSize: 13, cursor: 'pointer', marginTop: 4 }}>
                  <input
                    type="checkbox"
                    checked={wifiHidden}
                    onChange={(e) => setWifiHidden(e.target.checked)}
                  />
                  <span>Hidden network</span>
                </label>
              </div>
            )}

            {/* Email Input */}
            {inputType === 'email' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Recipient Email:
                  </label>
                  <input
                    type="email"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    placeholder="recipient@example.com"
                    className="input"
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Subject:
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Hello from ToolBari"
                    className="input"
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Message Body:
                  </label>
                  <textarea
                    rows={3}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder="Type email body here..."
                    className="input"
                    style={{ width: '100%', resize: 'vertical' }}
                  />
                </div>
              </div>
            )}

            {/* Phone Input */}
            {inputType === 'phone' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Phone Number:
                </label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="input"
                  style={{ width: '100%', fontFamily: 'var(--font-mono)' }}
                />
              </div>
            )}

            {/* Text Input */}
            {inputType === 'text' && (
              <div>
                <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                  Text Content:
                </label>
                <textarea
                  rows={4}
                  value={plainTextInput}
                  onChange={(e) => setPlainTextInput(e.target.value)}
                  placeholder="Enter any text, code, or data..."
                  className="input"
                  style={{ width: '100%', resize: 'vertical' }}
                />
              </div>
            )}
          </div>

          {/* Configuration Options Card */}
          <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text)' }}>
              2. Customization & Styling
            </div>

            {/* Size Slider */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Size in Pixels:</label>
                <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--color-text-secondary)' }}>
                  {size} × {size} px
                </span>
              </div>
              <input
                type="range"
                min="128"
                max="1024"
                step="32"
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--color-accent)' }}
              />
            </div>

            {/* Error Correction Level */}
            <div>
              <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Error Correction Level:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {[
                  { level: 'L', name: 'Low (7%)', desc: 'Highest capacity, simplest pattern' },
                  { level: 'M', name: 'Med (15%)', desc: 'Standard default balance' },
                  { level: 'Q', name: 'Quart (25%)', desc: 'High redundancy for outdoors' },
                  { level: 'H', name: 'High (30%)', desc: 'Max redundancy, best with logos' },
                ].map((item) => (
                  <button
                    key={item.level}
                    type="button"
                    onClick={() => setErrorLevel(item.level as ErrorCorrectionLevel)}
                    className={`btn ${errorLevel === item.level ? 'btn-primary' : 'btn-secondary'}`}
                    style={{
                      fontSize: 12,
                      padding: '8px 4px',
                      flexDirection: 'column',
                      gap: 2,
                      height: 'auto',
                    }}
                    title={item.desc}
                  >
                    <span style={{ fontWeight: 700 }}>{item.level}</span>
                    <span style={{ fontSize: 10, opacity: 0.85 }}>{item.name}</span>
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 6 }}>
                {errorLevel === 'L' && 'Level L: Recovers up to ~7% damage. Produces the smallest, lowest-density QR code.'}
                {errorLevel === 'M' && 'Level M: Recovers up to ~15% damage. Recommended for most screen and print uses.'}
                {errorLevel === 'Q' && 'Level Q: Recovers up to ~25% damage. Ideal for industrial tags or uneven surfaces.'}
                {errorLevel === 'H' && 'Level H: Recovers up to ~30% damage. Maximum resilience against scratches or center overlays.'}
              </div>
            </div>

            {/* Colors */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  Foreground (QR Color):
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    style={{ width: 34, height: 34, border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
                  />
                  <input
                    type="text"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: 12, width: '100%' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  Background Color:
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    style={{ width: 34, height: 34, border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer' }}
                  />
                  <input
                    type="text"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: 12, width: '100%' }}
                  />
                </div>
              </div>
            </div>

            {/* Contrast Warning */}
            {contrastRatio < 3.0 && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'rgba(234, 88, 12, 0.1)',
                  border: '1px solid rgba(234, 88, 12, 0.3)',
                  color: 'var(--color-accent-text, #C2410C)',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>
                  <strong>Low Contrast ({contrastRatio.toFixed(1)}:1):</strong> Camera scanners require at least 3.0:1 contrast to detect QR patterns reliably. Increase foreground darkness or background lightness.
                </span>
              </div>
            )}

            {/* Quiet zone margin toggle & format selector */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
              <label className="checkbox-wrapper" style={{ fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hasMargin}
                  onChange={(e) => setHasMargin(e.target.checked)}
                />
                <span>Include quiet zone (outer margin)</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Format:</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['png', 'svg'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setExportFormat(fmt)}
                      className={`btn ${exportFormat === fmt ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '4px 10px', fontSize: 12, textTransform: 'uppercase' }}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Preview & Result Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            className="card"
            style={{
              padding: 24,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 380,
              backgroundColor: 'var(--color-bg-card)',
              position: 'relative',
            }}
          >
            <div style={{ alignSelf: 'flex-start', fontSize: 14, fontWeight: 700, marginBottom: 16 }}>
              Live Code Preview
            </div>

            {/* Capacity Error */}
            {capacityError && (
              <div
                style={{
                  padding: '16px 20px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'rgba(220, 38, 38, 0.1)',
                  border: '1px solid rgba(220, 38, 38, 0.3)',
                  color: 'var(--color-error)',
                  fontSize: 13,
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                <div>{capacityError}</div>
              </div>
            )}

            {/* Empty State */}
            {!payload && !capacityError && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 14,
                  padding: '40px 20px',
                  color: 'var(--color-text-secondary)',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: 'var(--radius-md)',
                    border: '2px dashed var(--color-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: 0.5,
                  }}
                >
                  <QrCode size={48} strokeWidth={1.5} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>Type something to generate a code</div>
                <div style={{ fontSize: 12, maxWidth: 280, color: 'var(--color-text-muted)' }}>
                  Enter a URL, Wi-Fi configuration, email, or text to preview your QR code in real time.
                </div>
              </div>
            )}

            {/* Active Live Preview */}
            {payload && !capacityError && previewPngUrl && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 16,
                  width: '100%',
                }}
              >
                <div
                  style={{
                    padding: 16,
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: bgColor,
                    boxShadow: 'var(--shadow-sm)',
                    border: '1px solid var(--color-border)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    maxWidth: '100%',
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={previewPngUrl}
                    alt="Generated QR Code"
                    style={{
                      width: Math.min(size, 320),
                      height: 'auto',
                      maxWidth: '100%',
                      maxHeight: 320,
                      objectFit: 'contain',
                    }}
                  />
                </div>

                <div
                  style={{
                    fontSize: 12,
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--color-text-secondary)',
                    textAlign: 'center',
                  }}
                >
                  Resolution: {size} × {size} px • Level {errorLevel} ({contrastRatio.toFixed(1)}:1 contrast)
                </div>
              </div>
            )}
          </div>

          {/* Result Panel with Download + Support Button */}
          {downloadUrl && !capacityError && (
            <ResultPanel
              downloadUrl={downloadUrl}
              filename={downloadFileName}
              downloadLabel={`Download ${exportFormat.toUpperCase()} QR Code`}
              stats={
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                  QR Code Ready ({exportFormat.toUpperCase()})
                </div>
              }
              extraActions={
                exportFormat === 'svg' ? (
                  <button
                    type="button"
                    onClick={handleCopySvg}
                    className="btn btn-secondary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 14,
                      padding: '11px 18px',
                    }}
                  >
                    {copiedSvg ? <Check size={16} color="var(--color-success)" /> : <Copy size={16} />}
                    <span>{copiedSvg ? 'SVG Copied!' : 'Copy SVG'}</span>
                  </button>
                ) : null
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
