import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ContactOpsClientError,
  type ContactOpsClient,
} from '../api/contactOpsClient';
import {
  contactResultLabels,
  type ContactOpsCandidate,
} from '../domain/contactOps';
import type { VoiceRecorderController } from '../recording/useVoiceMemoRecorder';
import { colors, layout, typography } from '../styles/tokens';

interface VoiceMemoScreenProps {
  caseId: string;
  surveyorId: string;
  recorder: VoiceRecorderController;
  client: ContactOpsClient;
}

function localDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function durationLabel(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function safeClientMessage(error: unknown, fallback: string): string {
  return error instanceof ContactOpsClientError ? error.message : fallback;
}

function ActionButton({
  label,
  onPress,
  disabled = false,
  tone = 'primary',
}: {
  label: string;
  onPress(): void;
  disabled?: boolean;
  tone?: 'primary' | 'secondary' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        tone === 'primary' ? styles.actionPrimary : styles.actionSecondary,
        tone === 'danger' && styles.actionDanger,
        pressed && styles.actionPressed,
        disabled && styles.actionDisabled,
      ]}
    >
      <Text style={tone === 'primary' ? styles.actionPrimaryText : styles.actionSecondaryText}>
        {label}
      </Text>
    </Pressable>
  );
}

function CandidateReview({ candidate }: { candidate: ContactOpsCandidate }) {
  const signs = Object.entries(candidate.observations.관찰_6징후)
    .filter(([, present]) => present)
    .map(([name]) => name.replaceAll('_', ' '));
  return (
    <View style={styles.review}>
      <Text style={styles.sectionTitle}>전사 내용 확인</Text>
      <Text style={styles.transcript}>{candidate.transcript}</Text>

      <Text style={styles.sectionTitle}>연락 결과</Text>
      <Text style={styles.resultLabel}>{contactResultLabels[candidate.contact_result]}</Text>

      <Text style={styles.sectionTitle}>말한 관찰 내용</Text>
      <Text style={styles.bodyText}>
        {signs.length > 0 ? signs.join(' · ') : '말한 관찰 징후 없음'}
      </Text>
      <Text style={styles.bodyText}>식사 상태 · {candidate.observations.식사상태 ?? '언급 없음'}</Text>
      <Text style={styles.bodyText}>위생 상태 · {candidate.observations.위생상태 ?? '언급 없음'}</Text>
      {candidate.free_text ? <Text style={styles.bodyText}>특이사항 · {candidate.free_text}</Text> : null}

      {candidate.critic.contradictions.length > 0 ? (
        <View style={styles.warningBox}>
          <Text style={styles.warningTitle}>다시 확인할 내용</Text>
          {candidate.critic.contradictions.map((item) => (
            <Text key={item} style={styles.warningText}>• {item}</Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function VoiceMemoScreen({ caseId, surveyorId, recorder, client }: VoiceMemoScreenProps) {
  const [revision, setRevision] = useState<number | null>(null);
  const [candidate, setCandidate] = useState<ContactOpsCandidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    client.getCaseRevision(caseId)
      .then((value) => { if (active) setRevision(value); })
      .catch((error: unknown) => {
        if (active) setErrorMessage(safeClientMessage(error, '대상 정보를 불러오지 못했습니다. 다시 시도하세요.'));
      });
    return () => { active = false; };
  }, [caseId, client]);

  const runRecorderAction = async (action: () => Promise<void>, fallback: string) => {
    setErrorMessage(null);
    try {
      await action();
    } catch {
      setErrorMessage(fallback);
    }
  };

  const upload = async () => {
    if (!recorder.audioUri || revision === null) {
      setErrorMessage('대상 정보를 불러온 뒤 다시 시도하세요.');
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      const response = await client.uploadVoiceMemo({
        caseId,
        expectedRevision: revision,
        contactDate: localDate(),
        surveyorId,
        audioUri: recorder.audioUri,
      });
      setRevision(response.revision);
      setCandidate(response.candidate);
      try {
        await recorder.discard();
      } catch {
        setErrorMessage('전사에 사용한 녹음을 삭제하지 못했습니다. 앱을 다시 시작하세요.');
      }
    } catch (error) {
      setErrorMessage(safeClientMessage(error, '통화 결과를 만들지 못했습니다. 네트워크 연결을 확인하세요.'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!candidate || revision === null) return;
    setBusy(true);
    setErrorMessage(null);
    try {
      const response = await client.confirmVoiceMemo({
        caseId,
        expectedRevision: revision,
        contactDate: localDate(),
        candidate,
      });
      setRevision(response.revision);
      setRecorded(true);
    } catch (error) {
      setErrorMessage(safeClientMessage(error, '결과를 기록하지 못했습니다. 다시 시도하세요.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
        >
          <Text style={styles.title}>통화 결과 입력</Text>
          <View style={styles.caseCard}>
            <Text style={styles.synthetic}>[합성] 대상</Text>
            <Text style={styles.caseId}>{caseId}</Text>
            <Text style={styles.surveyor}>{surveyorId}</Text>
          </View>

          {errorMessage ? (
            <View accessibilityRole="alert" style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {recorded ? (
            <View style={styles.successBox}>
              <Text style={styles.successTitle}>통화 결과가 기록되었습니다.</Text>
              <Text style={styles.bodyText}>다음 연락업무로 이동하세요.</Text>
            </View>
          ) : candidate ? (
            <CandidateReview candidate={candidate} />
          ) : (
            <View style={styles.recordingCard}>
              <Text style={styles.sectionTitle}>음성 메모</Text>
              <Text style={styles.timer}>{durationLabel(recorder.durationMillis)}</Text>
              <Text style={styles.bodyText}>
                {recorder.phase === 'recording'
                  ? '통화 결과와 관찰 내용을 말한 뒤 녹음을 멈추세요.'
                  : recorder.phase === 'recorded'
                    ? '다시 듣고 내용이 맞으면 통화 결과를 만드세요.'
                    : '통화 직후 결과와 관찰 내용을 말하세요.'}
              </Text>
              {recorder.phase === 'recorded' ? (
                <View style={styles.secondaryActions}>
                  <ActionButton label="녹음 다시 듣기" tone="secondary" onPress={() => { void runRecorderAction(recorder.play, '녹음을 재생하지 못했습니다. 다시 녹음하세요.'); }} />
                  <ActionButton label="녹음 삭제" tone="danger" onPress={() => { void runRecorderAction(recorder.discard, '녹음을 삭제하지 못했습니다. 앱을 다시 시작하세요.'); }} />
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        {!recorded ? (
          <View style={styles.footer}>
            {busy ? (
              <View accessibilityRole="progressbar" style={styles.busyRow}>
                <ActivityIndicator color={colors.primary} size="large" />
                <Text style={styles.bodyText}>통화 결과를 정리하고 있습니다.</Text>
              </View>
            ) : candidate ? (
              <ActionButton label="확인한 결과 기록" onPress={() => { void confirm(); }} />
            ) : recorder.phase === 'recording' ? (
              <ActionButton label="녹음 중지" onPress={() => { void runRecorderAction(recorder.stop, '녹음을 저장하지 못했습니다. 다시 녹음하세요.'); }} />
            ) : recorder.phase === 'recorded' ? (
              <ActionButton label="통화 결과 만들기" disabled={revision === null} onPress={() => { void upload(); }} />
            ) : (
              <ActionButton label="녹음 시작" onPress={() => { void runRecorderAction(recorder.start, '마이크 권한을 허용한 뒤 다시 시도하세요.'); }} />
            )}
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  content: { flexGrow: 1, padding: layout.horizontalPadding, gap: layout.gap, paddingBottom: 24 },
  title: { color: colors.text, fontSize: typography.title, fontWeight: '800', lineHeight: 36 },
  caseCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: layout.radius, padding: 20, gap: 6 },
  synthetic: { color: colors.primary, fontSize: typography.label, fontWeight: '800' },
  caseId: { color: colors.text, fontSize: 21, fontWeight: '700' },
  surveyor: { color: colors.mutedText, fontSize: typography.body },
  recordingCard: { backgroundColor: colors.surface, borderRadius: layout.radius, borderColor: colors.border, borderWidth: 1, padding: 20, gap: 14 },
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: '800', lineHeight: 29, marginTop: 4 },
  timer: { color: colors.text, fontSize: typography.number, fontVariant: ['tabular-nums'], fontWeight: '800' },
  bodyText: { color: colors.text, fontSize: typography.body, lineHeight: 28 },
  transcript: { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 16, fontSize: typography.body, lineHeight: 29 },
  resultLabel: { color: colors.text, fontSize: 21, fontWeight: '800', lineHeight: 30 },
  review: { gap: 12 },
  secondaryActions: { gap: 12, marginTop: 8 },
  action: { minHeight: layout.touchTarget, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  actionPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionSecondary: { backgroundColor: colors.surface, borderColor: colors.primary },
  actionDanger: { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
  actionPressed: { opacity: 0.78 },
  actionDisabled: { opacity: 0.45 },
  actionPrimaryText: { color: colors.primaryText, fontSize: typography.control, fontWeight: '800' },
  actionSecondaryText: { color: colors.text, fontSize: typography.control, fontWeight: '800' },
  footer: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1, paddingHorizontal: layout.horizontalPadding, paddingTop: 14, paddingBottom: 20 },
  busyRow: { minHeight: layout.touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  errorBox: { backgroundColor: colors.dangerSurface, borderColor: colors.danger, borderWidth: 2, borderRadius: layout.radius, padding: 16 },
  errorText: { color: colors.danger, fontSize: typography.body, fontWeight: '700', lineHeight: 28 },
  warningBox: { backgroundColor: colors.warningSurface, borderRadius: layout.radius, borderColor: colors.warning, borderWidth: 1, padding: 16, gap: 8 },
  warningTitle: { color: colors.warning, fontSize: typography.body, fontWeight: '800' },
  warningText: { color: colors.text, fontSize: typography.body, lineHeight: 28 },
  successBox: { backgroundColor: colors.successSurface, borderColor: colors.success, borderWidth: 2, borderRadius: layout.radius, padding: 20, gap: 8 },
  successTitle: { color: colors.success, fontSize: 22, fontWeight: '800', lineHeight: 30 },
});
