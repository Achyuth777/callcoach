import { Link, useSearchParams } from 'react-router'
import { useResource } from '../../api/useResource'
import { LoadError, Loading } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { CARD, CHIP, CHIP_ACTIVE, LINK, PILL_PRIMARY, PILL_SECONDARY, SELECT } from '../../components/studio'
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
        <Link to="/interviews/new" className={PILL_PRIMARY}>
          New interview
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="type-filter" className="text-sm font-medium text-ink">Type</label>
        <select id="type-filter" value={type ?? ''} onChange={(e) => show(e.target.value || null, 0)}
          className={SELECT}>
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
      <div className={`${CARD} p-10 text-center`}>
        <p className="text-charcoal">No interviews on this page.</p>
        <button type="button" onClick={() => onPage(0)} className={`mt-3 text-sm ${LINK}`}>
          Back to page 1
        </button>
      </div>
    )
  }
  if (list.items.length === 0) {
    return (
      <div className={`${CARD} p-10 text-center`}>
        <p className="text-charcoal">{filtered ? 'No interviews of this type yet.' : 'No interviews yet.'}</p>
        <Link to="/interviews/new" className={`mt-3 inline-block text-sm ${LINK}`}>
          Set up an interview
        </Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label="Interviews" className="flex flex-col gap-3">
        {list.items.map((item) => (
          <li key={item.id}>
            <Link to={`/interviews/${item.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-white px-5 py-4 shadow-float transition-shadow hover:shadow-[0_8px_24px_rgb(19_21_21/0.12)]">
              <span className="flex flex-col">
                <span className="font-medium text-ink">{TYPE_LABELS[item.type]} · {item.targetRole}</span>
                <span className="text-xs text-charcoal">
                  {formatDate(item.createdAt)} · {item.durationMinutes} min · with {item.personaName}
                </span>
              </span>
              <span className="flex items-center gap-3">
                {item.overallScore !== null && (
                  <span className="text-sm text-charcoal">
                    <span className="rounded-full bg-ink px-2.5 py-0.5 font-semibold text-white">{item.overallScore.toFixed(1)}</span> out of 5
                  </span>
                )}
                <span className={item.status === 'IN_PROGRESS' ? CHIP_ACTIVE : CHIP}>
                  {STATUS_LABELS[item.status]}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {list.totalPages > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-3 text-sm">
          <button type="button" disabled={list.page === 0} onClick={() => onPage(list.page - 1)}
            className={`${PILL_SECONDARY} px-4 py-2`}>Previous</button>
          <span className="text-charcoal">Page {list.page + 1} of {list.totalPages}</span>
          <button type="button" disabled={list.page + 1 >= list.totalPages} onClick={() => onPage(list.page + 1)}
            className={`${PILL_SECONDARY} px-4 py-2`}>Next</button>
        </nav>
      )}
    </div>
  )
}
