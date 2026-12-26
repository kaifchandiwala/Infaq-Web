'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Megaphone, Send } from 'lucide-react'
import { Modal } from '@/components/ui/dialog'
import { Done, Feedback, LivePage, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { number } from '@/lib/format'
import { loadAnnouncements, sendAnnouncement } from './actions'

export function AnnouncementsApp() {
  const t = useT()
  const [writing, setWriting] = useState(false)
  const [notice, setNotice] = useState('')
  const query = useQuery({ queryKey: ['announcements'], queryFn: loadAnnouncements, retry: false })
  return (
    <LivePage query={query} loading="Loading announcements…">
      {({ items }) => (
        <main className="work-page">
          <Done text={notice} />
          <section className="gallas-directory">
            <header>
              <h2>
                <Megaphone />
                {t('Announcements')}
              </h2>
              <div className="toolbar">
                <button className="solid" onClick={() => setWriting(true)}>
                  <Send /> {t('New announcement')}
                </button>
              </div>
            </header>
            <div aria-busy={query.isFetching}>
              {items.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      {['Message', 'Sent by', 'Sent on', 'Seen by'].map((h) => (
                        <th key={h}>{t(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((a) => (
                      <tr key={a.id}>
                        <th scope="row">
                          {a.title}
                          <span className="cell-sub message-body">{a.body}</span>
                        </th>
                        <td data-label={t('Sent by')}>{a.createdByName}</td>
                        <td data-label={t('Sent on')}>{t.dateTime(a.createdAt)}</td>
                        <td data-label={t('Seen by')}>
                          {t('{n} of {all} donors', {
                            n: number(a.readCount),
                            all: number(a.recipientsCount),
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {!items.length && <p>{t('No announcements yet.')}</p>}
            </div>
          </section>
          {writing && (
            <Write
              close={() => setWriting(false)}
              sent={(count) => {
                setWriting(false)
                setNotice(t('Sent to {n} donors.', { n: number(count) }))
                void query.refetch()
              }}
            />
          )}
        </main>
      )}
    </LivePage>
  )
}

function Write({ close, sent }: { close: () => void; sent: (count: number) => void }) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [checking, setChecking] = useState(false)
  return (
    <Modal
      className="work-modal"
      title={t('New announcement')}
      description={t('Every active donor gets this message.')}
      close={() => !busy && close()}
    >
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim().length < 2 || body.trim().length < 4)
            return setError('Write a title and a message.')
          setError('')
          if (!checking) return setChecking(true)
          void run(
            () => sendAnnouncement({ title, body }),
            (saved) => sent(saved.recipientsCount),
          )
        }}
      >
        {checking ? (
          <div className="summary-box">
            <span>{t('Donors will see:')}</span>
            <strong>{title}</strong>
            <span className="message-body">{body}</span>
          </div>
        ) : (
          <>
            <label>
              {t('Title')}
              <input
                placeholder={t('e.g. Galla collection this Friday')}
                value={title}
                maxLength={140}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              {t('Message')} <small>{t('Write it in the language your donors read.')}</small>
              <textarea
                placeholder={t('Write your message to donors')}
                rows={5}
                value={body}
                maxLength={1000}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
          </>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          <button
            type="button"
            className="ghost"
            disabled={busy}
            onClick={() => (checking ? setChecking(false) : close())}
          >
            {t(checking ? 'Back' : 'Cancel')}
          </button>
          <button className="solid" disabled={busy}>
            {t(busy ? 'Sending…' : checking ? 'Send to all donors' : 'Next')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
