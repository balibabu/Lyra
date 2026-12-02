import { PermissionsAndroid, Platform } from 'react-native';
import Sound from 'react-native-nitro-sound';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  types as pickerTypes,
} from '@react-native-documents/picker';

import type { AudioInput } from './types';

export const MAX_RECORD_MS = 10000;
export const MIN_RECORD_MS = 2000;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;

const AUDIO_SET = {
  AudioSamplingRate: 44100,
  AudioEncodingBitRate: 128000,
  AudioChannels: 1,
};

const MIME_BY_EXTENSION: Record<string, string> = {
  m4a: 'audio/mp4',
  m4b: 'audio/mp4',
  mp4: 'audio/mp4',
  mp3: 'audio/mpeg',
  mpga: 'audio/mpeg',
  mp2: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  flac: 'audio/flac',
  aiff: 'audio/aiff',
  aif: 'audio/aiff',
  aifc: 'audio/aiffc',
  aac: 'audio/aac',
  webm: 'audio/webm',
};

export type PickedAudio = {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
};

export type RecorderHandlers = {
  onTick: (positionMs: number, meterDb: number) => void;
  onLimit: () => void;
};

let lastRecordingPath: string | null = null;

const toPath = (uri: string) => uri.replace(/^file:\/\//, '');

const toFileUri = (path: string) => `file://${toPath(path)}`;

const isPath = (value: string) => value.includes('/');

export function mimeFor(name: string, fallback: string): string {
  const extension = name.includes('.') ? name.split('.').pop() ?? '' : '';
  const known = MIME_BY_EXTENSION[extension.toLowerCase()];
  if (known) {
    return known;
  }
  if (fallback.startsWith('audio/') || fallback === 'video/webm') {
    return fallback === 'video/webm' ? 'audio/webm' : fallback;
  }
  return 'audio/mp4';
}

export function displaySize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function requestMicPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    {
      title: 'Microphone access',
      message:
        'Lyra needs the microphone to listen to the song that is playing.',
      buttonPositive: 'Allow',
      buttonNegative: 'Not now',
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export function startRecording(handlers: RecorderHandlers): Promise<string> {
  Sound.setSubscriptionDuration(0.1);
  Sound.addRecordBackListener(event => {
    handlers.onTick(event.currentPosition, event.currentMetering ?? -160);
    if (event.currentPosition >= MAX_RECORD_MS) {
      handlers.onLimit();
    }
  });
  return Sound.startRecorder(
    lastRecordingPath ?? undefined,
    AUDIO_SET,
    true,
  ).then(uri => {
    lastRecordingPath = toPath(uri);
    return uri;
  });
}

export async function stopRecording(): Promise<string | null> {
  try {
    const result = await Sound.stopRecorder();
    return isPath(result) ? toFileUri(result) : null;
  } finally {
    Sound.removeRecordBackListener();
  }
}

export async function pickAudioFile(): Promise<PickedAudio | null> {
  let document;
  try {
    [document] = await pick({ type: [pickerTypes.audio] });
  } catch (error) {
    if (
      isErrorWithCode(error) &&
      error.code === errorCodes.OPERATION_CANCELED
    ) {
      return null;
    }
    throw error;
  }
  let uri = document.uri;
  if (Platform.OS === 'android') {
    const [copy] = await keepLocalCopy({
      files: [{ uri, fileName: document.name ?? 'audio' }],
      destination: 'cachesDirectory',
    });
    if (copy.status === 'error') {
      throw new Error(copy.copyError);
    }
    uri = copy.localUri;
  }
  return {
    uri,
    name: document.name ?? 'audio',
    size: document.size ?? 0,
    mimeType: document.type ?? '',
  };
}

export async function readFileAsBase64(uri: string): Promise<string> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error('Could not read the audio file');
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not encode the audio file'));
    reader.readAsDataURL(blob);
  });
  const separator = dataUrl.indexOf(',');
  if (separator < 0) {
    throw new Error('Could not encode the audio file');
  }
  return dataUrl.slice(separator + 1);
}

export async function loadAudioInput(
  uri: string,
  name: string,
  mimeType: string,
): Promise<AudioInput> {
  const base64 = await readFileAsBase64(uri);
  return { base64, mimeType: mimeFor(name, mimeType) };
}
