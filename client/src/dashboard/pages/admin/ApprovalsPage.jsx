// Admin approvals queue: business services, guide licences (with the photo and OCR text),
// tour packages and hotels. Each item can be approved or rejected with an optional note.

import { useState } from 'react'
import { api, formatRupees } from '../../../lib/api.js'
import { EmptyState, Field, Modal, PageHeader, QueryState, Skeleton, StatusBadge, Tabs, useToast } from '../../components/ui.jsx'
import { errorMessage, field, firstOf, formatDate, statusLabel, useApiData } from '../../lib.js'

const TABS = [
  { value: 'services', label: 'Services' },
  { value: 'guides', label: 'Guides' },
  { value: 'packages', label: 'Packages' },
  { value: 'hotels', label: 'Hotels' },
]

// Where each kind of approval is sent, and the body it expects
function decisionRequest(kind, item, status, note) {
  if (kind === 'services') {
    const body = { status }
    if (note) {
      body.note = note
    }
    return { path: '/admin/services/' + field(item, 'companyId') + '/' + item.service, body }
  }
  if (kind === 'guides') {
    const body = { status }
    if (note) {
      body.reason = note
    }
    return { path: '/admin/guides/' + item.id, body }
  }
  const body = { status }
  if (note) {
    body.note = note
  }
  return { path: '/admin/' + kind + '/' + item.id, body }
}

function itemKey(kind, item) {
  if (kind === 'services') {
    return field(item, 'companyId') + '-' + item.service
  }
  return String(item.id)
}

function ApprovalCard({ kind, item, onDecide }) {
  let title = ''
  let meta = ''
  let details = null

  if (kind === 'services') {
    title = firstOf(item, ['companyName', 'name']) || 'Company #' + field(item, 'companyId')
    meta = statusLabel(item.service) + ' service · requested ' + formatDate(field(item, 'requestedAt'))
    const registration = field(item, 'registrationNo')
    if (registration) {
      details = <p className="dapproval__text">Registration No. {registration}</p>
    }
  }
  if (kind === 'guides') {
    title = firstOf(item, ['fullName', 'name']) || 'Guide #' + item.id
    meta = 'Licence ' + (field(item, 'licenceNo') || 'number not read') + ' · expires ' + formatDate(field(item, 'licenceExpiry'))
    // The photo is private, so it is served through the guarded image route
    let image = ''
    if (firstOf(item, ['licenceImage', 'licenceImagePath'])) {
      image = '/api/guide/licence/' + item.id + '/image'
    }
    const ocrText = field(item, 'ocrText')
    details = (
      <div className="dapproval__licence">
        {image ? (
          <a href={image} target="_blank" rel="noreferrer" className="dapproval__image">
            <img src={image} alt={'Licence photo of ' + title} loading="lazy" />
          </a>
        ) : (
          <div className="dapproval__image dapproval__image--empty">No photo</div>
        )}
        <div className="dapproval__ocr">
          <p className="dfield__label">OCR Text</p>
          <pre className="docr">{ocrText || 'No text was read from this photo.'}</pre>
        </div>
      </div>
    )
  }
  if (kind === 'packages') {
    title = item.name
    meta = (firstOf(item, ['companyName']) || 'Company') + ' · ' + item.days + ' days · ' + formatRupees(field(item, 'pricePaisa'))
    if (item.route) {
      details = <p className="dapproval__text">{item.route}</p>
    }
  }
  if (kind === 'hotels') {
    title = item.name
    meta = (firstOf(item, ['companyName']) || 'Company') + ' · ' + item.town + ', ' + item.district
    const price = firstOf(item, ['pricePerNightPaisa', 'pricePaisa'])
    if (price) {
      details = <p className="dapproval__text">From {formatRupees(price)} per night</p>
    }
  }

  return (
    <article className="dapproval">
      <div className="dapproval__head">
        <div>
          <h3 className="dapproval__title">{title}</h3>
          <p className="dapproval__meta">{meta}</p>
        </div>
        <StatusBadge status="pending" />
      </div>
      {details}
      <div className="dactions dapproval__actions">
        <button type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => onDecide(item, 'rejected')}>
          Reject
        </button>
        <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => onDecide(item, 'approved')}>
          Approve
        </button>
      </div>
    </article>
  )
}

export default function ApprovalsPage() {
  const query = useApiData('/admin/approvals')
  const showToast = useToast()
  const [tab, setTab] = useState('services')
  const [decision, setDecision] = useState(null)
  const [note, setNote] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [doneKeys, setDoneKeys] = useState([])

  const data = query.data || {}

  function pendingItems(kind) {
    const items = []
    for (const item of data[kind] || []) {
      if (!doneKeys.includes(kind + ':' + itemKey(kind, item))) {
        items.push(item)
      }
    }
    return items
  }

  const tabs = []
  for (const option of TABS) {
    tabs.push({ value: option.value, label: option.label, count: pendingItems(option.value).length })
  }
  const items = pendingItems(tab)

  function openDecision(item, status) {
    setNote('')
    setDecision({ kind: tab, item, status })
  }

  async function confirm() {
    setIsBusy(true)
    const request = decisionRequest(decision.kind, decision.item, decision.status, note.trim())
    try {
      await api(request.path, { method: 'PATCH', body: request.body })
      setDoneKeys([...doneKeys, decision.kind + ':' + itemKey(decision.kind, decision.item)])
      showToast(decision.status === 'approved' ? 'Approved.' : 'Rejected.', 'success')
      setDecision(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsBusy(false)
    }
  }

  const isReject = decision && decision.status === 'rejected'
  let confirmText = 'Approve'
  if (isReject) {
    confirmText = 'Reject'
  }
  if (isBusy) {
    confirmText = 'Saving…'
  }

  return (
    <div className="dpage">
      <PageHeader title="Approvals" description="Verify businesses, guides and listings before they reach travellers." />
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      <QueryState query={query} skeleton={<Skeleton rows={3} height={120} />}>
        {items.length === 0 ? (
          <div className="dpanel">
            <EmptyState icon="approvals" title="Queue Is Clear" body={'No ' + tab + ' are waiting for review.'} />
          </div>
        ) : (
          <div className="dapprovals">
            {items.map((item) => (
              <ApprovalCard key={itemKey(tab, item)} kind={tab} item={item} onDecide={openDecision} />
            ))}
          </div>
        )}
      </QueryState>

      <Modal
        isOpen={Boolean(decision)}
        title={isReject ? 'Reject This Request?' : 'Approve This Request?'}
        onClose={() => setDecision(null)}
        footer={
          <>
            <button type="button" className="dbtn dbtn--ghost" onClick={() => setDecision(null)} disabled={isBusy}>
              Cancel
            </button>
            <button type="button" className={isReject ? 'dbtn dbtn--accent' : 'dbtn dbtn--dark'} onClick={confirm} disabled={isBusy}>
              {confirmText}
            </button>
          </>
        }
      >
        <div className="dform">
          <p className="dmodal__text">
            {isReject ? 'The applicant is notified with your note.' : 'The applicant is notified and the item goes live immediately.'}
          </p>
          <Field label={isReject ? 'Reason (recommended)' : 'Note (optional)'}>
            <textarea className="dinput dinput--area" rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
