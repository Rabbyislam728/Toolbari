'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import JSZip from 'jszip';

interface ZipToolsProps {
  tool: ToolDefinition;
}

interface ZipEntryItem {
  name: string;
  size: number;
  date: Date;
  isDir: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function ZipTools({ tool }: ZipToolsProps) {
  // Tab state: default to 'edit' if the user opened zip-editor, else 'compress'
  const [activeTab, setActiveTab] = useState<'compress' | 'edit'>(
    tool.slug === 'zip-editor' ? 'edit' : 'compress'
  );

  // ─── COMPRESS / MAKE STATE ───
  const [filesToCompress, setFilesToCompress] = useState<File[]>([]);
  const [archiveName, setArchiveName] = useState<string>('archive.zip');
  const [compressionLevel, setCompressionLevel] = useState<number>(6); // 0, 6, 9
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [compressProgress, setCompressProgress] = useState<number>(0);
  const [compressedZipUrl, setCompressedZipUrl] = useState<string | null>(null);
  const [compressedSize, setCompressedSize] = useState<number | null>(null);
  const [compressError, setCompressError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── OPEN / EDIT / EXTRACT STATE ───
  const [loadedZip, setLoadedZip] = useState<JSZip | null>(null);
  const [loadedZipName, setLoadedZipName] = useState<string | null>(null);
  const [zipEntries, setZipEntries] = useState<ZipEntryItem[]>([]);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [isProcessingEdit, setIsProcessingEdit] = useState<boolean>(false);
  const [editProgress, setEditProgress] = useState<number>(0);
  const [editedZipUrl, setEditedZipUrl] = useState<string | null>(null);
  const [editStatusMessage, setEditStatusMessage] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const zipFileInputRef = useRef<HTMLInputElement>(null);
  const addFilesToZipInputRef = useRef<HTMLInputElement>(null);

  // ─── COMPRESS FUNCTIONS ───
  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selected = Array.from(e.target.files);
      setFilesToCompress((prev) => [...prev, ...selected]);
      setCompressedZipUrl(null);
      setCompressedSize(null);
      setCompressError(null);
    }
    e.target.value = '';
  };

  const removeFileToCompress = (index: number) => {
    setFilesToCompress((prev) => prev.filter((_, i) => i !== index));
    setCompressedZipUrl(null);
  };

  const clearAllFilesToCompress = () => {
    setFilesToCompress([]);
    setCompressedZipUrl(null);
    setCompressedSize(null);
    setCompressProgress(0);
  };

  const totalUncompressedSize = filesToCompress.reduce((acc, f) => acc + f.size, 0);

  const handleGenerateZip = async () => {
    if (filesToCompress.length === 0) return;
    setIsCompressing(true);
    setCompressProgress(0);
    setCompressError(null);
    setCompressedZipUrl(null);

    try {
      const zip = new JSZip();

      // Add each file to archive
      filesToCompress.forEach((file) => {
        zip.file(file.name, file);
      });

      const compressionType = compressionLevel === 0 ? 'STORE' : 'DEFLATE';

      const blob = await zip.generateAsync(
        {
          type: 'blob',
          compression: compressionType,
          compressionOptions: {
            level: compressionLevel,
          },
        },
        (metadata) => {
          setCompressProgress(Math.round(metadata.percent));
        }
      );

      const url = URL.createObjectURL(blob);
      setCompressedZipUrl(url);
      setCompressedSize(blob.size);
    } catch (err: any) {
      setCompressError('Failed to create ZIP: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsCompressing(false);
    }
  };

  // ─── EDIT & EXTRACT FUNCTIONS ───
  const handleOpenExistingZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setEditError(null);
    setEditStatusMessage(null);
    setEditedZipUrl(null);
    setIsProcessingEdit(true);

    try {
      const zip = new JSZip();
      const loaded = await zip.loadAsync(file);
      setLoadedZip(loaded);
      setLoadedZipName(file.name);

      const entries: ZipEntryItem[] = [];
      loaded.forEach((relativePath, zipEntry) => {
        entries.push({
          name: relativePath,
          size: (zipEntry as any)._data?.uncompressedSize || 0,
          date: zipEntry.date,
          isDir: zipEntry.dir,
        });
      });

      setZipEntries(entries);
      setEditStatusMessage(`Loaded ${entries.length} items from ${file.name}`);
    } catch (err: any) {
      setEditError('Failed to read ZIP archive: ' + (err?.message || 'Invalid ZIP format'));
    } finally {
      setIsProcessingEdit(false);
      e.target.value = '';
    }
  };

