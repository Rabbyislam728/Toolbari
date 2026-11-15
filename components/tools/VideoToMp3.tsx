'use client';

import React, { useState, useRef } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { Video, Music, Upload, RefreshCw, AlertCircle, CheckCircle2, ShieldCheck, Play, Pause } from 'lucide-react';
import { decodeAudioFromFile, encodeAudioBufferToMp3, encodeAudioBufferToWav, formatTime } from './mediaUtils';

interface VideoToMp3Props {
  tool: ToolDefinition;
}

export function VideoToMp3({ tool }: VideoToMp3Props) {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [bitrate, setBitrate] = useState<number>(192); // 128, 192, 256, 320 kbps
  const [format, setFormat] = useState<'mp3' | 'wav'>('mp3');

  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressText, setProgressText] = useState<string>('');

  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('extracted_audio.mp3');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.type.startsWith('video/') && !/\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(selectedFile.name)) {
      setError('Please select a valid video file (MP4, WebM, MOV, MKV).');
      return;
    }

    setError(null);
    setResultUrl(null);
    setFile(selectedFile);

    const url = URL.createObjectURL(selectedFile);
    setVideoUrl(url);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleConvert = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setProgressPercent(10);
    setProgressText('Extracting audio track from video...');

    try {
      const audioBuffer = await decodeAudioFromFile(file);

      if (audioBuffer.numberOfChannels === 0 || audioBuffer.length === 0) {
        throw new Error('This video file does not contain an audio track.');
      }

      setProgressPercent(40);
      setProgressText(`Encoding ${format.toUpperCase()} (${bitrate} kbps)...`);

      let outputBlob: Blob;
      if (format === 'mp3') {
        outputBlob = await encodeAudioBufferToMp3(audioBuffer, bitrate, (pct) => {
          setProgressPercent(Math.round(40 + (pct / 100) * 55));
        });
      } else {
        outputBlob = encodeAudioBufferToWav(audioBuffer);
      }

      const url = URL.createObjectURL(outputBlob);
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const outName = `${baseName}.${format}`;

      setResultUrl(url);
      setResultFileName(outName);
      setResultFileSize(`${(outputBlob.size / 1024 / 1024).toFixed(2)} MB`);
      setIsProcessing(false);
      setProgressPercent(100);
      setProgressText('Complete!');
    } catch (err: any) {
      console.error('Video to MP3 conversion error:', err);
      setError(err.message || 'Error converting video to audio.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);

    setFile(null);
    setVideoUrl(null);
    setResultUrl(null);
    setError(null);
    setIsProcessing(false);
    setProgressPercent(0);
    setProgressText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 840, margin: '0 auto', width: '100%' }}>
      {/* Upload Box */}
      {!file && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${isDragOver ? 'var(--color-accent)' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '52px 24px',
            textAlign: 'center',
            backgroundColor: isDragOver ? 'var(--color-bg-alt)' : 'var(--color-bg-card)',
            cursor: 'pointer',
            transition: 'all var(--transition-fast)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              backgroundColor: 'var(--color-bg-alt)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent)',
            }}
          >
            <Upload size={26} strokeWidth={1.8} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: 18, fontWeight: 700, color: 'var(--color-text)' }}>
              Choose a Video File
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Drag & drop MP4, WebM, MOV, or MKV to extract genuine MP3 audio
            </p>
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--color-text-muted)',
              fontFamily: 'var(--font-mono)',
              marginTop: 6,
            }}
          >
            <ShieldCheck size={14} />
            <span>100% In-Browser. No video is ever uploaded or stored on any server.</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mkv,.mov"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />
        </div>
      )}

      {/* Video Details & Converter Controls */}
      {file && (
        <div
          className="card"
          style={{
            padding: 24,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-bg-alt)',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-accent)',
                }}
              >
                <Video size={22} />
              </div>
              <div style={{ minWidth: 0, flex: '1 1 180px', overflow: 'hidden' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{file.name}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB {videoDuration > 0 && ` • Duration: ${formatTime(videoDuration)}`}
                </div>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="btn btn-ghost"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                color: 'var(--color-text-secondary)',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={14} />
              <span>Change Video</span>
            </button>
          </div>

          {/* Mini Video Preview Player */}
          {videoUrl && (
            <div
              style={{
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                backgroundColor: '#000000',
                maxHeight: 280,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                style={{ maxHeight: 280, width: '100%', objectFit: 'contain' }}
                onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration)}
              />
            </div>
          )}

          {/* Bitrate & Format Options */}
          {!resultUrl && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 16,
                padding: 16,
                backgroundColor: 'var(--color-bg-alt)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-border)',
              }}
            >
              {/* Output Audio Format */}
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                  Target Format
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setFormat('mp3')}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: format === 'mp3' ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: format === 'mp3' ? 'var(--color-bg-card)' : 'transparent',
                      color: format === 'mp3' ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 13,
                      fontWeight: format === 'mp3' ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    MP3 (Standard)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormat('wav')}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: format === 'wav' ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: format === 'wav' ? 'var(--color-bg-card)' : 'transparent',
                      color: format === 'wav' ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 13,
                      fontWeight: format === 'wav' ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    WAV (Lossless)
                  </button>
                </div>
              </div>

              {/* Bitrate (if MP3) */}
              {format === 'mp3' && (
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                    MP3 Bitrate Quality
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 65px), 1fr))', gap: 6 }}>
                    {[
                      { label: '128k', val: 128 },
                      { label: '192k', val: 192 },
                      { label: '256k', val: 256 },
                      { label: '320k', val: 320 },
                    ].map((item) => (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => setBitrate(item.val)}
                        style={{
                          padding: '8px 4px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid',
                          borderColor: bitrate === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                          backgroundColor: bitrate === item.val ? 'var(--color-bg-card)' : 'transparent',
                          color: bitrate === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                          fontSize: 12,
                          fontWeight: bitrate === item.val ? 600 : 500,
                          cursor: 'pointer',
                          textAlign: 'center',
                        }}
                      >
                        {item.val}k
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Convert Action Button */}
          {!resultUrl && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
              <button
                onClick={handleConvert}
                disabled={isProcessing}
                className="btn btn-primary"
                style={{
                  padding: '12px 32px',
                  fontSize: 15,
                  fontWeight: 600,
                  fontFamily: 'var(--font-mono)',
                  backgroundColor: 'var(--color-accent)',
                  color: 'var(--color-on-accent, #111111)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: isProcessing ? 'not-allowed' : 'pointer',
                  opacity: isProcessing ? 0.7 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                {isProcessing ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Extracting Audio...</span>
                  </>
                ) : (
                  <>
                    <Music size={16} />
                    <span>Extract & Convert to {format.toUpperCase()}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Progress Indicator */}
      {isProcessing && (
        <div
          className="card"
          style={{
            padding: 20,
            backgroundColor: 'var(--color-bg-card)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
            <span style={{ color: 'var(--color-text)' }}>{progressText}</span>
            <span style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-mono)' }}>{progressPercent}%</span>
          </div>
          <div
            style={{
              width: '100%',
              height: 8,
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                backgroundColor: 'var(--color-accent)',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          style={{
            padding: '14px 18px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--color-error, #ef4444)',
            fontSize: 14,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{error}</div>
        </div>
      )}

      {/* Result Panel & Audio Player Preview */}
      {resultUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            className="card"
            style={{
              padding: 20,
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
              Audio Track Preview:
            </div>
            <audio src={resultUrl} controls style={{ width: '100%', maxWidth: 540 }} />
          </div>

          <ResultPanel
            downloadUrl={resultUrl}
            filename={resultFileName}
            downloadLabel={`Download ${format.toUpperCase()}`}
            stats={
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  color: 'var(--color-text-secondary)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <CheckCircle2 size={16} color="var(--color-success, #10b981)" />
                <span>
                  Generated: {resultFileName} ({resultFileSize}) • {format.toUpperCase()} @ {bitrate} kbps
                </span>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
