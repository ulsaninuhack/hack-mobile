# Voice contract boundary

## Canonical source

모바일이 소비하는 VoiceOutput 스키마의 정본은 다음 파일이다.

- Repository: [`ulsaninuhack/hack`](https://github.com/ulsaninuhack/hack)
- Schema: [`voice/schema/voice-output.schema.json`](https://github.com/ulsaninuhack/hack/blob/main/voice/schema/voice-output.schema.json)

모바일 저장소에는 스키마를 손으로 복제하지 않는다. 앱 초기화 단계에서 생성 타입과 계약 fixture를 추가하고, 정본 스키마와의 불일치를 CI에서 검출한다.

## Stable response fields

최상위 키는 다음 이름을 그대로 사용한다.

- `intent`
- `surveyor_id`
- `case_id`
- `transcript`
- `condition`
- `contact_result`

`contact_result.observation`은 다음 키를 그대로 사용한다.

- `mail_piled`
- `odor_bugs`
- `trash_bottles`
- `tv_light_on`
- `no_outing`
- `no_contact`
- `meal_status`
- `hygiene`

모바일은 `risk_score`나 `visit_recommended`를 계산·변경하거나 방문 승인으로 표현하지 않는다.

## Transport status

모바일 오디오 업로드 API는 아직 메인 저장소에 구현되지 않았다. 다음 형태는 설계 후보일 뿐 현재 계약이 아니다.

```text
POST /api/voice/records
multipart/form-data
  audio
  surveyor_id
  consent_confirmed
```

메인 저장소 PR에서 실제 경로, 인증, 업로드 제한, 오류 응답, 보존 정책이 확정된 뒤 모바일 네트워크 계층을 구현한다.

## Test gates

- 네트워크 없는 fixture 기반 화면 테스트
- 마스킹된 transcript만 렌더링되는지 검사
- API 키와 원시 PII 패턴 정적 검사
- 업로드 취소·실패·재시도 상태 테스트
- 실제 기기 마이크 권한 거부/허용 테스트
- 동의를 받은 합성 오디오로 사람 검증

헤드리스 테스트는 실제 한국어 노인 음성, 전화 음질, 사투리, 소음 전사 정확도를 증명하지 못한다.
