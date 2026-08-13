import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createContactOpsClient } from './src/api/contactOpsClient';
import { useVoiceMemoRecorder } from './src/recording/useVoiceMemoRecorder';
import { VoiceMemoScreen } from './src/screens/VoiceMemoScreen';

const CASE_ID = 'SYN-HH-2812551000-0001';
const SURVEYOR_ID = '연결단원 001';
const SESSION_ID = `mobile-voice-${Date.now().toString(36)}-0001`;
const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8080';
const client = createContactOpsClient({ baseUrl: API_BASE_URL, sessionId: SESSION_ID });

export default function App() {
  const recorder = useVoiceMemoRecorder();
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <VoiceMemoScreen
        caseId={CASE_ID}
        surveyorId={SURVEYOR_ID}
        recorder={recorder}
        client={client}
      />
    </SafeAreaProvider>
  );
}
