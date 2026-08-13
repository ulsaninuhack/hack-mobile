# 이웃연결단 모바일

고령 연결단원이 통화 직후 음성 메모를 남기고, 서버가 반환한 마스킹 전사와 관찰 후보를 확인한 뒤 연락 결과로 기록하는 Expo 앱이다. 모든 화면 데이터는 `[합성]` ID만 사용한다.

## 구현 상태

- Expo SDK 57 / React Native 기반 iOS·Android 앱
- 마이크 권한 요청, 최대 2분 M4A 녹음, 다시 듣기, 삭제
- 메인 서버의 멀티파트 업로드 API 호출
- 마스킹된 전사, 연락 결과, 관찰 내용, Critic 확인사항 표시
- 사용자가 `확인한 결과 기록`을 눌러야 기존 ContactOps 규칙에 반영되는 2단계 흐름
- 네트워크 없는 fixture 테스트와 80% 이상 커버리지 게이트

Realtime/WebRTC인 3c는 구현하지 않았다. 현재 앱은 파일 녹음 후 업로드하는 3b 클라이언트다.

## 실행

Node.js 24가 필요하다.

```bash
cp .env.example .env
npm ci
npm run verify
npm start
```

`EXPO_PUBLIC_API_BASE_URL`에는 메인 서버 주소만 넣는다. 실제 기기에서는 `127.0.0.1`이 개발 컴퓨터가 아니므로 같은 네트워크의 개발 컴퓨터 주소나 배포된 HTTPS 주소를 사용한다. OpenAI 키는 모바일 `.env`나 번들에 넣지 않는다.

## 연결 구조

```text
iOS/Android M4A 녹음
  -> POST /api/v1/contact-ops/cases/:caseId/ai-observations/audio
  -> 서버 임시 파일 검증 및 전사
  -> 즉시 PII 마스킹
  -> 기존 voice 3a 고정 JSON 검증
  -> ContactOps 확인 후보
  -> 모바일 내용 확인
  -> POST .../ai-observations confirmed=true
  -> 기존 결정론 규칙
```

별도 전사 동의 체크 화면은 두지 않는다. 조사원이 녹음 안에서 안내하는 운영 흐름을 따르며, 앱은 서버 계약의 `consent_basis=verbal_in_recording`만 고정 전송한다. 이 값은 녹음 내용을 판별하거나 동의를 대신하지 않는다.

## 책임 경계

모바일은 녹음·재생·삭제, 업로드, 마스킹된 결과 확인, 명시적 기록 확인만 담당한다. 전사, PII 마스킹, 고정 VoiceOutput 생성, 점수 계산, 규칙 그래프, 방문 승인, 지도, 경로, 배치는 메인 서버 소관이다.

앱이 소비하는 ContactOps 후보는 서버가 내부 VoiceOutput을 검증한 뒤 만든 확인 전용 DTO다. `risk_score`, `visit_recommended`, 방문 승인과 이관 상태는 모바일이 보내거나 계산하지 않는다.

## 검증 한계

`npm run verify`는 네트워크 어댑터, Expo 녹음 배선, fixture 화면 흐름, 타입, 커버리지, 문구 불변식, 웹 번들을 검증한다. 웹 번들은 UI 프리뷰용이며 웹 녹음 업로드는 지원 범위가 아니다.

다음 항목은 사람이 iOS·Android 실기기에서 확인해야 한다.

- 실제 마이크 권한 허용·거부와 M4A 파일 생성
- 한국어 노인 음성, 전화 음질, 사투리, 소음의 전사 정확도
- 실 API 키·네트워크·계정 한도를 포함한 서버 연동
- 390×844 접근성 및 Claude UI 리뷰

실기기 검증 전에는 음성 입력이 완전히 검증됐다고 선언하지 않는다.
