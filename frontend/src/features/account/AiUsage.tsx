import { useResource } from '../../api/useResource'
import { LoadError, Loading } from '../../components/LoadState'
import { formatDate } from '../interviews/labels'
import { fetchAdminUsage } from './usageApi'

const NUMBER = new Intl.NumberFormat('en')
const COLUMNS = ['Day (Pacific time)', 'Interviews', 'AI requests', 'Tokens in', 'Tokens out']

/** FR-62, admins only: what the whole app used, against its daily budget. */
export function AiUsage() {
  const { resource, reload } = useResource('admin-usage', fetchAdminUsage)
  if (resource.status === 'loading') return <Loading />
  if (resource.status === 'error') return <LoadError error={resource.error} onRetry={reload} />
  const usage = resource.data

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="ai-usage">
      <h2 id="ai-usage" className="font-semibold text-slate-900">AI usage, all users</h2>
      <p className="mt-1 text-sm text-slate-700">
        <strong>{NUMBER.format(usage.requestsToday)} of {NUMBER.format(usage.dailyRequestBudget)}</strong> requests used
        today. Resets {formatDate(usage.resetsAt)}.
      </p>
      {usage.quotaUsedUp && (
        <p className="mt-2 text-sm font-medium text-red-700">
          Gemini says today's free quota is used up, so no interviews can start until the reset.
        </p>
      )}
      {usage.days.length > 0 && (
        <div className="mt-4 overflow-x-auto" tabIndex={0} role="group" aria-label="Usage per day">
          <table className="w-full text-left text-sm text-slate-700">
            <thead>
              <tr className="border-b border-slate-200">
                {COLUMNS.map((name, i) => (
                  <th key={name} scope="col" className={`py-2 pr-4 font-medium ${i > 0 ? 'text-right' : ''}`}>{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {usage.days.map((d) => (
                <tr key={d.day} className="border-b border-slate-100">
                  <th scope="row" className="py-2 pr-4 font-normal">{d.day}</th>
                  {[d.interviews, d.requests, d.inputTokens, d.outputTokens].map((value, i) => (
                    <td key={COLUMNS[i + 1]} className="py-2 pr-4 text-right tabular-nums">{NUMBER.format(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
