import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import candidateFixture from './fixtures/contact-ops-candidate.json';

import { VoiceMemoScreen } from '../src/screens/VoiceMemoScreen';
import { colors, layout, typography } from '../src/styles/tokens';
import type { ContactOpsClient } from '../src/api/contactOpsClient';
import type {
  CandidateResponse,
  ConfirmResponse,
  ContactOpsCandidate,
} from '../src/domain/contactOps';
import type {
  ConfirmVoiceMemoInput,
  UploadVoiceMemoInput,
} from '../src/api/contactOpsClient';
import type { VoiceRecorderController } from '../src/recording/useVoiceMemoRecorder';

const CASE_ID = 'SYN-HH-2812551000-0001';
const candidate = candidateFixture as unknown as ContactOpsCandidate;

function recorder(overrides: Partial<VoiceRecorderController> = {}): VoiceRecorderController {
  return {
    phase: 'idle',
    durationMillis: 0,
    audioUri: null,
    start: jest.fn(async () => undefined),
    stop: jest.fn(async () => undefined),
    play: jest.fn(async () => undefined),
    discard: jest.fn(async () => undefined),
    ...overrides,
  };
}

function client(): jest.Mocked<ContactOpsClient> {
  return {
    getCaseRevision: jest.fn<Promise<number>, [string]>(async () => 2),
    uploadVoiceMemo: jest.fn<Promise<CandidateResponse>, [UploadVoiceMemoInput]>(async () => ({
      synthetic: true,
      displayMarker: '[합성]',
      revision: 2,
      candidate,
    })),
    confirmVoiceMemo: jest.fn<Promise<ConfirmResponse>, [ConfirmVoiceMemoInput]>(async () => ({
      synthetic: true,
      displayMarker: '[합성]',
      revision: 3,
    })),
  };
}

test('offers one large labelled recording action without a consent checkbox', async () => {
  const voiceRecorder = recorder();
  const view = await render(<VoiceMemoScreen caseId={CASE_ID} surveyorId="연결단원 001" recorder={voiceRecorder} client={client()} />);

  const start = await view.findByLabelText('녹음 시작');
  await act(async () => { fireEvent.press(start); });
  await waitFor(() => expect(voiceRecorder.start).toHaveBeenCalledTimes(1));
  expect(view.queryByText(/동의 확인|동의 체크/)).toBeNull();
});

test('uploads a stopped memo, shows the masked transcript, and records only after confirmation', async () => {
  const voiceRecorder = recorder({ phase: 'recorded', audioUri: 'file:///cache/memo.m4a' });
  const api = client();
  const view = await render(<VoiceMemoScreen caseId={CASE_ID} surveyorId="연결단원 001" recorder={voiceRecorder} client={api} />);

  await act(async () => { fireEvent.press(await view.findByLabelText('통화 결과 만들기')); });
  expect(await view.findByText(candidateFixture.transcript)).toBeTruthy();
  expect(view.getByText('연락됨 · 확인할 내용 있음')).toBeTruthy();
  expect(api.confirmVoiceMemo).not.toHaveBeenCalled();
  expect(voiceRecorder.discard).toHaveBeenCalledTimes(1);

  await act(async () => { fireEvent.press(view.getByLabelText('확인한 결과 기록')); });
  await waitFor(() => expect(api.confirmVoiceMemo).toHaveBeenCalledTimes(1));
  expect(await view.findByText('통화 결과가 기록되었습니다.')).toBeTruthy();
});

test('supports replay and deletion', async () => {
  const voiceRecorder = recorder({
    phase: 'recorded',
    audioUri: 'file:///cache/memo.m4a',
    play: jest.fn(async () => undefined),
    discard: jest.fn(async () => undefined),
  });
  const first = await render(<VoiceMemoScreen caseId={CASE_ID} surveyorId="연결단원 001" recorder={voiceRecorder} client={client()} />);

  await act(async () => { fireEvent.press(await first.findByLabelText('녹음 다시 듣기')); });
  await act(async () => { fireEvent.press(first.getByLabelText('녹음 삭제')); });
  await waitFor(() => expect(voiceRecorder.play).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(voiceRecorder.discard).toHaveBeenCalledTimes(1));
});

test('gives an actionable microphone permission error', async () => {
  const deniedRecorder = recorder({ start: jest.fn(async () => { throw new Error('permission denied raw'); }) });
  const second = await render(<VoiceMemoScreen caseId={CASE_ID} surveyorId="연결단원 001" recorder={deniedRecorder} client={client()} />);
  await act(async () => { fireEvent.press(await second.findByLabelText('녹음 시작')); });
  expect(await second.findByText('마이크 권한을 허용한 뒤 다시 시도하세요.')).toBeTruthy();
});

test('keeps the objective elderly-user sizing gates in code', () => {
  expect(typography.body).toBeGreaterThanOrEqual(18);
  expect(typography.control).toBeGreaterThanOrEqual(18);
  expect(layout.touchTarget).toBeGreaterThanOrEqual(48);
  expect(layout.horizontalPadding).toBeGreaterThanOrEqual(20);
});

function luminance(hex: string): number {
  const channels = hex.slice(1).match(/.{2}/g)?.map((channel) => Number.parseInt(channel, 16) / 255) ?? [];
  const [red = 0, green = 0, blue = 0] = channels.map((value) => (
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  ));
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(foreground: string, background: string): number {
  const values = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return ((values[0] ?? 0) + 0.05) / ((values[1] ?? 0) + 0.05);
}

test('keeps body and primary-action color pairs above WCAG AA', () => {
  expect(contrast(colors.text, colors.surface)).toBeGreaterThanOrEqual(7);
  expect(contrast(colors.primaryText, colors.primary)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.danger, colors.dangerSurface)).toBeGreaterThanOrEqual(4.5);
});
