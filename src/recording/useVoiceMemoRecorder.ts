import { useCallback, useMemo, useState } from 'react';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { File } from 'expo-file-system';

export type RecorderPhase = 'idle' | 'recording' | 'recorded';

export interface VoiceRecorderController {
  phase: RecorderPhase;
  durationMillis: number;
  audioUri: string | null;
  start(): Promise<void>;
  stop(): Promise<void>;
  play(): Promise<void>;
  discard(): Promise<void>;
}

export function useVoiceMemoRecorder(): VoiceRecorderController {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [stoppedUri, setStoppedUri] = useState<string | null>(null);
  const audioUri = stoppedUri ?? (!recorderState.isRecording ? recorderState.url : null);
  const player = useAudioPlayer(audioUri);

  const start = useCallback(async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) throw new Error('MICROPHONE_PERMISSION_REQUIRED');
    setStoppedUri(null);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: 120 });
  }, [recorder]);

  const stop = useCallback(async () => {
    await recorder.stop();
    const uri = recorder.uri ?? recorder.getStatus().url;
    if (!uri) throw new Error('RECORDING_FILE_UNAVAILABLE');
    setStoppedUri(uri);
    await setAudioModeAsync({ allowsRecording: false });
  }, [recorder]);

  const play = useCallback(async () => {
    if (!audioUri) throw new Error('RECORDING_FILE_UNAVAILABLE');
    await player.seekTo(0);
    player.play();
  }, [audioUri, player]);

  const discard = useCallback(async () => {
    if (audioUri) {
      player.pause();
      const file = new File(audioUri);
      if (file.exists) file.delete();
    }
    setStoppedUri(null);
  }, [audioUri, player]);

  return useMemo(() => ({
    phase: recorderState.isRecording ? 'recording' : audioUri ? 'recorded' : 'idle',
    durationMillis: recorderState.durationMillis,
    audioUri,
    start,
    stop,
    play,
    discard,
  }), [audioUri, discard, play, recorderState.durationMillis, recorderState.isRecording, start, stop]);
}
