/**
 * FR-2 consent text. CONSENT_VERSION must equal `callcoach.consent.current-version` in the backend's
 * application.yml. Change both whenever the points below change, so every user is asked again.
 */
export const CONSENT_VERSION = '2026-12-09'

export const CONSENT_POINTS: string[] = [
  'Your browser turns your speech into text. In Chrome and Edge this speech recognition may send your audio to the browser maker (Google or Microsoft).',
  'Your answers, as text, are sent to Google’s Gemini free tier to run the interview. On the free tier, Google may use them to improve its products.',
  'CallCoach does not store or receive any audio. It stores your interview transcripts and feedback until you delete them.',
  'Please do not share personal or confidential information in your answers.',
  'You can delete any interview, or your whole account with all its data, at any time.',
]
