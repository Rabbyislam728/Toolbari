'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ToolDefinition } from '@/config/tools';
import { ResultPanel } from '@/components/workbench/ResultPanel';
import {
  Film,
  Upload,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Scissors,
  Crop,
  Repeat,
  Gauge,
  Maximize2,
  Layers,
} from 'lucide-react';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { formatTime } from './mediaUtils';

interface VideoToGifProps {
  tool: ToolDefinition;
}

type AspectRatioPreset = 'original' | '1:1' | '16:9' | '9:16' | '4:3' | '4:5' | 'custom';

export function VideoToGif({ tool }: VideoToGifProps) {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoNaturalWidth, setVideoNaturalWidth] = useState<number>(640);
  const [videoNaturalHeight, setVideoNaturalHeight] = useState<number>(360);

  // Time Trimming
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(5);

  // Aspect Ratio & Cropping
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>('original');
  const [enableCrop, setEnableCrop] = useState<boolean>(false);
  // Crop coordinates in percentage (0 - 100)
  const [cropX, setCropX] = useState<number>(0);
  const [cropY, setCropY] = useState<number>(0);
  const [cropWidth, setCropWidth] = useState<number>(100);
  const [cropHeight, setCropHeight] = useState<number>(100);

  // Output Dimensions & Quality
  const [targetWidth, setTargetWidth] = useState<number>(480); // 320, 480, 640
  const [fps, setFps] = useState<number>(10); // 5, 8, 10, 12, 15, 20 fps

  // Loop Count: 0 = Infinite, -1 = Play Once, >0 = Loop N times
  const [loopCount, setLoopCount] = useState<number>(0);
  const [customLoopInput, setCustomLoopInput] = useState<number>(3);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressText, setProgressText] = useState<string>('');

  // Result state
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('animation.gif');
  const [resultFileSize, setResultFileSize] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.type.startsWith('video/') && !/\.(mp4|webm|mov|mkv|avi|m4v)$/i.test(selectedFile.name)) {
      setError('Please select a valid video file (MP4, WebM, MOV).');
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

  const handleVideoLoaded = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    const dur = v.duration;
    if (dur && !isNaN(dur)) {
      setVideoDuration(dur);
      setStartTime(0);
      setEndTime(Math.min(5, Math.floor(dur)));
    }
    if (v.videoWidth && v.videoHeight) {
      setVideoNaturalWidth(v.videoWidth);
      setVideoNaturalHeight(v.videoHeight);
    }
  };

  // Auto-calculate centered crop box when Aspect Ratio preset changes
  const applyAspectRatio = useCallback(
    (preset: AspectRatioPreset) => {
      setAspectRatio(preset);
      if (preset === 'original') {
        setEnableCrop(false);
        setCropX(0);
        setCropY(0);
        setCropWidth(100);
        setCropHeight(100);
        return;
      }

      setEnableCrop(true);
      const videoRatio = videoNaturalWidth / videoNaturalHeight;

      let targetRatio = 1;
      if (preset === '1:1') targetRatio = 1;
      else if (preset === '16:9') targetRatio = 16 / 9;
      else if (preset === '9:16') targetRatio = 9 / 16;
      else if (preset === '4:3') targetRatio = 4 / 3;
      else if (preset === '4:5') targetRatio = 4 / 5;

      if (videoRatio > targetRatio) {
        // Video is wider than target ratio: crop width
        const desiredWidthPct = (targetRatio / videoRatio) * 100;
        const offsetXPct = (100 - desiredWidthPct) / 2;
        setCropWidth(Number(desiredWidthPct.toFixed(1)));
        setCropHeight(100);
        setCropX(Number(offsetXPct.toFixed(1)));
        setCropY(0);
      } else {
        // Video is taller than target ratio: crop height
        const desiredHeightPct = (videoRatio / targetRatio) * 100;
        const offsetYPct = (100 - desiredHeightPct) / 2;
        setCropWidth(100);
        setCropHeight(Number(desiredHeightPct.toFixed(1)));
        setCropX(0);
        setCropY(Number(offsetYPct.toFixed(1)));
      }
    },
    [videoNaturalWidth, videoNaturalHeight]
  );

  const handleConvert = async () => {
    if (!file || !videoUrl) return;

    const clipDuration = endTime - startTime;
    if (clipDuration <= 0) {
      setError('End time must be greater than start time.');
      return;
    }

    if (clipDuration > 15) {
      setError('To ensure fast in-browser processing and prevent memory exhaustion, maximum clip duration is 15 seconds.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProgressPercent(5);
    setProgressText('Initializing GIF conversion pipeline...');

    try {
      const hiddenVideo = document.createElement('video');
      hiddenVideo.src = videoUrl;
      hiddenVideo.muted = true;
      hiddenVideo.playsInline = true;
      hiddenVideo.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        hiddenVideo.onloadedmetadata = () => resolve();
        hiddenVideo.onerror = () => reject(new Error('Failed to load video frames for conversion.'));
      });

      const natW = hiddenVideo.videoWidth || videoNaturalWidth || 640;
      const natH = hiddenVideo.videoHeight || videoNaturalHeight || 360;

      // Calculate source crop rectangle in video native pixels
      let sx = 0;
      let sy = 0;
      let sw = natW;
      let sh = natH;

      if (enableCrop && aspectRatio !== 'original') {
        sx = Math.round((cropX / 100) * natW);
        sy = Math.round((cropY / 100) * natH);
        sw = Math.max(10, Math.round((cropWidth / 100) * natW));
        sh = Math.max(10, Math.round((cropHeight / 100) * natH));

        // Clamping safeguards
        if (sx + sw > natW) sw = natW - sx;
        if (sy + sh > natH) sh = natH - sy;
      }

      // Compute target canvas dimensions preserving cropped aspect ratio
      const cropRatio = sw / sh;
      const finalTargetWidth = targetWidth;
      const finalTargetHeight = Math.round(targetWidth / cropRatio);

      const canvas = document.createElement('canvas');
      canvas.width = finalTargetWidth;
      canvas.height = finalTargetHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Could not create canvas frame context.');

      const gif = GIFEncoder();
      const interval = 1 / fps;
      const totalFrames = Math.max(1, Math.floor(clipDuration * fps));
      const frameDelay = Math.round(1000 / fps);

      // Determine repeat value for GIF Netscape extension
      const effectiveRepeat = loopCount; // 0 = infinite, -1 = play once, >0 = loop N times

      for (let i = 0; i < totalFrames; i++) {
        const time = startTime + i * interval;
        hiddenVideo.currentTime = time;

        await new Promise<void>((resolve) => {
          hiddenVideo.onseeked = () => resolve();
        });

        // Draw cropped source slice onto scaled output canvas
        ctx.drawImage(hiddenVideo, sx, sy, sw, sh, 0, 0, finalTargetWidth, finalTargetHeight);
        const imageData = ctx.getImageData(0, 0, finalTargetWidth, finalTargetHeight);

        // Quantize colors to optimal 256-color palette
        const palette = quantize(imageData.data, 256);
        const index = applyPalette(imageData.data, palette);

        gif.writeFrame(index, finalTargetWidth, finalTargetHeight, {
          palette,
          delay: frameDelay,
          repeat: effectiveRepeat,
        });

        const percent = Math.round(((i + 1) / totalFrames) * 90);
        setProgressPercent(percent);
        setProgressText(`Rendering GIF frame ${i + 1} of ${totalFrames} (${fps} FPS)...`);

        // Give UI thread breathing room
        if (i % 3 === 0) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      setProgressPercent(95);
      setProgressText('Compiling animated GIF file...');

      gif.finish();
      const gifBytes = gif.bytes();
      const outputBlob = new Blob([gifBytes as any], { type: 'image/gif' });

      const url = URL.createObjectURL(outputBlob);
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      const outName = `${baseName}_${aspectRatio !== 'original' ? aspectRatio.replace(':', 'x') + '_' : ''}${finalTargetWidth}px_${fps}fps.gif`;

      setResultUrl(url);
      setResultFileName(outName);
      setResultFileSize(`${(outputBlob.size / 1024 / 1024).toFixed(2)} MB`);
      setIsProcessing(false);
      setProgressPercent(100);
      setProgressText('GIF generated successfully!');
    } catch (err: any) {
      console.error('Video to GIF error:', err);
      setError(err.message || 'Error converting video to GIF.');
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
    setAspectRatio('original');
    setEnableCrop(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clipDuration = Math.max(0, endTime - startTime);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900, margin: '0 auto', width: '100%' }}>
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
              Convert MP4, WebM, or MOV into animated GIFs with custom crop, aspect ratio & loop controls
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
            <span>100% In-Browser. Fast, private GIF generation directly in client memory.</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,.mov,.mkv"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />
        </div>
      )}

      {/* Editor & Configuration Panel */}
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
            gap: 22,
          }}
        >
          {/* Header */}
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
                <Film size={22} />
              </div>
              <div style={{ minWidth: 0, flex: '1 1 180px', overflow: 'hidden' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text)', wordBreak: 'break-word', overflowWrap: 'anywhere' }}>{file.name}</div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontFamily: 'var(--font-mono)', wordBreak: 'break-word' }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB {videoDuration > 0 && ` • Duration: ${formatTime(videoDuration)}`}
                  {videoNaturalWidth > 0 && ` • ${videoNaturalWidth}x${videoNaturalHeight}`}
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

          {/* Interactive Video Preview with Crop Overlay */}
          {videoUrl && (
            <div
              style={{
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                backgroundColor: '#000000',
                position: 'relative',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                maxHeight: 340,
              }}
            >
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                style={{ maxHeight: 340, width: '100%', objectFit: 'contain', display: 'block' }}
                onLoadedMetadata={handleVideoLoaded}
              />

              {/* Crop Area Indicator Outline */}
              {enableCrop && aspectRatio !== 'original' && (
                <div
                  style={{
                    position: 'absolute',
                    top: `${cropY}%`,
                    left: `${cropX}%`,
                    width: `${cropWidth}%`,
                    height: `${cropHeight}%`,
                    border: '2px dashed var(--color-accent)',
                    boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
                    pointerEvents: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#FFF',
                      backgroundColor: 'rgba(0,0,0,0.7)',
                      padding: '2px 6px',
                      borderRadius: 3,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    Crop: {aspectRatio}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 1. Time Range Trimmer */}
          <div
            style={{
              padding: 16,
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
              <Scissors size={16} color="var(--color-accent)" />
              <span>1. Time Range Selection (Max 15 seconds)</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                  Start Time (seconds)
                </label>
                <input
                  type="number"
                  min="0"
                  max={videoDuration}
                  step="0.1"
                  value={startTime}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 0;
                    setStartTime(Math.max(0, Math.min(val, endTime - 0.1)));
                    if (videoRef.current) videoRef.current.currentTime = val;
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
                  max={videoDuration}
                  step="0.1"
                  value={endTime}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 5;
                    setEndTime(Math.min(videoDuration || 100, Math.max(val, startTime + 0.1)));
                    if (videoRef.current) videoRef.current.currentTime = val;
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
                  Clip Duration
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
                    color: clipDuration > 15 ? 'var(--color-error)' : 'var(--color-text)',
                  }}
                >
                  {clipDuration.toFixed(1)}s {clipDuration > 15 && '(Too long)'}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Aspect Ratio & Video Cropping */}
          <div
            style={{
              padding: 16,
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                <Crop size={16} color="var(--color-accent)" />
                <span>2. Change Aspect Ratio & Crop Video</span>
              </div>
              <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                {aspectRatio === 'original' ? 'Full Video Frame' : `Cropped to ${aspectRatio}`}
              </span>
            </div>

            {/* Aspect Ratio Preset Buttons */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { id: 'original', label: 'Original', desc: 'No Crop' },
                { id: '1:1', label: '1:1 Square', desc: 'Social / Avatar' },
                { id: '16:9', label: '16:9 Wide', desc: 'Landscape' },
                { id: '9:16', label: '9:16 Vertical', desc: 'Reels / Shorts' },
                { id: '4:3', label: '4:3 Classic', desc: 'Standard' },
                { id: '4:5', label: '4:5 Portrait', desc: 'Instagram' },
                { id: 'custom', label: 'Custom', desc: 'Manual sliders' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyAspectRatio(item.id as AspectRatioPreset)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid',
                    borderColor: aspectRatio === item.id ? 'var(--color-accent)' : 'var(--color-border)',
                    backgroundColor: aspectRatio === item.id ? 'var(--color-bg-card)' : 'transparent',
                    color: aspectRatio === item.id ? 'var(--color-text)' : 'var(--color-text-secondary)',
                    fontSize: 12,
                    fontWeight: aspectRatio === item.id ? 700 : 500,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    minWidth: 80,
                  }}
                >
                  <span>{item.label}</span>
                  <span style={{ fontSize: 10, color: 'var(--color-text-muted)', fontWeight: 400 }}>{item.desc}</span>
                </button>
              ))}
            </div>

            {/* Custom Crop Sliders (if crop enabled or custom chosen) */}
            {enableCrop && (
              <div
                style={{
                  marginTop: 6,
                  padding: 12,
                  backgroundColor: 'var(--color-bg)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 12,
                }}
              >
                <div>
                  <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                    <span>Horizontal Position X</span>
                    <span>{cropX}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max={100 - cropWidth}
                    value={cropX}
                    onChange={(e) => setCropX(parseFloat(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                    <span>Vertical Position Y</span>
                    <span>{cropY}%</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max={100 - cropHeight}
                    value={cropY}
                    onChange={(e) => setCropY(parseFloat(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                  />
                </div>

                {aspectRatio === 'custom' && (
                  <>
                    <div>
                      <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                        <span>Crop Width</span>
                        <span>{cropWidth}%</span>
                      </label>
                      <input
                        type="range"
                        min="20"
                        max="100"
                        value={cropWidth}
                        onChange={(e) => {
                          const w = parseFloat(e.target.value);
                          setCropWidth(w);
                          if (cropX + w > 100) setCropX(100 - w);
                        }}
                        style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                        <span>Crop Height</span>
                        <span>{cropHeight}%</span>
                      </label>
                      <input
                        type="range"
                        min="20"
                        max="100"
                        value={cropHeight}
                        onChange={(e) => {
                          const h = parseFloat(e.target.value);
                          setCropHeight(h);
                          if (cropY + h > 100) setCropY(100 - h);
                        }}
                        style={{ width: '100%', accentColor: 'var(--color-accent)' }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 3. Frame Rate (FPS), Output Width & Loop Count */}
          <div
            style={{
              padding: 16,
              backgroundColor: 'var(--color-bg-alt)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--color-border)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16,
            }}
          >
            {/* Frame Rate (FPS) */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Gauge size={15} color="var(--color-accent)" />
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
                  Frame Rate (FPS): <span style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-mono)' }}>{fps} fps</span>
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 48px), 1fr))', gap: 6 }}>
                {[
                  { label: '5 fps', val: 5 },
                  { label: '8 fps', val: 8 },
                  { label: '10 fps', val: 10 },
                  { label: '12 fps', val: 12 },
                  { label: '15 fps', val: 15 },
                  { label: '20 fps', val: 20 },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setFps(item.val)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: fps === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: fps === item.val ? 'var(--color-bg-card)' : 'transparent',
                      color: fps === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 11,
                      fontWeight: fps === item.val ? 600 : 500,
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Loop Count */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Repeat size={15} color="var(--color-accent)" />
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
                  Loop Count
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 55px), 1fr))', gap: 6 }}>
                {[
                  { label: 'Infinite (∞)', val: 0 },
                  { label: 'Once (1x)', val: -1 },
                  { label: '2x', val: 1 },
                  { label: '3x', val: 2 },
                  { label: '5x', val: 4 },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setLoopCount(item.val)}
                    style={{
                      padding: '8px 4px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: loopCount === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: loopCount === item.val ? 'var(--color-bg-card)' : 'transparent',
                      color: loopCount === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 11,
                      fontWeight: loopCount === item.val ? 600 : 500,
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 4, wordBreak: 'break-word' }}>
                {loopCount === 0 ? 'Loops continuously without stopping.' : loopCount === -1 ? 'Plays once then stops.' : `Plays ${loopCount + 1} times then stops.`}
              </div>
            </div>

            {/* Output Dimensions */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Maximize2 size={15} color="var(--color-accent)" />
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text)' }}>
                  GIF Width
                </label>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[
                  { label: '320px (Compact)', val: 320 },
                  { label: '480px (Standard)', val: 480 },
                  { label: '640px (Sharp)', val: 640 },
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => setTargetWidth(item.val)}
                    style={{
                      flex: 1,
                      padding: '6px 4px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid',
                      borderColor: targetWidth === item.val ? 'var(--color-accent)' : 'var(--color-border)',
                      backgroundColor: targetWidth === item.val ? 'var(--color-bg-card)' : 'transparent',
                      color: targetWidth === item.val ? 'var(--color-text)' : 'var(--color-text-secondary)',
                      fontSize: 11,
                      fontWeight: targetWidth === item.val ? 600 : 500,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Button */}
          {!resultUrl && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
              <button
                onClick={handleConvert}
                disabled={isProcessing || clipDuration <= 0 || clipDuration > 15}
                className="btn btn-primary"
                style={{
                  padding: '12px 36px',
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
                    <span>Rendering Animated GIF...</span>
                  </>
                ) : (
                  <>
                    <Film size={16} />
                    <span>
                      Convert to GIF ({clipDuration.toFixed(1)}s • {aspectRatio} • {fps} FPS)
                    </span>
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

      {/* Result Panel & Live Animated GIF Preview */}
      {resultUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            className="card"
            style={{
              padding: 24,
              backgroundColor: 'var(--color-bg-card)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
              Animated GIF Preview:
            </div>
            <div
              style={{
                borderRadius: 'var(--radius-sm)',
                overflow: 'hidden',
                border: '1px solid var(--color-border)',
                boxShadow: 'var(--shadow-md)',
                backgroundColor: '#111111',
              }}
            >
              <img src={resultUrl} alt="Generated GIF" style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
            </div>
          </div>

          <ResultPanel
            downloadUrl={resultUrl}
            filename={resultFileName}
            downloadLabel="Download GIF"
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
                  Generated: {resultFileName} ({resultFileSize}) • {aspectRatio} • {fps} FPS • {loopCount === 0 ? 'Infinite Loop' : loopCount === -1 ? 'Play Once' : `${loopCount + 1}x Loops`}
                </span>
              </div>
            }
          />
        </div>
      )}
    </div>
  );
}
