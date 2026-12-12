import type { Interview, InterviewStatus, InterviewType } from './interviewsApi'

/** Same labels as the backend's options endpoint; kept here for pages that do not load the options. */
export const TYPE_LABELS: Record<InterviewType, string> = {
  TECHNICAL: 'Technical',
  HR: 'HR',
  BEHAVIOURAL: 'Behavioural',
  SYSTEM_DESIGN: 'System design',
}

export const INTERVIEW_TYPES = Object.keys(TYPE_LABELS) as InterviewType[]

export const STATUS_LABELS: Record<InterviewStatus, string> = {
  CREATED: 'Not started',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  ABANDONED: 'Ended early',
  FAILED: 'Failed',
}

/** For use in a sentence: "judged for a mid-level role". */
export const LEVEL_LABELS: Record<Interview['seniority'], string> = {
  JUNIOR: 'junior',
  MID: 'mid-level',
  SENIOR: 'senior',
  STAFF: 'staff-level',
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso))
}

const dayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso))
}

export function isInterviewType(value: string | null): value is InterviewType {
  return value !== null && value in TYPE_LABELS
}

/** In-page link target of a transcript turn, for the report's evidence quotes. */
export const turnAnchor = (seq: number) => `turn-${seq}`
