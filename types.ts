export interface SymptomAnalysis {
  category: string;
  severity: 'Mild' | 'Moderate' | 'Severe' | 'Critical';
  description: string;
  recommendation: string;
  possibleRemedies: string[];
}

export interface MedicationInfo {
  name: string;
  dosage: string;
  instructions: string;
  warnings: string[];
}

export interface VoiceLog {
  transcript: string;
  extractedSymptoms: string[];
  mood: string;
  psychologicalInsights: string; // Deep analysis of tone and subtext
  copingStrategies: string[]; // Actionable mental wellness tips
}

export interface JournalEntry {
  id: string;
  timestamp: number;
  symptomImage?: string; // base64
  symptomAnalysis?: SymptomAnalysis;
  medicationImage?: string; // base64
  medicationInfo?: MedicationInfo;
  voiceLog?: VoiceLog;
  finalSummary?: string;
}

export interface UserProfile {
  name: string;
  mobile?: string;
  avatar: string | null;
  bio: string;
}

export interface Note {
  id: string;
  timestamp: number;
  content: string;
}

export enum AppStep {
  ONBOARDING = 'ONBOARDING',
  DASHBOARD = 'DASHBOARD',
  SYMPTOM_CHECK = 'SYMPTOM_CHECK',
  MEDICATION_SCAN = 'MEDICATION_SCAN',
  VOICE_LOG = 'VOICE_LOG',
  SUMMARY = 'SUMMARY',
  HISTORY = 'HISTORY',
  PROFILE = 'PROFILE',
  CHAT = 'CHAT'
}