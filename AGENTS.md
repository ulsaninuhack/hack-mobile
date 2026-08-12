# Agent guide

이 저장소는 이웃연결단 모바일 입력 클라이언트만 담당한다.

## 시작 전

1. `README.md`, `docs/VOICE_CONTRACT.md`, `docs/UI_UX_REVIEW_RUBRIC.md`를 읽는다.
2. 메인 저장소의 최신 `voice/schema/voice-output.schema.json`을 확인한다.
3. 서버 업로드 API가 실제로 병합됐는지 확인한다.
4. 변경 전 `git status --short`로 다른 작업을 보존한다.

## 허용 범위

- 녹음 권한, 동의, 녹음/파일 선택, 재생, 삭제
- 업로드 상태, 실패 재시도, 마스킹 결과 확인
- 고령 사용자를 위한 큰 터치 영역, 명확한 문구, 단순한 화면 흐름
- 합성 fixture와 실기기 테스트 하네스

## 금지 범위

- 모바일에서 OpenAI 직접 호출 또는 API 키 저장
- 트리아지, 규칙 그래프, 지도, 경로, 방문 승인 구현
- 고정 VoiceOutput 필드명·null 정책 변경
- 실명, 연락처, 주소 또는 실제 대상자 음성 fixture 커밋
- 원시 오디오, 원시 transcript, 파일 경로의 로그 출력
- 서버 API가 병합되기 전에 임의의 엔드포인트를 확정 계약처럼 구현

## 개발 규칙

- 기능은 독립 브랜치와 드래프트 PR에서 작업한다.
- 테스트를 먼저 작성하고 네트워크 없는 결정론적 fixture를 기본값으로 둔다.
- 라이브/실기기 테스트는 명시적 opt-in으로만 실행한다.
- 완료 보고에서 헤드리스 검증과 실기기 검증을 분리한다.
- 실제 기기에서 마이크와 접근성을 확인하기 전 음성 UX 완료를 주장하지 않는다.
- 모든 UI 변경은 `docs/UI_UX_REVIEW_RUBRIC.md`를 따른다.
- UI 문구를 바꾸기 전에 `npm run check:ui-copy`를 실행한다. 하드 금지 항목이 하나라도 검출되면 실패다.
- 첫 UI 마일스톤 PR에서 글자 크기, 48px 터치 타깃, 가로 넘침, 대비, axe, 아이콘 라벨, 비색상 상태표시 자동 검사를 추가한다.
- UI 마일스톤마다 Vercel Preview URL을 `docs/PROGRESS.md`와 `docs/HANDOFF.md`에 기록한다.
- 자동 게이트 뒤 Claude가 390×844와 1440×900을 독립 검토하고, Codex가 punch-list를 수정한 뒤 재검토해야 완료다.