  const handleExtractSingle = async (entryName: string) => {
    if (!loadedZip) return;
    try {
      const file = loadedZip.file(entryName);
      if (!file) return;

      const blob = await file.async('blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      // Extract basename
      const parts = entryName.split('/');
      a.download = parts[parts.length - 1] || entryName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setEditError('Extraction failed: ' + (err?.message || 'Unknown error'));
    }
  };

  const handleDeleteFromZip = (entryName: string) => {
    if (!loadedZip) return;
    loadedZip.remove(entryName);
    setZipEntries((prev) => prev.filter((e) => e.name !== entryName));
    setEditedZipUrl(null);
    setEditStatusMessage(`Removed "${entryName}". Click "Save & Export Updated ZIP" to download.`);
  };

  const handleAddFilesToExistingZip = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!loadedZip || !e.target.files) return;
    const newFiles = Array.from(e.target.files);

    newFiles.forEach((file) => {
      loadedZip.file(file.name, file);
    });

    // Refresh entries
    const updatedEntries: ZipEntryItem[] = [];
    loadedZip.forEach((relativePath, zipEntry) => {
      updatedEntries.push({
        name: relativePath,
        size: (zipEntry as any)._data?.uncompressedSize || 0,
        date: zipEntry.date,
        isDir: zipEntry.dir,
      });
    });

