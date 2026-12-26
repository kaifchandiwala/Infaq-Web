'use client'
import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Box, Coins, History, Phone, Plus } from 'lucide-react'
import { Modal } from '@/components/ui/dialog'
import { Done, Feedback, LivePage, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { number } from '@/lib/format'
import {
  addItem,
  loadActivity,
  loadSettings,
  saveHelplines,
  updateItem,
  type ListItem,
  type ListKind,
} from './actions'

type Popup = { kind: ListKind; item?: ListItem }
const lists = [
  ['fund-types', 'Donation types', Coins, 'funds'],
  ['galla-categories', 'Galla types', Box, 'types'],
] as const

export function SettingsApp() {
  const t = useT()
  const [popup, setPopup] = useState<Popup | null>(null)
  const [notice, setNotice] = useState('')
  const query = useQuery({ queryKey: ['settings'], queryFn: loadSettings, retry: false })
  function changed(text: string) {
    setPopup(null)
    setNotice(text)
    void query.refetch()
  }
  return (
    <LivePage query={query} loading="Loading settings…">
      {(data) => (
        <main className="work-page">
          <Done text={notice} />
          <Helplines
            key={JSON.stringify(data.helplines)}
            initial={data.helplines}
            saved={() => changed(t('Helplines saved.'))}
          />
          {lists.map(([kind, title, Icon, key]) => (
            <section className="gallas-directory" key={kind}>
              <header>
                <h2>
                  <Icon />
                  {t(title)}
                </h2>
                <div className="toolbar">
                  <button className="solid" onClick={() => setPopup({ kind })}>
                    <Plus /> {t('Add')}
                  </button>
                </div>
              </header>
              <table>
                <thead>
                  <tr>
                    {[
                      'Name',
                      'Hindi name',
                      ...(key === 'types' ? ['Gallas'] : []),
                      'Status',
                      'Actions',
                    ].map((h) => (
                      <th key={h}>{t(h)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data[key].map((item) => (
                    <tr key={item.code}>
                      <th scope="row">
                        {item.labels.en}
                        <span className="cell-sub">{item.code}</span>
                      </th>
                      <td data-label={t('Hindi name')}>{item.labels.hi ?? '—'}</td>
                      {key === 'types' && (
                        <td data-label={t('Gallas')}>{number(item.gallaCount ?? 0)}</td>
                      )}
                      <td data-label={t('Status')}>
                        <span className="pill" data-tone={item.active ? 'good' : undefined}>
                          {t(item.active ? 'In use' : 'Switched off')}
                        </span>
                      </td>
                      <td data-label={t('Actions')} data-wide>
                        <ItemActions
                          kind={kind}
                          item={item}
                          edit={() => setPopup({ kind, item })}
                          saved={changed}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
          <Activity />
          {popup && <ItemDialog {...popup} close={() => setPopup(null)} saved={changed} />}
        </main>
      )}
    </LivePage>
  )
}

function Helplines({
  initial,
  saved,
}: {
  initial: { name: string; phone: string }[]
  saved: () => void
}) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [rows, setRows] = useState(initial)
  const change = (at: number, value: Partial<(typeof rows)[number]>) =>
    setRows(rows.map((row, i) => (i === at ? { ...row, ...value } : row)))
  return (
    <section className="card">
      <h2>
        <Phone /> {t('Helplines')}
      </h2>
      <p className="muted-note">{t('Donors see these numbers in their app when they need help.')}</p>
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (rows.some((r) => !r.name.trim() || !/^[6-9]\d{9}$/.test(r.phone.trim())))
            return setError('Enter a name and a 10-digit mobile number in every row.')
          void run(() => saveHelplines(rows), saved)
        }}
      >
        {rows.map((row, i) => (
          <div className="helpline" key={i}>
            <input
              aria-label={t('Name')}
              placeholder={t('Name')}
              maxLength={80}
              value={row.name}
              disabled={busy}
              onChange={(e) => change(i, { name: e.target.value })}
            />
            <input
              type="tel"
              inputMode="numeric"
              aria-label={t('Mobile number')}
              placeholder={t('10-digit mobile number')}
              maxLength={10}
              value={row.phone}
              disabled={busy}
              onChange={(e) => change(i, { phone: e.target.value.replace(/\D/g, '') })}
            />
            <button
              type="button"
              className="ghost danger"
              disabled={busy}
              onClick={() => setRows(rows.filter((_, j) => j !== i))}
            >
              {t('Remove')}
            </button>
          </div>
        ))}
        <Feedback text={error} />
        <div className="form-buttons">
          <button
            type="button"
            className="ghost push"
            disabled={busy || rows.length >= 10}
            onClick={() => setRows([...rows, { name: '', phone: '' }])}
          >
            <Plus size={16} /> {t('Add a number')}
          </button>
          <button className="solid" disabled={busy || JSON.stringify(rows) === JSON.stringify(initial)}>
            {t(busy ? 'Saving…' : 'Save helplines')}
          </button>
        </div>
      </form>
    </section>
  )
}

function ItemActions({
  kind,
  item,
  edit,
  saved,
}: {
  kind: ListKind
  item: ListItem
  edit: () => void
  saved: (text: string) => void
}) {
  const t = useT()
  const { busy, error, run } = useSubmit()
  const name = t.label(item.labels, item.code)
  return (
    <>
      <div className="row-actions">
        <button disabled={busy} onClick={edit}>
          {t('Edit')}
        </button>
        <button
          disabled={busy}
          className={item.active ? 'danger' : undefined}
          onClick={() =>
            void run(
              () => updateItem(kind, item.code, { active: !item.active }),
              () =>
                saved(
                  item.active
                    ? t('{name} is switched off. Old entries keep it.', { name })
                    : t('{name} is in use again.', { name }),
                ),
            )
          }
        >
          {t(busy ? 'Saving…' : item.active ? 'Switch off' : 'Use again')}
        </button>
      </div>
      <Feedback text={error} />
    </>
  )
}

function ItemDialog({
  kind,
  item,
  close,
  saved,
}: Popup & { close: () => void; saved: (text: string) => void }) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [en, setEn] = useState(item?.labels.en ?? '')
  const [hi, setHi] = useState(item?.labels.hi ?? '')
  const title = item
    ? t('Edit {code}', { code: t.label(item.labels, item.code) })
    : t(kind === 'fund-types' ? 'Add a donation type' : 'Add a Galla type')
  return (
    <Modal className="work-modal" title={title} close={() => !busy && close()}>
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          const labels = {
            en: en.trim(),
            hi: hi.trim(),
            ...(item?.labels.ur && { ur: item.labels.ur }),
            ...(item?.labels.gu && { gu: item.labels.gu }),
          }
          if (!labels.en || !labels.hi) return setError('Enter the name in English and in Hindi.')
          const done = () => saved(t('Saved {name}.', { name: t.label(labels) }))
          if (item) return void run(() => updateItem(kind, item.code, { labels }), done)
          const code = labels.en
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '')
            .slice(0, 20)
          if (code.length < 2) return setError('Write the English name in English letters.')
          void run(() => addItem(kind, { code, labels }), done)
        }}
      >
        <label>
          {t('Name in English')}
          <input
            placeholder={t('e.g. Warehouse')}
            value={en}
            maxLength={60}
            disabled={busy}
            onChange={(e) => setEn(e.target.value)}
          />
        </label>
        <label>
          {t('Name in Hindi')}
          <input
            placeholder={t('e.g. गोदाम')}
            lang="hi"
            value={hi}
            maxLength={60}
            disabled={busy}
            onChange={(e) => setHi(e.target.value)}
          />
        </label>
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button className="solid" disabled={busy}>
            {t(busy ? 'Saving…' : 'Save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

const actionText: Record<string, string> = {
  ANNOUNCEMENT_SENT: 'Announcement sent',
  CATEGORY_CREATED: 'Galla type added',
  CATEGORY_UPDATED: 'Galla type changed',
  COLLECTION_CORRECTED: 'Entry corrected',
  COLLECTION_RECORDED: 'Entry recorded',
  DONOR_CREATED: 'Donor added',
  DONOR_DEACTIVATED: 'Donor deactivated',
  DONOR_PIN_RESET: 'Donor PIN reset',
  DONOR_REACTIVATED: 'Donor activated',
  DONOR_UPDATED: 'Donor changed',
  FUND_CREATED: 'Donation type added',
  FUND_UPDATED: 'Donation type changed',
  GALLA_CREATED: 'Galla added',
  GALLA_RETIRED: 'Galla closed',
  GALLA_TRANSFERRED: 'Galla given to another donor',
  GALLA_UPDATED: 'Galla changed',
  GALLAS_ASSIGNED: 'Gallas assigned',
  GALLAS_UNASSIGNED: 'Gallas taken back',
  HANDOVER_CANCELLED: 'Handover taken back',
  HANDOVER_SUBMITTED: 'Cash given',
  HANDOVER_VERIFIED: 'Cash received',
  HANDOVER_REJECTED: 'Cash not received',
  ISSUE_IN_REVIEW: 'Complaint in review',
  ISSUE_RESOLVED: 'Complaint resolved',
  ISSUE_REJECTED: 'Complaint not accepted',
  MONTH_CLOSED: 'Month closed',
  MONTH_REOPENED: 'Month reopened',
  SETTINGS_UPDATED: 'Settings changed',
  STAFF_CREATED: 'Staff added',
  STAFF_DELETED: 'Staff deleted',
  STAFF_PASSWORD_CHANGED: 'Password changed',
  STAFF_UPDATED: 'Staff changed',
}

function Activity() {
  const t = useT()
  const [pages, setPages] = useState<string[]>([])
  const cursor = pages.at(-1)
  const query = useQuery({
    queryKey: ['settings-activity', cursor],
    queryFn: () => loadActivity(cursor),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const data = query.data?.ok ? query.data.data : null
  return (
    <section className="gallas-directory">
      <header>
        <h2>
          <History />
          {t('Who did what')}
        </h2>
      </header>
      <div aria-busy={query.isFetching}>
        {data && data.items.length > 0 && (
          <table>
            <thead>
              <tr>
                {['Action', 'Details', 'Done by', 'When'].map((h) => (
                  <th key={h}>{t(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((a) => (
                <tr key={a.id}>
                  <th scope="row">{t(actionText[a.action] ?? a.action)}</th>
                  <td data-label={t('Details')} data-wide>
                    {a.summary}
                  </td>
                  <td data-label={t('Done by')}>{a.actorName ?? '—'}</td>
                  <td data-label={t('When')}>{t.dateTime(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {(!data || !data.items.length) && (
          <p role="status">
            {query.data?.ok === false
              ? t.message(query.data.message)
              : t(
                  data
                    ? 'Nothing yet.'
                    : query.isError
                      ? 'Check your connection and try again.'
                      : 'Loading…',
                )}
          </p>
        )}
      </div>
      <footer>
        <small role="status">{t('Page {page}', { page: pages.length + 1 })}</small>
        <button
          disabled={!pages.length || query.isFetching}
          onClick={() => setPages(pages.slice(0, -1))}
        >
          {t('Previous')}
        </button>
        <button
          disabled={!data?.nextCursor || query.isFetching}
          onClick={() => data?.nextCursor && setPages([...pages, data.nextCursor])}
        >
          {t('Next')}
        </button>
      </footer>
    </section>
  )
}
