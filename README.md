# 이웃연결단 모바일

고령 연결단원이 통화 후 음성 메모를 간단히 남기고, 마스킹된 전사와 구조화 결과를 확인하기 위한 모바일 클라이언트 저장소다.

## 현재 상태

- 저장소와 모바일/서버 책임 경계만 초기화되어 있다.
- 앱 프레임워크와 화면은 아직 구현하지 않았다.
- 서버의 모바일 오디오 업로드 API도 아직 확정·구현되지 않았다.
- 기존 파일 기반 음성 파이프라인은 [`ulsaninuhack/hack/voice`](https://github.com/ulsaninuhack/hack/tree/main/voice)에 있다.

## 책임 경계

모바일이 담당한다.

- 녹음 권한과 통화 전사 동의 안내
- WAV/MP3 녹음 또는 파일 선택
- 합성 `surveyor_id`와 오디오 업로드
- 서버가 반환한 마스킹 `transcript`, `evidence`, 관찰 결과 확인
- 실패 상태 표시와 안전한 재시도
- 실기기 접근성 및 마이크 검증

모바일이 담당하지 않는다.

- OpenAI 직접 호출 또는 API 키 보관
- 음성 전사, PII 마스킹, 고정 JSON 생성
- 트리아지 점수 계산, 규칙 그래프, 방문 확정
- 지도, 경로, 배치 최적화
- 실명, 연락처, 주소 생성 또는 저장

## 예정 연결 구조

```text
모바일 녹음/파일
  -> 메인 서버의 업로드 API (아직 미구현)
  -> 서버의 voice 3b 전사 및 마스킹
  -> 기존 voice 3a 구조화
  -> 고정 VoiceOutput JSON
  -> 모바일 확인 화면
```

서버 API가 병합되기 전에는 임의 경로나 요청 필드를 운영 계약으로 간주하지 않는다. 모바일은 OpenAI에 직접 연결하지 않는다.

## 계약 정본

출력 JSON의 유일한 정본은 메인 저장소의 [`voice-output.schema.json`](https://github.com/ulsaninuhack/hack/blob/main/voice/schema/voice-output.schema.json)이다. 모바일 타입은 이 스키마에서 생성하며, 필드명이나 null 정책을 독자적으로 변경하지 않는다.

세부 경계와 다음 구현 순서는 [`docs/VOICE_CONTRACT.md`](docs/VOICE_CONTRACT.md)를 따른다.

모든 UI 변경은 [`docs/UI_UX_REVIEW_RUBRIC.md`](docs/UI_UX_REVIEW_RUBRIC.md)를 따라야 한다. 하드 금지 문구는 `npm run check:ui-copy`와 GitHub Actions로 검사하며, UI 마일스톤의 Preview URL과 Claude 독립 리뷰 상태는 [`docs/PROGRESS.md`](docs/PROGRESS.md)에 기록한다.

## 다음 구현 순서

1. Expo 기반 React Native 프로젝트 초기화 및 접근성 기본값 설정
2. 녹음 권한·동의·녹음·재생·삭제 화면
3. 고정 JSON fixture를 사용하는 완전 오프라인 UI 테스트
4. 메인 저장소에 업로드 API가 병합된 뒤 네트워크 어댑터 연결
5. 합성 음성으로 Android/iOS 실기기 마이크·전화 음질·소음 검증

실기기 검증 전에는 음성 입력이 완료됐다고 선언하지 않는다.

## 개인정보와 비밀정보

- 통화 전사는 명시적 동의가 있는 경우에만 사용한다.
- 데모 데이터는 `연결단원 001`, `CASE-0412` 형태의 합성 ID만 사용한다.
- 원시 오디오와 마스킹 전 transcript를 디버그 로그, 분석 SDK, fixture에 남기지 않는다.
- `.env`와 플랫폼별 비밀정보는 커밋하지 않는다.
- 모바일 번들에는 OpenAI 키를 넣지 않는다.