    setZipEntries(updatedEntries);
    setEditedZipUrl(null);
    setEditStatusMessage(`Added ${newFiles.length} new file(s) into the archive.`);
    e.target.value = '';
  };

  const handleSaveUpdatedZip = async () => {
    if (!loadedZip) return;
    setIsProcessingEdit(true);
    setEditProgress(0);
    setEditError(null);
    setEditedZipUrl(null);

    try {
      const blob = await loadedZip.generateAsync(
        {
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 },
        },
        (metadata) => {
          setEditProgress(Math.round(metadata.percent));
        }
      );

      const url = URL.createObjectURL(blob);
      setEditedZipUrl(url);
      setEditStatusMessage('Updated ZIP packaged successfully!');
    } catch (err: any) {
      setEditError('Failed to save updated ZIP: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsProcessingEdit(false);
    }
  };

  const filteredZipEntries = zipEntries.filter((e) =>
    e.name.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      {/* ─── TABS HEADER ───────────────────────────────────── */}
      <div
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'center',
          padding: '6px',
          gap: 6,
          backgroundColor: 'var(--color-bg-alt)',
          border: '1px solid var(--color-border)',
        }}
      >
        <button
          onClick={() => setActiveTab('compress')}
          className={`btn btn-sm ${activeTab === 'compress' ? 'btn-primary' : 'btn-ghost'}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 20px' }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="21 8 21 21 3 21 3 8" />
            <rect x="1" y="3" width="22" height="5" />
            <line x1="10" y1="12" x2="14" y2="12" />
          </svg>
          Compress & Make ZIP
        </button>

        <button
          onClick={() => setActiveTab('edit')}
          className={`btn btn-sm ${activeTab === 'edit' ? 'btn-primary' : 'btn-ghost'}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 20px' }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
            <line x1="12" y1="10" x2="12" y2="16" />
            <line x1="9" y1="13" x2="15" y2="13" />
          </svg>
          Open, Edit & Extract ZIP
        </button>
      </div>

      {/* ─── TAB 1: COMPRESS & MAKE ZIP ────────────────────── */}
      {activeTab === 'compress' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* File Picker & Drop Zone */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleAddFiles}
            style={{ display: 'none' }}
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="card"
            style={{
              border: '2px dashed var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              padding: '48px 20px',
              textAlign: 'center',
              cursor: 'pointer',
              backgroundColor: 'var(--color-bg-card)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--color-bg-alt)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="21 8 21 21 3 21 3 8" />
                <rect x="1" y="3" width="22" height="5" />
                <line x1="10" y1="12" x2="14" y2="12" />
              </svg>
            </div>

            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)' }}>
                Choose or Drop Files to Compress into ZIP
              </div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                Supports documents, images, code, audio, and any file format. 100% processed on your device.
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ pointerEvents: 'none' }}
            >
              Select Files
            </button>
          </div>

          {/* Staged Files List & Options */}
          {filesToCompress.length > 0 && (
            <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Controls bar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                    Files to Package ({filesToCompress.length})
                  </span>
                  <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)', border: '1px solid var(--color-border)' }}>
                    {formatBytes(totalUncompressedSize)}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-secondary btn-sm"
                  >
                    + Add More Files
                  </button>
                  <button
                    onClick={clearAllFilesToCompress}
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Files Table */}
              <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--color-bg-alt)', borderBottom: '1px solid var(--color-border)', textAlign: 'left' }}>
                      <th style={{ padding: '8px 12px', fontWeight: 600 }}>File Name</th>
                      <th style={{ padding: '8px 12px', fontWeight: 600, width: 120 }}>Size</th>
                      <th style={{ padding: '8px 12px', fontWeight: 600, width: 80, textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filesToCompress.map((f, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--color-border)' }}>
                        <td style={{ padding: '8px 12px', color: 'var(--color-text)', wordBreak: 'break-all' }}>
                          {f.name}
                        </td>
                        <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)' }}>
                          {formatBytes(f.size)}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                          <button
                            onClick={() => removeFileToCompress(i)}
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '2px 6px', color: 'var(--color-error)' }}
                            title="Remove file"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Compression Settings */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, paddingTop: 10, borderTop: '1px solid var(--color-border)' }}>
                <div>
                  <label className="label" style={{ fontSize: 13, marginBottom: 4 }}>Archive Name</label>
                  <input
                    type="text"
                    value={archiveName}
                    onChange={(e) => setArchiveName(e.target.value)}
                    className="input"
                    placeholder="archive.zip"
                    style={{ height: 36, fontSize: 13 }}
                  />
                </div>

                <div>
                  <label className="label" style={{ fontSize: 13, marginBottom: 4 }}>Compression Level</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {[
                      { level: 0, label: 'Store (Fast)' },
                      { level: 6, label: 'Balanced (Level 6)' },
                      { level: 9, label: 'Maximum (Level 9)' },
                    ].map((opt) => (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setCompressionLevel(opt.level)}
                        className={`btn btn-sm ${compressionLevel === opt.level ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ flex: 1, fontSize: 12, padding: '6px 4px' }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Compress Action */}
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
                <button
                  onClick={handleGenerateZip}
                  disabled={isCompressing || filesToCompress.length === 0}
                  className="btn btn-primary"
                  style={{ padding: '10px 32px', fontSize: 15 }}
                >
                  {isCompressing ? `Compressing (${compressProgress}%)...` : 'Create & Compress ZIP'}
                </button>
              </div>

              {/* Success / Result View */}
              {compressedZipUrl && compressedSize !== null && (
                <div
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    borderRadius: 'var(--radius-md)',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 12,
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-success)' }}>
                    ZIP Archive Created Successfully!
                  </div>

                  <div style={{ display: 'flex', gap: 20, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    <span>Original: <strong>{formatBytes(totalUncompressedSize)}</strong></span>
                    <span>Compressed: <strong>{formatBytes(compressedSize)}</strong></span>
                    {totalUncompressedSize > 0 && (
                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>
                        Saved {Math.max(0, Math.round(((totalUncompressedSize - compressedSize) / totalUncompressedSize) * 100))}%
                      </span>
                    )}
                  </div>

                  <a
                    href={compressedZipUrl}
                    download={archiveName.endsWith('.zip') ? archiveName : `${archiveName}.zip`}
                    className="btn btn-primary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 28px',
                      textDecoration: 'none',
                      fontSize: 14,
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Download {archiveName}
                  </a>
                </div>
              )}

              {compressError && (
                <div style={{ color: 'var(--color-error)', fontSize: 13, textAlign: 'center' }}>
                  {compressError}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 2: OPEN, EDIT & EXTRACT ZIP ────────────────── */}
      {activeTab === 'edit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* File Picker for existing ZIP */}
          <input
            ref={zipFileInputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            onChange={handleOpenExistingZip}
            style={{ display: 'none' }}
          />

          <input
            ref={addFilesToZipInputRef}
            type="file"
            multiple
            onChange={handleAddFilesToExistingZip}
            style={{ display: 'none' }}
          />

          {!loadedZip ? (
            /* Upload existing ZIP */
            <div
              onClick={() => zipFileInputRef.current?.click()}
              className="card"
              style={{
                border: '2px dashed var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                padding: '48px 20px',
                textAlign: 'center',
                cursor: 'pointer',
                backgroundColor: 'var(--color-bg-card)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
                  <line x1="12" y1="10" x2="12" y2="16" />
                  <line x1="9" y1="13" x2="15" y2="13" />
                </svg>
              </div>

              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)' }}>
                  Select Existing ZIP File to Open & Edit
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                  Inspect contents, remove files, inject new items, extract single files, or repackage
                </div>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ pointerEvents: 'none' }}
              >
                Open ZIP File
              </button>
            </div>
          ) : (
            /* ZIP File Editor & Explorer Workspace */
            <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Header info */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                    {loadedZipName}
                  </span>
                  <span className="badge" style={{ backgroundColor: 'var(--color-bg-alt)', border: '1px solid var(--color-border)' }}>
                    {zipEntries.length} items
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => addFilesToZipInputRef.current?.click()}
                    className="btn btn-primary btn-sm"
                  >
                    + Add Files into ZIP
                  </button>
                  <button
                    onClick={() => zipFileInputRef.current?.click()}
                    className="btn btn-secondary btn-sm"
                  >
                    Open Another ZIP
                  </button>
                </div>
              </div>

              {/* Search in ZIP */}
              <div style={{ display: 'flex', gap: 12 }}>
                <input
                  type="text"
                  placeholder="Filter files by name..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="input"
                  style={{ height: 36, fontSize: 13 }}
                />
              </div>

              {/* File List Table */}
              <div style={{ maxHeight: 320, overflowY: 'auto', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--color-bg-alt)', borderBottom: '1px solid var(--color-border)', textAlign: 'left' }}>
                      <th style={{ padding: '8px 12px', fontWeight: 600 }}>File Path</th>
                      <th style={{ padding: '8px 12px', fontWeight: 600, width: 100 }}>Size</th>
                      <th style={{ padding: '8px 12px', fontWeight: 600, width: 140 }}>Date</th>
                      <th style={{ padding: '8px 12px', fontWeight: 600, width: 160, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredZipEntries.map((entry, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--color-border)' }}>
                        <td style={{ padding: '8px 12px', color: 'var(--color-text)', wordBreak: 'break-all' }}>
                          {entry.name}
                        </td>
                        <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)' }}>
                          {entry.isDir ? 'Folder' : formatBytes(entry.size)}
                        </td>
                        <td style={{ padding: '8px 12px', color: 'var(--color-text-muted)', fontSize: 12 }}>
                          {entry.date ? new Date(entry.date).toLocaleDateString() : '—'}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right' }}>
                          {!entry.isDir && (
                            <div style={{ display: 'inline-flex', gap: 6 }}>
                              <button
                                onClick={() => handleExtractSingle(entry.name)}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '2px 8px', fontSize: 12 }}
                                title="Extract this file"
                              >
                                Extract
                              </button>
                              <button
                                onClick={() => handleDeleteFromZip(entry.name)}
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '2px 6px', fontSize: 12, color: 'var(--color-error)' }}
                                title="Delete from ZIP"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {filteredZipEntries.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                          No files found matching filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Status and Actions */}
              {editStatusMessage && (
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', textAlign: 'center' }}>
                  {editStatusMessage}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 4 }}>
                <button
                  onClick={handleSaveUpdatedZip}
                  disabled={isProcessingEdit}
                  className="btn btn-primary"
                  style={{ padding: '10px 28px', fontSize: 14 }}
                >
                  {isProcessingEdit ? `Packaging (${editProgress}%)...` : 'Save & Export Updated ZIP'}
                </button>
              </div>

              {/* Download Edited ZIP */}
              {editedZipUrl && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
                  <a
                    href={editedZipUrl}
                    download={`updated-${loadedZipName}`}
                    className="btn btn-primary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '10px 28px',
                      textDecoration: 'none',
                      fontSize: 14,
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Download Updated {loadedZipName}
                  </a>
                </div>
              )}

              {editError && (
                <div style={{ color: 'var(--color-error)', fontSize: 13, textAlign: 'center' }}>
                  {editError}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
