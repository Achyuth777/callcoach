import { Link, useSearchParams } from 'react-router'
import { useResource } from '../../api/useResource'
import { LoadError, Loading } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { listInterviews, type InterviewList } from '../interviews/interviewsApi'
import { formatDate, INTERVIEW_TYPES, isInterviewType, STATUS_LABELS, TYPE_LABELS } from '../interviews/labels'

/** FR-50: the user's interviews, newest first, filterable by type and paged. Filter and page live in the URL. */
export function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const typeParam = params.get('type')
  const type = isInterviewType(typeParam) ? typeParam : null
  const page = Math.max(0, Number.parseInt(params.get('page') ?? '0', 10) || 0)
  const { resource, reload } = useResource(`history:${type ?? 'ALL'}:${page}`, () => listInterviews(type, page))

  function show(nextType: string | null, nextPage: number) {
    const next = new URLSearchParams()
    if (nextType) next.set('type', nextType)
    if (nextPage > 0) next.set('page', String(nextPage))
    setParams(next)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeading title="Your interviews" />
        <Link to="/interviews/new" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          New interview
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="type-filter" className="text-sm font-medium text-slate-800">Type</label>
        <select id="type-filter" value={type ?? ''} onChange={(e) => show(e.target.value || null, 0)}
          className="rounded-md border border-slate-500 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm">
          <option value="">All types</option>
          {INTERVIEW_TYPES.map((t) => (
            <option key={t} value={t}>{TYPE_LABELS[t]}</option>
          ))}
        </select>
      </div>

      {resource.status === 'loading' && <Loading />}
      {resource.status === 'error' && <LoadError error={resource.error} onRetry={reload} />}
      {resource.status === 'ready' && (
        <InterviewTable list={resource.data} filtered={type !== null} onPage={(p) => show(type, p)} />
      )}
    </div>
  )
}

function InterviewTable({ list, filtered, onPage }: { list: InterviewList; filtered: boolean; onPage: (page: number) => void }) {
  if (list.items.length === 0 && (list.page > 0 || list.totalItems > 0)) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-slate-700">No interviews on this page.</p>
        <button type="button" onClick={() => onPage(0)} className="mt-2 text-sm font-medium text-indigo-700 underline">
          Back to page 1
        </button>
      </div>
    )
  }
  if (list.items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-slate-700">{filtered ? 'No interviews of this type yet.' : 'No interviews yet.'}</p>
        <Link to="/interviews/new" className="mt-2 inline-block text-sm font-medium text-indigo-700 underline">
          Set up an interview
        </Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label="Interviews" className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
        {list.items.map((item) => (
          <li key={item.id}>
            <Link to={`/interviews/${item.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50">
              <span className="flex flex-col">
                <span className="font-medium text-slate-900">{TYPE_LABELS[item.type]} · {item.targetRole}</span>
                <span className="text-xs text-slate-600">
                  {formatDate(item.createdAt)} · {item.durationMinutes} min · with {item.personaName}
                </span>
              </span>
              <span className="flex items-center gap-3">
                {item.overallScore !== null && (
                  <span className="text-sm text-slate-600">
                    <span className="font-semibold text-slate-900">{item.overallScore.toFixed(1)}</span> out of 5
                  </span>
                )}
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {STATUS_LABELS[item.status]}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {list.totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          <button type="button" disabled={list.page === 0} onClick={() => onPage(list.page - 1)}
            className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50">Previous</button>
          <span className="text-slate-600">Page {list.page + 1} of {list.totalPages}</span>
          <button type="button" disabled={list.page + 1 >= list.totalPages} onClick={() => onPage(list.page + 1)}
            className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50">Next</button>
        </nav>
      )}
    </div>
  )
}
