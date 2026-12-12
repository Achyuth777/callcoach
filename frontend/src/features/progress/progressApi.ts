import { api } from '../../api/client'
import type { components } from '../../api/generated/openapi'
import type { InterviewType } from '../interviews/interviewsApi'

type Schemas = components['schemas']
export type Progress = Schemas['ProgressResponse']
export type ScoredInterview = Schemas['ProgressInterview']
export type FocusArea = Schemas['ProgressFocusArea']

/** Without a type, the backend picks the type of the latest scored interview. */
export const getProgress = (type: InterviewType | null) => api<Progress>(type ? `/progress?type=${type}` : '/progress')
