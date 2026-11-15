'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import { Scissors, Upload, RefreshCw, AlertCircle, CheckCircle2, ShieldCheck, Play, Pause, Music, Volume2 } from 'lucide-react';
import { decodeAudioFromFile, encodeAudioBufferToMp3, encodeAudioBufferToWav, formatTime } from './mediaUtils';

interface AudioCutterProps {
  tool: ToolDefinition;
}

export function AudioCutter({ tool }: AudioCutterProps) {
  const [file, setFile] = useState<File | null>(null);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [duration, setDuration] = useState<number>(0);

  // Trimming selection
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(10);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState<number>(0);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackStartTimeRef = useRef<number>(0);
  const playbackOffsetRef = useRef<number>(0);
  const animationFrameRef = useRef<number | null>(null);

  // Format & Quality options
  const [exportFormat, setExportFormat] = useState<'mp3' | 'wav'>('mp3');
  const [bitrate, setBitrate] = useState<number>(192);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressText, setProgressText] = useState<string>('');

  // Result state
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('trimmed_audio.mp3');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Dragging handles state
  const [draggedHandle, setDraggedHandle] = useState<'start' | 'end' | 'middle' | null>(null);
  const dragStartXRef = useRef<number>(0);
  const dragStartTimeRef = useRef<number>(0);
  const dragEndTimeRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const handleFileSelect = async (selectedFile: File) => {
    if (!selectedFile.type.startsWith('audio/') && !/\.(mp3|wav|ogg|aac|flac|m4a|wma)$/i.test(selectedFile.name)) {
      setError('Please select a valid audio file (MP3, WAV, OGG, AAC, FLAC).');
      return;
    }

    stopPlayback();
    setError(null);
    setResultUrl(null);
    setFile(selectedFile);
    setIsProcessing(true);
    setProgressPercent(20);
    setProgressText('Decoding audio track waveform...');

    try {
      const decoded = await decodeAudioFromFile(selectedFile);
      setAudioBuffer(decoded);
      setDuration(decoded.duration);
      setStartTime(0);
      setEndTime(Math.min(decoded.duration, Math.max(10, Math.floor(decoded.duration * 0.5))));
      setIsProcessing(false);
      setProgressPercent(0);
      setProgressText('');
    } catch (err: any) {
      console.error('Audio decode error:', err);
      setError(err.message || 'Failed to decode audio file.');
      setIsProcessing(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Draw Waveform and Handles
  const drawWaveform = useCallback(() => {
    if (!canvasRef.current || !audioBuffer) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = '#1A1A1A';
    ctx.fillRect(0, 0, width, height);

    // Center horizontal guide
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    // Extract peaks
    const data = audioBuffer.getChannelData(0);
    const step = Math.ceil(data.length / width);
    const amp = height / 2.3;

    // Draw unselected waveform
    ctx.fillStyle = '#666666';
    for (let i = 0; i < width; i++) {
      let min = 1.0;
      let max = -1.0;
      for (let j = 0; j < step; j++) {
        const datum = data[i * step + j];
        if (datum < min) min = datum;
        if (datum > max) max = datum;
      }
      const yMin = Math.round(height / 2 + min * amp);
      const yMax = Math.round(height / 2 + max * amp);
      ctx.fillRect(i, yMin, 1, Math.max(1, yMax - yMin));
    }

    // Highlight selected range
    const dur = audioBuffer.duration;
    const startX = Math.round((startTime / dur) * width);
    const endX = Math.round((endTime / dur) * width);
    const selWidth = Math.max(2, endX - startX);

    // Selection background tint
    ctx.fillStyle = 'rgba(217, 67, 15, 0.18)';
    ctx.fillRect(startX, 0, selWidth, height);

    // Redraw selected waveform in accent color
    ctx.fillStyle = 'var(--color-accent, #D9430F)';
    for (let i = startX; i < endX; i++) {
      let min = 1.0;
      let max = -1.0;
      for (let j = 0; j < step; j++) {
        const datum = data[i * step + j];
        if (datum < min) min = datum;
        if (datum > max) max = datum;
      }
      const yMin = Math.round(height / 2 + min * amp);
      const yMax = Math.round(height / 2 + max * amp);
      ctx.fillRect(i, yMin, 1, Math.max(1, yMax - yMin));
    }

    // Start handle line
    ctx.strokeStyle = 'var(--color-accent, #D9430F)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX, height);
    ctx.stroke();

    // End handle line
    ctx.beginPath();
    ctx.moveTo(endX, 0);
    ctx.lineTo(endX, height);
    ctx.stroke();

    // Playback progress needle
    if (isPlaying) {
      const playX = Math.round((currentPlaybackTime / dur) * width);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playX, 0);
      ctx.lineTo(playX, height);
      ctx.stroke();
    }
  }, [audioBuffer, startTime, endTime, isPlaying, currentPlaybackTime]);

  useEffect(() => {
    drawWaveform();
  }, [drawWaveform]);

  // Handle Canvas Mouse interactions (Drag Handles & Range)
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    if (!canvasRef.current || !duration) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;
    const clickTime = (x / width) * duration;

    const startX = (startTime / duration) * width;
    const endX = (endTime / duration) * width;

    dragStartXRef.current = e.clientX;
    dragStartTimeRef.current = startTime;
    dragEndTimeRef.current = endTime;

    // Proximity threshold: 12px
    if (Math.abs(x - startX) <= 12) {
      setDraggedHandle('start');
    } else if (Math.abs(x - endX) <= 12) {
      setDraggedHandle('end');
    } else if (x > startX && x < endX) {
      setDraggedHandle('middle');
    } else {
      // Click outside moves nearest handle
      if (Math.abs(clickTime - startTime) < Math.abs(clickTime - endTime)) {
        setStartTime(Math.max(0, Math.min(clickTime, endTime - 0.1)));
        setDraggedHandle('start');
      } else {
        setEndTime(Math.min(duration, Math.max(clickTime, startTime + 0.1)));
        setDraggedHandle('end');
      }
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (!draggedHandle || !canvasRef.current || !duration) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const width = rect.width;
    const deltaX = e.clientX - dragStartXRef.current;
    const deltaTime = (deltaX / width) * duration;

    if (draggedHandle === 'start') {
      const newStart = Math.max(0, Math.min(dragStartTimeRef.current + deltaTime, endTime - 0.1));
      setStartTime(Number(newStart.toFixed(2)));
    } else if (draggedHandle === 'end') {
      const newEnd = Math.min(duration, Math.max(dragEndTimeRef.current + deltaTime, startTime + 0.1));
      setEndTime(Number(newEnd.toFixed(2)));
    } else if (draggedHandle === 'middle') {
      const range = dragEndTimeRef.current - dragStartTimeRef.current;
      let newStart = dragStartTimeRef.current + deltaTime;
      let newEnd = dragEndTimeRef.current + deltaTime;

      if (newStart < 0) {
        newStart = 0;
        newEnd = range;
      }
      if (newEnd > duration) {
        newEnd = duration;
        newStart = duration - range;
      }
      setStartTime(Number(newStart.toFixed(2)));
      setEndTime(Number(newEnd.toFixed(2)));
    }
  };

  const handleCanvasMouseUp = () => {
    setDraggedHandle(null);
  };

  // Touch event handlers for mobile waveform interaction
  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1 || !canvasRef.current || !duration) return;
    const touch = e.touches[0];
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(touch.clientX - rect.left, rect.width));
    const width = rect.width;
    const clickTime = (x / width) * duration;

    const startX = (startTime / duration) * width;
    const endX = (endTime / duration) * width;

    dragStartXRef.current = touch.clientX;
    dragStartTimeRef.current = startTime;
    dragEndTimeRef.current = endTime;

    // Generous touch threshold: 24px
    if (Math.abs(x - startX) <= 24) {
      setDraggedHandle('start');
    } else if (Math.abs(x - endX) <= 24) {
      setDraggedHandle('end');
    } else if (x > startX && x < endX) {
      setDraggedHandle('middle');
    } else {
      if (Math.abs(clickTime - startTime) < Math.abs(clickTime - endTime)) {
        setStartTime(Math.max(0, Math.min(clickTime, endTime - 0.1)));
        setDraggedHandle('start');
      } else {
        setEndTime(Math.min(duration, Math.max(clickTime, startTime + 0.1)));
        setDraggedHandle('end');
      }
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (!draggedHandle || !canvasRef.current || !duration || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const rect = canvasRef.current.getBoundingClientRect();
    const width = rect.width;
    const deltaX = touch.clientX - dragStartXRef.current;
    const deltaTime = (deltaX / width) * duration;

    if (draggedHandle === 'start') {
      const newStart = Math.max(0, Math.min(dragStartTimeRef.current + deltaTime, endTime - 0.1));
      setStartTime(Number(newStart.toFixed(2)));
    } else if (draggedHandle === 'end') {
      const newEnd = Math.min(duration, Math.max(dragEndTimeRef.current + deltaTime, startTime + 0.1));
      setEndTime(Number(newEnd.toFixed(2)));
    } else if (draggedHandle === 'middle') {
      const range = dragEndTimeRef.current - dragStartTimeRef.current;
      let newStart = dragStartTimeRef.current + deltaTime;
      let newEnd = dragEndTimeRef.current + deltaTime;

      if (newStart < 0) {
        newStart = 0;
        newEnd = range;
      }
      if (newEnd > duration) {
        newEnd = duration;
        newStart = duration - range;
      }
      setStartTime(Number(newStart.toFixed(2)));
      setEndTime(Number(newEnd.toFixed(2)));
    }
  };

  const handleCanvasTouchEnd = () => {
    setDraggedHandle(null);
  };

  // Playback Control (Preview selected audio segment)
  const stopPlayback = () => {
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.stop();
      } catch {}
      activeSourceRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setIsPlaying(false);
  };

  const playSelection = () => {
    if (!audioBuffer) return;
    stopPlayback();

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContextClass();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const playDuration = endTime - startTime;
    source.start(0, startTime, playDuration);
    activeSourceRef.current = source;
    setIsPlaying(true);

    const startPerf = performance.now();
    playbackStartTimeRef.current = startPerf;
    playbackOffsetRef.current = startTime;

    const tick = () => {
      const elapsed = (performance.now() - startPerf) / 1000;
      const current = startTime + elapsed;
      if (current >= endTime) {
        stopPlayback();
        setCurrentPlaybackTime(startTime);
      } else {
        setCurrentPlaybackTime(current);
        animationFrameRef.current = requestAnimationFrame(tick);
      }
    };
    animationFrameRef.current = requestAnimationFrame(tick);

    source.onended = () => {
      stopPlayback();
      setCurrentPlaybackTime(startTime);
    };
  };

  // Slices audio buffer and exports to MP3 or WAV
  const handleExport = async () => {
    if (!audioBuffer || !file) return;

    stopPlayback();
    setIsProcessing(true);
    setError(null);
    setProgressPercent(10);
    setProgressText('Extracting trimmed audio slice...');

    try {
      const sampleRate = audioBuffer.sampleRate;
      const numChannels = audioBuffer.numberOfChannels;

      const startSample = Math.max(0, Math.floor(startTime * sampleRate));
      const endSample = Math.min(audioBuffer.length, Math.floor(endTime * sampleRate));
      const sliceLength = endSample - startSample;

      if (sliceLength <= 0) {
        throw new Error('Selected trim range is empty.');
      }

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = audioCtxRef.current || new AudioContextClass();
      const trimmedBuffer = ctx.createBuffer(numChannels, sliceLength, sampleRate);

      for (let c = 0; c < numChannels; c++) {
        const srcChannel = audioBuffer.getChannelData(c);
        const destChannel = trimmedBuffer.getChannelData(c);
        destChannel.set(srcChannel.subarray(startSample, endSample));
      }

      setProgressPercent(40);
      setProgressText(`Encoding ${exportFormat.toUpperCase()}...`);

      let outputBlob: Blob;
      if (exportFormat === 'mp3') {
        outputBlob = await encodeAudioBufferToMp3(trimmedBuffer, bitrate, (pct) => {
          setProgressPercent(Math.round(40 + (pct / 100) * 55));
        });
      } else {
        outputBlob = encodeAudioBufferToWav(trimmedBuffer);
      }

      const url = URL.createObjectURL(outputBlob);
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const outName = `${baseName}_cut.${exportFormat}`;

      setResultUrl(url);
      setResultFileName(outName);
      setResultFileSize(`${(outputBlob.size / 1024 / 1024).toFixed(2)} MB`);
      setIsProcessing(false);
      setProgressPercent(100);
      setProgressText('Trimming complete!');
    } catch (err: any) {
      console.error('Audio cut error:', err);
      setError(err.message || 'Error cutting audio file.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    stopPlayback();
    if (resultUrl) URL.revokeObjectURL(resultUrl);

    setFile(null);
    setAudioBuffer(null);
    setDuration(0);
    setResultUrl(null);
    setError(null);
    setIsProcessing(false);
    setProgressPercent(0);
    setProgressText('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectedDuration = Math.max(0, endTime - startTime);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 880, margin: '0 auto', width: '100%' }}>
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
              Choose an Audio File
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--color-text-secondary)' }}>
              Drag & drop MP3, WAV, OGG, or AAC to trim with waveform precision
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
            <span>100% In-Browser. No sound files are ever uploaded or transmitted.</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.aac,.flac,.m4a"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />
        </div>
      )}

      {/* Editor & Waveform */}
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
                <Music size={22} />
              </div>
              <div style={{ minWidth: 0, flex: '1 1 180px', overflow: 'hidden' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>
                  {file.name}
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB {duration > 0 && ` • Full Duration: ${formatTime(duration)}`}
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
                flexShrink: 0,
              }}
            >
              <RefreshCw size={14} />
              <span>Change File</span>
            </button>
          </div>

          {/* Interactive Waveform Canvas */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', maxWidth: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--color-text-muted)', flexWrap: 'wrap', gap: 4 }}>
              <span>00:00.00</span>
              <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>
                Selected: {formatTime(selectedDuration)} ({selectedDuration.toFixed(2)}s)
              </span>
              <span>{formatTime(duration)}</span>
            </div>

            <div
              style={{
                position: 'relative',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                cursor: 'ew-resize',
                boxShadow: 'var(--shadow-sm)',
                touchAction: 'none', // Prevents scrolling while trimming on touch screens!
                userSelect: 'none',
                maxWidth: '100%',
              }}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              onMouseLeave={handleCanvasMouseUp}
              onTouchStart={handleCanvasTouchStart}
              onTouchMove={handleCanvasTouchMove}
              onTouchEnd={handleCanvasTouchEnd}
              onTouchCancel={handleCanvasTouchEnd}
            >
              <canvas
                ref={canvasRef}
                width={800}
                height={120}
                style={{ display: 'block', width: '100%', height: 120 }}
              />
            </div>
          </div>

          {/* Player & Numerical Controls */}
          <div
            style={{
              padding: 16,
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            {/* Play Preview Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              {isPlaying ? (
                <button
                  type="button"
                  onClick={stopPlayback}
                  className="btn btn-primary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 24px',
                    fontSize: 14,
                    fontWeight: 600,
                    backgroundColor: 'var(--color-accent)',
                    color: '#FFF',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  <Pause size={16} />
                  <span>Pause Preview</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={playSelection}
                  className="btn btn-primary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 24px',
                    fontSize: 14,
                    fontWeight: 600,
                    backgroundColor: 'var(--color-accent)',
                    color: '#FFF',
                    borderRadius: 'var(--radius-sm)',
                  }}
                >
                  <Play size={16} />
                  <span>Play Selected Range</span>
                </button>
              )}
            </div>

            {/* Numerical Inputs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                  Start Time (seconds)
                </label>
                <input
                  type="number"
                  min="0"
                  max={duration}
                  step="0.05"
                  value={startTime}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0;
                    setStartTime(Math.max(0, Math.min(val, endTime - 0.1)));
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-bg)',
                    color: 'var(--color-text)',
                    fontSize: 14,
                    fontFamily: 'var(--font-mono)',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                  End Time (seconds)
                </label>
                <input
                  type="number"
                  min="0.1"
                  max={duration}
                  step="0.05"
                  value={endTime}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0;
                    setEndTime(Math.min(duration, Math.max(val, startTime + 0.1)));
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-bg)',
                    color: 'var(--color-text)',
                    fontSize: 14,
                    fontFamily: 'var(--font-mono)',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                  Selected Duration
                </label>
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-bg)',
                    border: '1px solid var(--color-border)',
                    fontSize: 14,
                    fontWeight: 600,
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--color-text)',
                  }}
                >
                  {formatTime(selectedDuration)} ({selectedDuration.toFixed(2)}s)
                </div>
              </div>
            </div>
          </div>

          {/* Export Options (MP3 / WAV & Bitrate) */}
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
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                  Export Format
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setExportFormat('mp3')}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: exportFormat === 'mp3' ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: exportFormat === 'mp3' ? 'var(--color-bg-card)' : 'transparent',
                      color: exportFormat === 'mp3' ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 13,
                      fontWeight: exportFormat === 'mp3' ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    MP3 (Compact)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('wav')}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: exportFormat === 'wav' ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: exportFormat === 'wav' ? 'var(--color-bg-card)' : 'transparent',
                      color: exportFormat === 'wav' ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 13,
                      fontWeight: exportFormat === 'wav' ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    WAV (Lossless)
                  </button>
                </div>
              </div>

              {exportFormat === 'mp3' && (
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--color-text)', marginBottom: 6 }}>
                    MP3 Bitrate
                  </label>
                  <div style={{ display: 'flex', gap: 6 }}>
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
                          flex: 1,
                          padding: '8px 4px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid',
                          borderColor: bitrate === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                          backgroundColor: bitrate === item.val ? 'var(--color-bg-card)' : 'transparent',
                          color: bitrate === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                          fontSize: 11,
                          fontWeight: bitrate === item.val ? 600 : 500,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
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

          {/* Action Button */}
          {!resultUrl && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
              <button
                onClick={handleExport}
                disabled={isProcessing || selectedDuration <= 0}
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
                    <span>Cutting Audio...</span>
                  </>
                ) : (
                  <>
                    <Scissors size={16} />
                    <span>Cut & Export {formatTime(selectedDuration)}</span>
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
              Trimmed Audio Preview:
            </div>
            <audio src={resultUrl} controls style={{ width: '100%', maxWidth: 540 }} />
          </div>

          <ResultPanel
            downloadUrl={resultUrl}
            filename={resultFileName}
            downloadLabel={`Download Trimmed ${exportFormat.toUpperCase()}`}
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
                  Generated: {resultFileName} ({resultFileSize}) • Duration: {formatTime(selectedDuration)}
                </span>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
