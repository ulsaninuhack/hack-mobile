import candidateFixture from './fixtures/contact-ops-candidate.json';

import { createContactOpsClient } from '../src/api/contactOpsClient';
import type { ContactOpsCandidate } from '../src/domain/contactOps';

const CASE_ID = 'SYN-HH-2812551000-0001';
const SESSION_ID = 'mobile-voice-session-0001';
const candidate = candidateFixture as unknown as ContactOpsCandidate;

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ apiVersion: 'v1', ...(status < 400 ? { data } : { error: data }) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('uploads M4A with the fixed server fields and never sends an API key', async () => {
  const calls: Array<[RequestInfo | URL, RequestInit | undefined]> = [];
  const fetcher: typeof fetch = async (input, init) => {
    calls.push([input, init]);
    return jsonResponse({ synthetic: true, displayMarker: '[합성]', revision: 2, candidate });
  };
  const client = createContactOpsClient({
    baseUrl: 'https://api.example.test', sessionId: SESSION_ID, fetcher,
  });

  const result = await client.uploadVoiceMemo({
    caseId: CASE_ID,
    expectedRevision: 2,
    contactDate: '2026-08-13',
    surveyorId: '연결단원 001',
    audioUri: 'file:///cache/memo.m4a',
  });

  expect(result.candidate).toEqual(candidate);
  expect(String(calls[0]?.[0])).toBe(`https://api.example.test/api/v1/contact-ops/cases/${CASE_ID}/ai-observations/audio`);
  const request = calls[0]?.[1];
  expect(request?.method).toBe('POST');
  expect(request?.headers).toEqual({ 'X-Demo-Session-ID': SESSION_ID });
  expect(JSON.stringify(request)).not.toContain('OPENAI');
  expect(JSON.stringify(request)).not.toContain('sk-');
  const form = request?.body as FormData;
  expect(form.get('expected_revision')).toBe('2');
  expect(form.get('contact_date')).toBe('2026-08-13');
  expect(form.get('surveyor_id')).toBe('연결단원 001');
  expect(form.get('consent_basis')).toBe('verbal_in_recording');
});

test('loads the current revision and confirms only the reviewed candidate', async () => {
  const requests: Array<[string, RequestInit | undefined]> = [];
  const fetcher: typeof fetch = async (input, init) => {
    requests.push([String(input), init]);
    if (!init?.method) return jsonResponse({ revision: 7 });
    return jsonResponse({ synthetic: true, displayMarker: '[합성]', revision: 8 });
  };
  const client = createContactOpsClient({
    baseUrl: 'https://api.example.test/', sessionId: SESSION_ID, fetcher,
  });

  await expect(client.getCaseRevision(CASE_ID)).resolves.toBe(7);
  await expect(client.confirmVoiceMemo({
    caseId: CASE_ID,
    expectedRevision: 7,
    contactDate: '2026-08-13',
    candidate,
  })).resolves.toMatchObject({ revision: 8 });

  expect(JSON.parse(String(requests[1]?.[1]?.body))).toEqual({
    mode: 'confirm',
    expected_revision: 7,
    contact_date: '2026-08-13',
    confirmed: true,
    candidate,
  });
});

test('turns server and network failures into actionable messages without leaking response bodies', async () => {
  const serverClient = createContactOpsClient({
    baseUrl: 'https://api.example.test',
    sessionId: SESSION_ID,
    fetcher: async () => jsonResponse({ code: 'STATE_CONFLICT', message: 'private response detail' }, 409),
  });
  await expect(serverClient.getCaseRevision(CASE_ID)).rejects.toThrow('대상 정보를 새로 불러온 뒤 다시 시도하세요.');

  const networkClient = createContactOpsClient({
    baseUrl: 'https://api.example.test',
    sessionId: SESSION_ID,
    fetcher: async () => { throw new Error('raw network secret'); },
  });
  await expect(networkClient.getCaseRevision(CASE_ID)).rejects.toThrow('네트워크 연결을 확인한 뒤 다시 시도하세요.');
});

test('rejects malformed local identifiers and audio references before network I/O', async () => {
  expect(() => createContactOpsClient({
    baseUrl: 'not a URL',
    sessionId: SESSION_ID,
  })).toThrow('앱의 서버 주소를 확인하세요.');
  expect(() => createContactOpsClient({
    baseUrl: 'https://api.example.test',
    sessionId: 'short',
  })).toThrow('앱 세션을 다시 시작하세요.');

  const fetcher = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>(
    async () => jsonResponse({}),
  );
  const client = createContactOpsClient({
    baseUrl: 'https://api.example.test', sessionId: SESSION_ID, fetcher,
  });
  await expect(client.getCaseRevision('CASE-0412')).rejects.toThrow('합성 대상 ID를 확인하세요.');
  await expect(client.uploadVoiceMemo({
    caseId: CASE_ID,
    expectedRevision: 0,
    contactDate: '2026-08-13',
    surveyorId: '연결단원 001',
    audioUri: '/private/raw.m4a',
  })).rejects.toThrow('녹음 파일을 찾을 수 없습니다. 다시 녹음하세요.');
  expect(fetcher).not.toHaveBeenCalled();
});
