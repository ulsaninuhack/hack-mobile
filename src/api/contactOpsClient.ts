import type {
  CandidateResponse,
  ConfirmResponse,
  ContactOpsCandidate,
} from '../domain/contactOps';

const CASE_ID_PATTERN = /^SYN-HH-[0-9]{10}-[0-9]{4}$/;
const SURVEYOR_ID_PATTERN = /^연결단원 [0-9]{3}$/;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

interface ApiEnvelope<T> {
  apiVersion: 'v1';
  data: T;
}

export interface UploadVoiceMemoInput {
  caseId: string;
  expectedRevision: number;
  contactDate: string;
  surveyorId: string;
  audioUri: string;
}

export interface ConfirmVoiceMemoInput {
  caseId: string;
  expectedRevision: number;
  contactDate: string;
  candidate: ContactOpsCandidate;
}

export interface ContactOpsClient {
  getCaseRevision(caseId: string): Promise<number>;
  uploadVoiceMemo(input: UploadVoiceMemoInput): Promise<CandidateResponse>;
  confirmVoiceMemo(input: ConfirmVoiceMemoInput): Promise<ConfirmResponse>;
}

export class ContactOpsClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContactOpsClientError';
  }
}

interface ClientOptions {
  baseUrl: string;
  sessionId: string;
  fetcher?: typeof fetch;
}

function assertCaseId(caseId: string): void {
  if (!CASE_ID_PATTERN.test(caseId)) throw new ContactOpsClientError('합성 대상 ID를 확인하세요.');
}

function assertRevision(revision: number): void {
  if (!Number.isSafeInteger(revision) || revision < 0) {
    throw new ContactOpsClientError('대상 정보를 새로 불러온 뒤 다시 시도하세요.');
  }
}

function assertDate(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ContactOpsClientError('연락 날짜를 확인하세요.');
  }
}

function assertCandidate(value: unknown, caseId: string): asserts value is ContactOpsCandidate {
  const candidate = value as Partial<ContactOpsCandidate> | null;
  if (!candidate
      || candidate.schema_version !== 'contact-ops-observation-candidate/v1'
      || candidate.synthetic !== true
      || candidate.marker !== '[합성]'
      || candidate.case_id !== caseId
      || candidate.source_kind !== 'audio'
      || typeof candidate.transcript !== 'string'
      || candidate.transcript.trim() === ''
      || !candidate.observations
      || candidate.requires_user_confirmation !== true
      || candidate.confirmed !== false) {
    throw new ContactOpsClientError('서버 응답 형식을 확인할 수 없습니다. 다시 시도하세요.');
  }
}

function safeBaseUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ContactOpsClientError('앱의 서버 주소를 확인하세요.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password
      || parsed.search || parsed.hash) {
    throw new ContactOpsClientError('앱의 서버 주소를 확인하세요.');
  }
  return parsed.toString().replace(/\/$/, '');
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    if (response.status === 409) {
      throw new ContactOpsClientError('대상 정보를 새로 불러온 뒤 다시 시도하세요.');
    }
    if (response.status === 413) {
      throw new ContactOpsClientError('녹음이 너무 깁니다. 짧게 다시 녹음하세요.');
    }
    if (response.status === 415) {
      throw new ContactOpsClientError('녹음 파일을 읽을 수 없습니다. 다시 녹음하세요.');
    }
    throw new ContactOpsClientError('서버가 요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.');
  }
  let envelope: ApiEnvelope<T>;
  try {
    envelope = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new ContactOpsClientError('서버 응답 형식을 확인할 수 없습니다. 다시 시도하세요.');
  }
  if (envelope?.apiVersion !== 'v1' || !Object.hasOwn(envelope, 'data')) {
    throw new ContactOpsClientError('서버 응답 형식을 확인할 수 없습니다. 다시 시도하세요.');
  }
  return envelope.data;
}

function audioPart(uri: string): { uri: string; name: string; type: string } {
  if (!/^(?:file|content):\/\//.test(uri)) {
    throw new ContactOpsClientError('녹음 파일을 찾을 수 없습니다. 다시 녹음하세요.');
  }
  return { uri, name: 'contact-memo.m4a', type: 'audio/mp4' };
}

export function createContactOpsClient({ baseUrl, sessionId, fetcher = fetch }: ClientOptions): ContactOpsClient {
  const root = safeBaseUrl(baseUrl);
  if (!SESSION_ID_PATTERN.test(sessionId)) {
    throw new ContactOpsClientError('앱 세션을 다시 시작하세요.');
  }
  const headers = { 'X-Demo-Session-ID': sessionId };

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetcher(`${root}${path}`, init);
    } catch {
      throw new ContactOpsClientError('네트워크 연결을 확인한 뒤 다시 시도하세요.');
    }
    return parseResponse<T>(response);
  }

  const client: ContactOpsClient = {
    async getCaseRevision(caseId: string) {
      assertCaseId(caseId);
      const data = await request<{ revision: number }>(
        `/api/v1/contact-ops/cases/${caseId}`,
        { headers },
      );
      assertRevision(data.revision);
      return data.revision;
    },

    async uploadVoiceMemo(input: UploadVoiceMemoInput) {
      assertCaseId(input.caseId);
      assertRevision(input.expectedRevision);
      assertDate(input.contactDate);
      if (!SURVEYOR_ID_PATTERN.test(input.surveyorId)) {
        throw new ContactOpsClientError('연결단원 ID를 확인하세요.');
      }
      const form = new FormData();
      form.append('expected_revision', String(input.expectedRevision));
      form.append('contact_date', input.contactDate);
      form.append('surveyor_id', input.surveyorId);
      form.append('consent_basis', 'verbal_in_recording');
      form.append('audio', audioPart(input.audioUri) as unknown as Blob);
      const data = await request<CandidateResponse>(
        `/api/v1/contact-ops/cases/${input.caseId}/ai-observations/audio`,
        { method: 'POST', headers, body: form },
      );
      assertRevision(data.revision);
      assertCandidate(data.candidate, input.caseId);
      return data;
    },

    async confirmVoiceMemo(input: ConfirmVoiceMemoInput) {
      assertCaseId(input.caseId);
      assertRevision(input.expectedRevision);
      assertDate(input.contactDate);
      assertCandidate(input.candidate, input.caseId);
      const data = await request<ConfirmResponse>(
        `/api/v1/contact-ops/cases/${input.caseId}/ai-observations`,
        {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'confirm',
            expected_revision: input.expectedRevision,
            contact_date: input.contactDate,
            confirmed: true,
            candidate: input.candidate,
          }),
        },
      );
      assertRevision(data.revision);
      return data;
    },
  };
  return Object.freeze(client);
}
