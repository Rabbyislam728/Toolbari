import { Mp3Encoder } from '@breezystack/lamejs';

/**
 * Format seconds into mm:ss.ms
 */
export function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}

/**
 * Decodes any audio/video file into an AudioBuffer using the browser's native Web Audio API.
 */
export async function decodeAudioFromFile(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const audioCtx = new AudioContextClass();
  try {
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    return audioBuffer;
  } catch {
    throw new Error(
      'Could not extract audio track. Ensure the file contains a valid, supported audio stream (e.g. AAC, MP3, Vorbis, PCM).'
    );
  } finally {
    audioCtx.close();
  }
}

/**
 * Encodes an AudioBuffer into genuine MP3 frames using LAME MP3 Encoder.
 */
export async function encodeAudioBufferToMp3(
  audioBuffer: AudioBuffer,
  bitrateKbps: number = 192,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  const channels = Math.min(audioBuffer.numberOfChannels, 2);
  const sampleRate = audioBuffer.sampleRate;
  const numSamples = audioBuffer.length;

  const encoder = new Mp3Encoder(channels, sampleRate, bitrateKbps);
  const mp3DataChunks: Uint8Array[] = [];

  // Convert Float32 to Int16
  const leftFloat = audioBuffer.getChannelData(0);
  const rightFloat = channels > 1 ? audioBuffer.getChannelData(1) : null;

  const leftInt16 = new Int16Array(numSamples);
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, leftFloat[i]));
    leftInt16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  let rightInt16: Int16Array | null = null;
  if (rightFloat) {
    rightInt16 = new Int16Array(numSamples);
    for (let i = 0; i < numSamples; i++) {
      const s = Math.max(-1, Math.min(1, rightFloat[i]));
      rightInt16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
  }

  const blockSize = 1152;
  const totalBlocks = Math.ceil(numSamples / blockSize);

  for (let b = 0; b < totalBlocks; b++) {
    const start = b * blockSize;
    const end = Math.min(start + blockSize, numSamples);

    const leftChunk = leftInt16.subarray(start, end);
    let chunkBytes: Uint8Array;

    if (channels === 2 && rightInt16) {
      const rightChunk = rightInt16.subarray(start, end);
      chunkBytes = encoder.encodeBuffer(leftChunk, rightChunk);
    } else {
      chunkBytes = encoder.encodeBuffer(leftChunk);
    }

    if (chunkBytes.length > 0) {
      mp3DataChunks.push(chunkBytes);
    }

    if (onProgress && b % 20 === 0) {
      onProgress(Math.round((b / totalBlocks) * 100));
      // Give UI loop a moment to breathe
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const flushBytes = encoder.flush();
  if (flushBytes.length > 0) {
    mp3DataChunks.push(flushBytes);
  }

  if (onProgress) onProgress(100);

  return new Blob(mp3DataChunks as any, { type: 'audio/mp3' });
}

/**
 * Encodes an AudioBuffer into standard 16-bit PCM RIFF WAV format.
 */
export function encodeAudioBufferToWav(audioBuffer: AudioBuffer): Blob {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const numSamples = audioBuffer.length;
  const bytesPerSample = 2; // 16-bit
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;

  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');

  // fmt subchunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample

  // data subchunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Interleave channels
  let offset = 44;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  for (let i = 0; i < numSamples; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      const val = s < 0 ? s * 0x8000 : s * 0x7fff;
      view.setInt16(offset, val, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
