// Trekking module: treks the company offers at its own price, its guides
// (with email invitations), and assigning a verified guide to each trek booking.

import { useState } from 'react'
import { api, formatRupees } from '../../../lib/api.js'
import {
  DataTable,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Panel,
  QueryState,
  StatusBadge,
  Tabs,
  useToast,
} from '../../components/ui.jsx'
import {
  bookingTitle,
  errorMessage,
  field,
  firstOf,
  formatDate,
  listFrom,
  paisaToRupees,
  rupeesToPaisa,
  useApiData,
} from '../../lib.js'

const EMPTY_OFFER = { trekId: '', price: '', groupSizeMax: 12, isActive: true }

function guideName(guide) {
  return firstOf(guide, ['fullName', 'name']) || 'Guide #' + guide.id
}

function guideStatus(guide) {
  return firstOf(guide, ['verificationStatus', 'status']) || 'pending'
}

// ---------- Offered treks ----------
function OfferedTreks() {
  const query = useApiData('/company/treks')
  const catalogueQuery = useApiData('/treks')
  const showToast = useToast()
  const [form, setForm] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const offers = listFrom(query.data, 'treks')
  const catalogue = listFrom(catalogueQuery.data, 'treks')

  function openNew() {
    setForm({ ...EMPTY_OFFER })
  }

  function openEdit(offer) {
    setForm({
      id: offer.id,
      trekId: field(offer, 'trekId'),
      name: firstOf(offer, ['name', 'trekName']),
      price: paisaToRupees(field(offer, 'pricePaisa')),
      groupSizeMax: field(offer, 'groupSizeMax') || 12,
      isActive: field(offer, 'isActive') !== false,
    })
  }

  function update(name, value) {
    setForm({ ...form, [name]: value })
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    const body = {
      trekId: Number(form.trekId),
      pricePaisa: rupeesToPaisa(form.price),
      groupSizeMax: Number(form.groupSizeMax),
      isActive: form.isActive,
    }
    try {
      if (form.id) {
        await api('/company/treks/' + form.id, { method: 'PATCH', body })
      } else {
        await api('/company/treks', { method: 'POST', body })
      }
      showToast('Trek offer saved.', 'success')
      setForm(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSaving(false)
    }
  }

  const columns = [
    {
      key: 'trek',
      label: 'Trek',
      primary: true,
      render: (offer) => (
        <div>
          <p className="dcell__title">{firstOf(offer, ['name', 'trekName']) || 'Trek #' + field(offer, 'trekId')}</p>
          <p className="dcell__meta">{firstOf(offer, ['region']) || ''}</p>
        </div>
      ),
    },
    { key: 'price', label: 'Your Price', align: 'right', render: (offer) => formatRupees(field(offer, 'pricePaisa')) },
    { key: 'group', label: 'Max Group', align: 'right', render: (offer) => field(offer, 'groupSizeMax') || '—' },
    {
      key: 'active',
      label: 'Listing',
      render: (offer) => (field(offer, 'isActive') === false ? <StatusBadge status="archived" label="Hidden" /> : <StatusBadge status="active" label="Live" />),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      actions: true,
      render: (offer) => (
        <button type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => openEdit(offer)}>
          Edit Price
        </button>
      ),
    },
  ]

  return (
    <Panel
      title="Offered Treks"
      className="dpanel--flush"
      action={
        <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={openNew}>
          Offer A Trek
        </button>
      }
    >
      <QueryState query={query}>
        {offers.length === 0 ? (
          <EmptyState icon="trekking" title="No Treks Offered" body="Choose treks from the catalogue and set your own price per person." />
        ) : (
          <DataTable columns={columns} rows={offers} />
        )}
      </QueryState>

      <Modal
        isOpen={Boolean(form)}
        title={form && form.id ? 'Edit ' + (form.name || 'Trek Offer') : 'Offer A Trek'}
        onClose={() => setForm(null)}
        footer={
          <>
            <button type="button" className="dbtn dbtn--ghost" onClick={() => setForm(null)}>
              Cancel
            </button>
            <button type="submit" form="offer-form" className="dbtn dbtn--dark" disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save Offer'}
            </button>
          </>
        }
      >
        {form && (
          <form id="offer-form" className="dform" onSubmit={save}>
            {!form.id && (
              <Field label="Trek">
                <select className="dinput" value={form.trekId} onChange={(event) => update('trekId', event.target.value)} required>
                  <option value="">Select a trek</option>
                  {catalogue.map((trek) => (
                    <option key={trek.id} value={trek.id}>
                      {trek.name} · {trek.days} days
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div className="dform__row">
              <Field label="Price Per Person (Rs)">
                <input className="dinput" type="number" min="0" step="100" value={form.price} onChange={(event) => update('price', event.target.value)} required />
              </Field>
              <Field label="Max Group Size">
                <input className="dinput" type="number" min="1" max="40" value={form.groupSizeMax} onChange={(event) => update('groupSizeMax', event.target.value)} required />
              </Field>
            </div>
            <label className="dcheck">
              <input type="checkbox" checked={form.isActive} onChange={(event) => update('isActive', event.target.checked)} />
              Show this trek to travellers
            </label>
          </form>
        )}
      </Modal>
    </Panel>
  )
}

// ---------- Guides ----------
function Guides() {
  const query = useApiData('/company/guides')
  const showToast = useToast()
  const [email, setEmail] = useState('')
  const [isSending, setIsSending] = useState(false)
  const guides = listFrom(query.data, 'guides')

  async function invite(event) {
    event.preventDefault()
    setIsSending(true)
    try {
      await api('/company/guides/invite', { method: 'POST', body: { email: email.trim() } })
      showToast('Invitation sent to ' + email.trim() + '.', 'success')
      setEmail('')
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSending(false)
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Guide',
      primary: true,
      render: (guide) => (
        <div>
          <p className="dcell__title">{guideName(guide)}</p>
          <p className="dcell__meta">{guide.email || ''}</p>
        </div>
      ),
    },
    { key: 'licence', label: 'Licence', render: (guide) => firstOf(guide, ['licenceNo']) || '—' },
    {
      key: 'languages',
      label: 'Languages',
      render: (guide) => {
        const languages = guide.languages || []
        return languages.length > 0 ? languages.join(', ') : '—'
      },
    },
    { key: 'status', label: 'Verification', render: (guide) => <StatusBadge status={guideStatus(guide)} /> },
  ]

  return (
    <Panel title="Guides" className="dpanel--flush">
      <form className="dinvite" onSubmit={invite}>
        <input
          className="dinput"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="guide@example.com"
          aria-label="Guide email"
          required
        />
        <button type="submit" className="dbtn dbtn--dark" disabled={isSending}>
          {isSending ? 'Sending…' : 'Invite Guide'}
        </button>
      </form>
      <QueryState query={query}>
        {guides.length === 0 ? (
          <EmptyState icon="users" title="No Guides Yet" body="Invite licensed guides by email. They verify their licence before they can be assigned." />
        ) : (
          <DataTable columns={columns} rows={guides} />
        )}
      </QueryState>
    </Panel>
  )
}

// ---------- Assign guides to bookings ----------
function AssignGuides() {
  const bookingsQuery = useApiData('/bookings/mine')
  const guidesQuery = useApiData('/company/guides')
  const showToast = useToast()
  const [savingId, setSavingId] = useState(null)

  const bookings = []
  for (const booking of listFrom(bookingsQuery.data, 'bookings')) {
    const type = firstOf(booking, ['type', 'bookingType'])
    const isOpen = ['accepted', 'paid', 'in_progress'].includes(booking.status)
    if (isOpen && (type === 'trek' || !type)) {
      bookings.push(booking)
    }
  }
  const verifiedGuides = []
  for (const guide of listFrom(guidesQuery.data, 'guides')) {
    if (guideStatus(guide) === 'approved') {
      verifiedGuides.push(guide)
    }
  }

  async function assign(booking, guideId) {
    if (!guideId) {
      return
    }
    setSavingId(booking.id)
    try {
      await api('/bookings/' + booking.id + '/guide', { method: 'PATCH', body: { guideId: Number(guideId) } })
      showToast('Guide assigned.', 'success')
      bookingsQuery.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setSavingId(null)
    }
  }

  const columns = [
    {
      key: 'booking',
      label: 'Booking',
      primary: true,
      render: (booking) => (
        <div>
          <p className="dcell__title">{bookingTitle(booking)}</p>
          <p className="dcell__meta">{firstOf(booking, ['travellerName']) || 'Booking #' + booking.id}</p>
        </div>
      ),
    },
    { key: 'start', label: 'Starts', render: (booking) => formatDate(field(booking, 'startDate')) },
    { key: 'status', label: 'Status', render: (booking) => <StatusBadge status={booking.status} /> },
    {
      key: 'guide',
      label: 'Guide',
      actions: true,
      render: (booking) => (
        <select
          className="dinput dinput--sm"
          value={field(booking, 'guideId') || ''}
          onChange={(event) => assign(booking, event.target.value)}
          disabled={savingId === booking.id || verifiedGuides.length === 0}
          aria-label={'Guide for ' + bookingTitle(booking)}
        >
          <option value="">{verifiedGuides.length === 0 ? 'No verified guides' : 'Choose guide'}</option>
          {verifiedGuides.map((guide) => (
            <option key={guide.id} value={guide.id}>
              {guideName(guide)}
            </option>
          ))}
        </select>
      ),
    },
  ]

  return (
    <Panel title="Assign Guides" className="dpanel--flush">
      <QueryState query={bookingsQuery}>
        {bookings.length === 0 ? (
          <EmptyState icon="calendar" title="No Trek Bookings To Staff" body="Accepted and paid trek bookings appear here for guide assignment." />
        ) : (
          <DataTable columns={columns} rows={bookings} />
        )}
      </QueryState>
    </Panel>
  )
}

export default function TrekkingPage() {
  const [tab, setTab] = useState('treks')
  return (
    <div className="dpage">
      <PageHeader title="Trekking" description="Your trek offers, guides and guide assignments." />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { value: 'treks', label: 'Offered Treks' },
          { value: 'guides', label: 'Guides' },
          { value: 'assign', label: 'Assign Guides' },
        ]}
      />
      {tab === 'treks' && <OfferedTreks />}
      {tab === 'guides' && <Guides />}
      {tab === 'assign' && <AssignGuides />}
    </div>
  )
}
