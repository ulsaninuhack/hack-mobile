export type ContactResult = 'connected_ok' | 'connected_concern' | 'no_answer';
export type MealStatus = '양호' | '불량' | '심각' | null;
export type HygieneStatus = '양호' | '불량' | null;

export interface ContactOpsObservations {
  '관찰_6징후': {
    '우편물_고지서_적체': boolean;
    '악취_벌레': boolean;
    '쓰레기_술병': boolean;
    '인기척_없이_TV_불': boolean;
    '외출_없음': boolean;
    '연락_두절': boolean;
  };
  '식사상태': MealStatus;
  '위생상태': HygieneStatus;
  '공과금_2개월_이상_체납': boolean | null;
  '최근_건강_정신_괴로움': boolean | null;
  '관계망_유무': '있음' | '없음' | null;
  '연락_빈도': '주_1회_이상' | '주_1회_미만' | '없음' | null;
}

export interface ContactOpsCandidate {
  schema_version: 'contact-ops-observation-candidate/v1';
  synthetic: true;
  marker: '[합성]';
  case_id: string;
  surveyor_id: string;
  source_kind: 'audio';
  transcript: string;
  contact_result: ContactResult;
  observations: ContactOpsObservations;
  free_text: string;
  critic: {
    missing_fields: string[];
    contradictions: string[];
    low_confidence_fields: string[];
    warnings: string[];
  };
  stripped_server_owned_fields: [
    'contact_result.risk_score',
    'contact_result.visit_recommended',
  ];
  requires_user_confirmation: true;
  confirmed: false;
}

export interface CandidateResponse {
  synthetic: true;
  displayMarker: '[합성]';
  revision: number;
  candidate: ContactOpsCandidate;
}

export interface ConfirmResponse {
  synthetic: true;
  displayMarker: '[합성]';
  revision: number;
}

export const contactResultLabels: Record<ContactResult, string> = {
  connected_ok: '연락됨 · 특이사항 없음',
  connected_concern: '연락됨 · 확인할 내용 있음',
  no_answer: '연락 안 됨',
};
