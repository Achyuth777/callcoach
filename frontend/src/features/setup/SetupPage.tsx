import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useResource } from '../../api/useResource'
import { LoadError, Loading } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { RadioGroup } from '../../components/RadioGroup'
import { TextField } from '../../components/TextField'
import { useFocusFirstError } from '../../components/useFocusFirstError'
import { NO_ERRORS, toFormErrors, type FormErrors } from '../auth/formErrors'
import {
  createInterview,
  fetchOptions,
  fetchUsage,
  type InterviewOptions,
  type NewInterview,
  type Usage,
} from '../interviews/interviewsApi'
import { formatDate } from '../interviews/labels'

/** FR-10, FR-11, FR-13: choose the interview, see today's allowance, create it. */
export function SetupPage({ guest = false }: { guest?: boolean }) {
  const { resource, reload } = useResource('setup', () => Promise.all([fetchOptions(), fetchUsage()]))

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeading title="New interview" />
        <p className="mt-1 text-sm text-slate-600">Choose what to practise and who interviews you.</p>
      </div>
      {resource.status === 'loading' && <Loading />}
      {resource.status === 'error' && <LoadError error={resource.error} onRetry={reload} />}
      {resource.status === 'ready' && <SetupForm options={resource.data[0]} usage={resource.data[1]} guest={guest} />}
    </div>
  )
}

/** The only length a demo interview can have; the server insists on it too. */
const GUEST_MINUTES = 10

function SetupForm({ options, usage, guest }: { options: InterviewOptions; usage: Usage; guest: boolean }) {
  const navigate = useNavigate()
  const [form, setForm] = useState<NewInterview>({
    type: options.types[0].value as NewInterview['type'],
    targetRole: '',
    seniority: 'MID',
    difficulty: 'STANDARD',
    durationMinutes: guest ? GUEST_MINUTES : options.durationsMinutes.includes(20) ? 20 : options.durationsMinutes[0],
    personaKey: options.personas[0]?.key ?? '',
  })
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS)
  const formRef = useFocusFirstError(errors)
  const [pending, setPending] = useState(false)
  const left = Math.max(0, usage.dailyInterviewLimit - usage.interviewsToday)

  function set<K extends keyof NewInterview>(field: K, value: NewInterview[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setErrors(NO_ERRORS)
    try {
      const interview = await createInterview({ ...form, targetRole: form.targetRole.trim() })
      navigate(`/interviews/${interview.id}`)
    } catch (error) {
      setErrors(toFormErrors(error))
      setPending(false)
    }
  }

  return (
    <form ref={formRef} aria-label="New interview" onSubmit={(e) => void submit(e)} noValidate
      className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className={`text-sm ${left === 0 ? 'font-medium text-red-700' : 'text-slate-600'}`} role="note">
        {left === 0 && guest
          ? 'You have used your demo interview. Create an account to practise more.'
          : left === 0
          ? `You have used all ${usage.dailyInterviewLimit} interviews for today. The limit resets at midnight Pacific time.`
          : `${left} of ${usage.dailyInterviewLimit} interviews left today.`}
      </p>
      {left > 0 && !usage.llmQuotaAvailable && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900" role="note">
          Today's free AI quota, which all users share, is used up. You can set up an interview now and start it after the
          reset at midnight Pacific time ({formatDate(usage.resetsAt)} your time).
        </p>
      )}

      <RadioGroup legend="Interview type" value={form.type} onChange={(v) => set('type', v)}
        options={options.types.map((t) => ({ value: t.value as NewInterview['type'], label: t.label }))} />

      <TextField label="Target role" value={form.targetRole} onChange={(v) => set('targetRole', v)}
        maxLength={options.targetRoleMaxLength} required placeholder="For example: Backend engineer"
        hint="The job you are preparing for." error={errors.fields.targetRole} />

      <div className="flex flex-col gap-1">
        <label htmlFor="seniority" className="text-sm font-medium text-slate-800">Seniority</label>
        <select id="seniority" value={form.seniority}
          onChange={(e) => set('seniority', e.target.value as NewInterview['seniority'])}
          className="rounded-md border border-slate-500 bg-white px-3 py-2 text-slate-900 shadow-sm">
          {options.seniorities.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>

      <RadioGroup legend="Difficulty" value={form.difficulty} onChange={(v) => set('difficulty', v)}
        options={options.difficulties.map((d) => ({ value: d.value as NewInterview['difficulty'], label: d.label }))} />

      <RadioGroup legend="Duration" columns={4} value={form.durationMinutes} onChange={(v) => set('durationMinutes', v)}
        error={errors.fields.durationMinutes}
        options={options.durationsMinutes.filter((m) => !guest || m === GUEST_MINUTES).map((m) => ({ value: m, label: `${m} min` }))} />
      {guest && (
        <p className="-mt-4 text-sm text-slate-600">
          Demo interviews are 10 minutes, to share the free AI quota. An account unlocks longer ones.
        </p>
      )}

      <RadioGroup legend="Interviewer" value={form.personaKey} onChange={(v) => set('personaKey', v)}
        error={errors.fields.personaKey}
        options={options.personas.map((p) => ({ value: p.key, label: `${p.name} · ${p.style}`, description: p.description }))} />

      {errors.message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{errors.message}</p>
      )}

      <button type="submit" disabled={pending || left === 0}
        className="self-start rounded-md bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? 'Creating…' : 'Create interview'}
      </button>
    </form>
  )
}
