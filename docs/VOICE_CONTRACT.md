# Voice contract boundary

## 정본과 모바일 DTO

음성 구조화 결과의 정본은 메인 저장소의 [`voice/schema/voice-output.schema.json`](https://github.com/ulsaninuhack/hack/blob/main/voice/schema/voice-output.schema.json)이다. 모바일은 이 내부 VoiceOutput을 생성하거나 수정하지 않는다.

모바일은 서버가 VoiceOutput을 검증하고 영문 관찰 키를 ContactOps 한글 DTO로 매핑한 `contact-ops-observation-candidate/v1`만 소비한다. 후보는 `confirmed: false`와 `requires_user_confirmation: true`로 고정된다. 서버 소유인 `risk_score`와 `visit_recommended`는 후보에서 제거된다.

## 업로드 계약

```text
POST /api/v1/contact-ops/cases/:caseId/ai-observations/audio
X-Demo-Session-ID: 16~128자의 합성 데모 세션 ID
Content-Type: multipart/form-data

audio: iOS/Android M4A 파일
expected_revision: 0 이상의 정수
contact_date: YYYY-MM-DD
surveyor_id: 연결단원 001 형식
consent_basis: verbal_in_recording 고정값
```

서버는 M4A/WAV/MP3만 허용하고 25MB, MIME, 확장자, 파일 시그니처를 확인한다. 파일은 사용자 파일명을 쓰지 않고 난수명으로 저장되며 후보 생성 성공·실패 뒤 삭제된다. 원시 전사와 오디오 경로는 응답과 로그에 포함되지 않는다.

`consent_basis`는 별도 체크 화면이 아니라 녹음 안에서 안내하는 운영 흐름을 표시하는 전송 필드다. 앱은 이를 고정 전송하며 동의 여부를 추론하지 않는다.

## 확인 계약

업로드 응답의 마스킹된 `transcript`, 연락 결과, 관찰 내용과 Critic 경고를 사용자가 확인한 뒤에만 다음 요청을 보낸다.

```text
POST /api/v1/contact-ops/cases/:caseId/ai-observations
Content-Type: application/json

mode: confirm
expected_revision: 업로드 응답 revision
contact_date: YYYY-MM-DD
confirmed: true
candidate: 업로드 응답 후보 그대로
```

서버는 후보의 정확한 키를 다시 검사하고 기존 결정론 규칙에 관찰값만 전달한다. 모바일은 점수, 방문 승인, 이관 또는 경로 데이터를 추가할 수 없다.

## 테스트 경계

- fixture 기반 녹음 상태·업로드·확인 화면 테스트
- 네트워크 요청 필드와 API 키 비포함 검사
- Expo 권한·녹음·재생·삭제 포트 모킹 테스트
- 80% 이상 커버리지, TypeScript, UI 문구, 웹 export 게이트
- 실제 기기 마이크·M4A와 실 서버 연결은 수동 검증

헤드리스 테스트는 실제 한국어 노인 음성, 전화 음질, 사투리, 소음 전사 정확도를 증명하지 못한다.
