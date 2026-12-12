import { api } from '../../api/client'
import type { components } from '../../api/generated/openapi'

type Schemas = components['schemas']
export type DeliveryEstimates = Schemas['DeliveryEstimates']
export type Criterion = Schemas['EvaluationCriterion']
export type QuestionReview = Schemas['EvaluationQuestion']
// The generator drops "or null" for nested types (ADR 0008), so it is added back here.
export type Report = Omit<Schemas['EvaluationReport'], 'deliveryEstimates'> & { deliveryEstimates: DeliveryEstimates | null }
export type Evaluation = Omit<Schemas['EvaluationResponse'], 'report'> & { report: Report | null }

const path = (interviewId: string) => `/interviews/${encodeURIComponent(interviewId)}/evaluation`

export const getEvaluation = (interviewId: string) => api<Evaluation>(path(interviewId))

export const retryEvaluation = (interviewId: string) => api(`${path(interviewId)}/retry`, { method: 'POST' })
