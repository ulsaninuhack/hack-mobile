import { useEffect } from 'react';
import { act, render } from '@testing-library/react-native';

import type { VoiceRecorderController } from '../src/recording/useVoiceMemoRecorder';

const mockRecorderState = {
  canRecord: true,
  isRecording: false,
  durationMillis: 0,
  mediaServicesDidReset: false,
  url: null as string | null,
};
const mockRecorder = {
  uri: null as string | null,
  prepareToRecordAsync: jest.fn(async () => undefined),
  record: jest.fn(),
  stop: jest.fn(async () => undefined),
  getStatus: jest.fn(() => mockRecorderState),
};
const mockPlayer = {
  seekTo: jest.fn(async () => undefined),
  play: jest.fn(),
  pause: jest.fn(),
};
const mockRequestPermission = jest.fn(async () => ({ granted: true }));
const mockSetAudioMode = jest.fn(async () => undefined);
const mockFileDelete = jest.fn();

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: { extension: '.m4a' } },
  requestRecordingPermissionsAsync: mockRequestPermission,
  setAudioModeAsync: mockSetAudioMode,
  useAudioRecorder: () => mockRecorder,
  useAudioRecorderState: () => mockRecorderState,
  useAudioPlayer: () => mockPlayer,
}));

jest.mock('expo-file-system', () => ({
  File: class MockFile {
    exists = true;
    delete = mockFileDelete;
  },
}));

const { useVoiceMemoRecorder } = jest.requireActual('../src/recording/useVoiceMemoRecorder') as typeof import('../src/recording/useVoiceMemoRecorder');

function Probe({ onValue }: { onValue(value: VoiceRecorderController): void }) {
  const value = useVoiceMemoRecorder();
  useEffect(() => onValue(value), [onValue, value]);
  return null;
}

beforeEach(() => {
  mockRecorderState.isRecording = false;
  mockRecorderState.durationMillis = 0;
  mockRecorderState.url = null;
  mockRecorder.uri = null;
  mockRecorder.prepareToRecordAsync.mockClear();
  mockRecorder.record.mockClear();
  mockRecorder.stop.mockClear();
  mockRecorder.getStatus.mockClear();
  mockPlayer.seekTo.mockClear();
  mockPlayer.play.mockClear();
  mockPlayer.pause.mockClear();
  mockRequestPermission.mockReset();
  mockRequestPermission.mockResolvedValue({ granted: true });
  mockSetAudioMode.mockClear();
  mockFileDelete.mockClear();
});

test('binds permission, two-minute M4A recording, stop, replay, and deletion to Expo', async () => {
  const latest: { current?: VoiceRecorderController } = {};
  const onValue = (value: VoiceRecorderController) => { latest.current = value; };
  const controller = () => {
    if (!latest.current) throw new Error('controller was not rendered');
    return latest.current;
  };
  const view = await render(<Probe onValue={onValue} />);

  expect(controller().phase).toBe('idle');
  await act(async () => { await controller().start(); });
  expect(mockRequestPermission).toHaveBeenCalledTimes(1);
  expect(mockSetAudioMode).toHaveBeenCalledWith({ allowsRecording: true, playsInSilentMode: true });
  expect(mockRecorder.prepareToRecordAsync).toHaveBeenCalledTimes(1);
  expect(mockRecorder.record).toHaveBeenCalledWith({ forDuration: 120 });

  mockRecorderState.isRecording = true;
  mockRecorderState.durationMillis = 3_000;
  await view.rerender(<Probe onValue={onValue} />);
  expect(controller().phase).toBe('recording');
  expect(controller().durationMillis).toBe(3_000);

  mockRecorderState.isRecording = false;
  mockRecorder.uri = 'file:///cache/memo.m4a';
  await act(async () => { await controller().stop(); });
  expect(controller().audioUri).toBe('file:///cache/memo.m4a');
  expect(mockSetAudioMode).toHaveBeenLastCalledWith({ allowsRecording: false });

  await act(async () => { await controller().play(); });
  expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);

  await act(async () => { await controller().discard(); });
  expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  expect(mockFileDelete).toHaveBeenCalledTimes(1);
  expect(controller().phase).toBe('idle');
});

test('fails closed when microphone permission or a recorded file is unavailable', async () => {
  const latest: { current?: VoiceRecorderController } = {};
  const view = await render(<Probe onValue={(value) => { latest.current = value; }} />);
  if (!latest.current) throw new Error('controller was not rendered');
  const controller = latest.current;
  mockRequestPermission.mockResolvedValueOnce({ granted: false });
  await expect(controller.start()).rejects.toThrow('MICROPHONE_PERMISSION_REQUIRED');
  await expect(controller.play()).rejects.toThrow('RECORDING_FILE_UNAVAILABLE');

  mockRecorder.getStatus.mockReturnValueOnce({ ...mockRecorderState, url: null });
  await expect(controller.stop()).rejects.toThrow('RECORDING_FILE_UNAVAILABLE');
  await view.unmount();
});
