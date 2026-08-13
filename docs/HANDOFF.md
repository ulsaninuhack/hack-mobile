# Mobile handoff

## 현재 상태

- Expo SDK 57 앱, M4A 녹음·재생·삭제, 업로드, 결과 확인과 기록 확인 화면을 구현했다.
- 메인 브랜치 `agent/mobile-voice-upload`의 멀티파트 API와 필드를 맞췄다. 두 PR은 함께 검토해야 한다.
- 모바일은 OpenAI를 호출하지 않으며 VoiceOutput 정본은 메인 저장소의 `voice/schema/voice-output.schema.json`이다.
- UI 변경은 `docs/UI_UX_REVIEW_RUBRIC.md`를 따른다.
- 금지 문구 테스트와 CI 게이트가 구성되어 있다.

## UI 마일스톤 인수인계

각 UI 마일스톤에서 다음을 기록한다.

- Vercel Preview URL
- 자동 글자 크기·터치·가로 넘침·대비·axe 검사 결과
- Claude 390×844 스크린샷과 판정
- Claude 1440×900 스크린샷과 판정
- punch-list 및 수정 커밋

현재 화면은 기능 연결용 임시 UI다. Vercel Preview URL은 아직 없고 Claude의 390×844·1440×900 재설계/검토도 대기 중이므로 UI 완료로 인계하지 않는다. iOS·Android 실기기 마이크와 실제 M4A 업로드 역시 사람 검증이 남아 있다.
