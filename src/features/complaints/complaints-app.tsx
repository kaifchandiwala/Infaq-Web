'use client'
import { useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquareWarning } from 'lucide-react'
import { Modal } from '@/components/ui/dialog'
import { Done, Feedback, LivePage, phone, useSubmit } from '@/components/ui/live-page'
import { EntryDialog, visitText } from '@/features/collections/entry-dialog'
import { useT } from '@/i18n/provider'
import { rupees } from '@/lib/format'
import { can } from '@/lib/routes'
import { answerComplaint, loadComplaints, reviewComplaint, type Complaint } from './actions'

const states = {
  OPEN: { text: 'Open', tone: 'warn' },
  IN_REVIEW: { text: 'In review', tone: 'gold' },
  RESOLVED: { text: 'Resolved', tone: 'good' },
  REJECTED: { text: 'Not accepted', tone: undefined },
} as const
const reasons: Record<string, string> = {
  AMOUNT_WRONG: 'Amount is wrong',
  FUND_SPLIT_WRONG: 'Donation type is wrong',
  NOT_MY_GALLA: 'This is not my Galla',
  OTHER: 'Something else',
}

export function ComplaintsApp() {
  const t = useT()
  const client = useQueryClient()
  const [status, setStatus] = useState('OPEN')
  const [pages, setPages] = useState<string[]>([])
  const [open, setOpen] = useState<Complaint | null>(null)
  const [entry, setEntry] = useState<Complaint | null>(null)
  const [notice, setNotice] = useState('')
  const cursor = pages.at(-1)
  const query = useQuery({
    queryKey: ['complaints', status, cursor],
    queryFn: () => loadComplaints(status, cursor),
    placeholderData: keepPreviousData,
    retry: false,
  })
  function changed(text: string) {
    setOpen(null)
    setEntry(null)
    setNotice(text)
    void client.invalidateQueries({ queryKey: ['complaints'] })
  }
  return (
    <LivePage query={query} loading="Loading complaints…">
      {({ user, items, nextCursor }) => (
        <main className="work-page">
          <Done text={notice} />
          <section className="gallas-directory">
            <header>
              <h2>
                <MessageSquareWarning />
                {t('Complaints')}
              </h2>
              <div className="toolbar">
                <select
                  aria-label={t('Status')}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value)
                    setPages([])
                  }}
                >
                  <option value="">{t('All complaints')}</option>
                  {Object.entries(states).map(([key, state]) => (
                    <option key={key} value={key}>
                      {t(state.text)}
                    </option>
                  ))}
                </select>
              </div>
            </header>
            <div aria-busy={query.isFetching}>
              {items.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      {['Galla', 'Donor', 'Problem', 'Month', 'Sent on', 'Status', 'Actions'].map(
                        (h) => (
                          <th key={h}>{t(h)}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((c) => (
                      <tr key={c.id}>
                        <th scope="row">{c.displayCode}</th>
                        <td data-label={t('Donor')}>{c.donorName}</td>
                        <td data-label={t('Problem')}>{t(reasons[c.reason] ?? c.reason)}</td>
                        <td data-label={t('Month')}>{t.period(c.month)}</td>
                        <td data-label={t('Sent on')}>{t.date(c.createdAt)}</td>
                        <td data-label={t('Status')}>
                          <span className="pill" data-tone={states[c.status].tone}>
                            {t(states[c.status].text)}
                          </span>
                        </td>
                        <td data-label={t('Actions')} data-wide>
                          <div className="row-actions">
                            <button onClick={() => setOpen(c)}>
                              {t(c.resolvedAt ? 'Details' : 'Answer')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {!items.length && (
                <p>{t(status === 'OPEN' ? 'No open complaints.' : 'No complaints here.')}</p>
              )}
            </div>
            <footer>
              <small role="status">
                {query.isFetching ? t('Updating…') : t('Page {page}', { page: pages.length + 1 })}
              </small>
              <button
                disabled={!pages.length || query.isFetching}
                onClick={() => setPages(pages.slice(0, -1))}
              >
                {t('Previous')}
              </button>
              <button
                disabled={!nextCursor || query.isFetching}
                onClick={() => nextCursor && setPages([...pages, nextCursor])}
              >
                {t('Next')}
              </button>
            </footer>
          </section>
          {open && (
            <Answer
              complaint={open}
              close={() => setOpen(null)}
              correct={
                can(user, 'CORRECT_ENTRIES') && !open.resolvedAt
                  ? () => {
                      setEntry(open)
                      setOpen(null)
                    }
                  : undefined
              }
              changed={changed}
            />
          )}
          {entry && (
            <EntryDialog
              id={entry.collectionId}
              title={entry.displayCode}
              correcting
              close={() => {
                setOpen(entry)
                setEntry(null)
              }}
              saved={(text) => changed(text + ' ' + t('Now answer the complaint.'))}
            />
          )}
        </main>
      )}
    </LivePage>
  )
}

function Answer({
  complaint: c,
  close,
  correct,
  changed,
}: {
  complaint: Complaint
  close: () => void
  correct?: () => void
  changed: (text: string) => void
}) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [reply, setReply] = useState('')
  const finished = !!c.resolvedAt
  function answer(status: 'RESOLVED' | 'REJECTED') {
    if (!reply.trim()) return setError('Write an answer for the donor.')
    void run(
      () => answerComplaint(c.id, status, reply),
      () => changed(t('Answer sent to {name}.', { name: c.donorName })),
    )
  }
  return (
    <Modal
      className="work-modal"
      title={c.displayCode + ' · ' + t(reasons[c.reason] ?? c.reason)}
      description={c.donorName + ' · ' + t.period(c.month)}
      close={() => !busy && close()}
    >
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          answer('RESOLVED')
        }}
      >
        <div className="summary-box">
          <span>{t('Donor wrote:')}</span>
          <strong>{c.message}</strong>
        </div>
        <dl className="detail-list">
          <div>
            <dt>{t('Our entry')}</dt>
            <dd>
              {c.collectionStatus === 'COLLECTED'
                ? rupees(c.recordedAmount)
                : t(visitText[c.collectionStatus])}
              {c.receiptNo && <span className="cell-sub">{c.receiptNo}</span>}
            </dd>
          </div>
          {c.claimedAmount !== null && (
            <div>
              <dt>{t('Donor says')}</dt>
              <dd>{rupees(c.claimedAmount)}</dd>
            </div>
          )}
          <div>
            <dt>{t('Mobile number')}</dt>
            <dd>
              <a className="underline" href={'tel:+91' + c.donorMobile}>
                {phone(c.donorMobile)}
              </a>
            </dd>
          </div>
          {c.resolvedByName && c.resolvedAt && (
            <div>
              <dt>{t('Answered by')}</dt>
              <dd>
                {c.resolvedByName}
                <span className="cell-sub">{t.dateTime(c.resolvedAt)}</span>
              </dd>
            </div>
          )}
        </dl>
        {finished ? (
          <div className="summary-box">
            <span>{t('Our answer:')}</span>
            <strong>{c.headResponse}</strong>
          </div>
        ) : (
          <label>
            {t('Answer to the donor')} <small>{t('The donor sees this in their app.')}</small>
            <textarea
              placeholder={t('Write your answer')}
              value={reply}
              maxLength={500}
              disabled={busy}
              onChange={(e) => setReply(e.target.value)}
            />
          </label>
        )}
        <Feedback text={error} />
        {!finished && (correct || c.status === 'OPEN') && (
          <div className="row-actions">
            {correct && (
              <button type="button" disabled={busy} onClick={correct}>
                {t('Correct the entry')}
              </button>
            )}
            {c.status === 'OPEN' && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => reviewComplaint(c.id),
                    () => changed(t('Marked as in review.')),
                  )
                }
              >
                {t('Mark as in review')}
              </button>
            )}
          </div>
        )}
        <div className="form-buttons">
          {finished ? (
            <button type="button" className="ghost" onClick={close}>
              {t('Close')}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="ghost danger"
                disabled={busy}
                onClick={() => answer('REJECTED')}
              >
                {t('Do not accept')}
              </button>
              <button className="solid" disabled={busy}>
                {t(busy ? 'Saving…' : 'Solved, send answer')}
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  )
}
