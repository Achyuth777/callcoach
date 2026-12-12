import { api } from '../../api/client'
import type { components } from '../../api/generated/openapi'

// Types come from contracts/openapi.json (regenerate with `npm run api:types`).
type Schemas = components['schemas']
export type InterviewOptions = Schemas['InterviewOptionsResponse']
export type Interview = Schemas['InterviewResponse']
export type InterviewSummary = Schemas['InterviewSummaryResponse']
export type InterviewList = Schemas['PageResponseInterviewSummaryResponse']
export type TranscriptTurn = Schemas['TranscriptTurnResponse']
export type Usage = Schemas['UsageResponse']
export type NewInterview = Schemas['CreateInterviewRequest']
export type Persona = Schemas['PersonaResponse']
export type InterviewType = Interview['type']
export type InterviewStatus = Interview['status']

export const HISTORY_PAGE_SIZE = 10

export const fetchOptions = () => api<InterviewOptions>('/interview-options')

export const fetchUsage = () => api<Usage>('/me/usage')

export const createInterview = (body: NewInterview) => api<Interview>('/interviews', { method: 'POST', body })

export function listInterviews(type: InterviewType | null, page: number) {
  const query = new URLSearchParams({ page: String(page), size: String(HISTORY_PAGE_SIZE) })
  if (type) query.set('type', type)
  return api<InterviewList>(`/interviews?${query}`)
}

export const getInterview = (id: string) => api<Interview>(`/interviews/${encodeURIComponent(id)}`)

export const getTranscript = (id: string) => api<TranscriptTurn[]>(`/interviews/${encodeURIComponent(id)}/transcript`)

export const deleteInterview = (id: string) => api(`/interviews/${encodeURIComponent(id)}`, { method: 'DELETE' })
