// Booking requests for a business: accept or reject new requests,
// start paid trips and mark trips completed so the held payment can be released.

import { useState } from 'react'
import { api, formatRupees } from '../../../lib/api.js'
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  PageHeader,
  Panel,
  QueryState,
  StatusBadge,
  Tabs,
  useToast,
} from '../../components/ui.jsx'
import { bookingTitle, bookingType, errorMessage, field, firstOf, formatDate, listFrom, useApiData } from '../../lib.js'

const FILTERS = [
  { value: 'requested', label: 'New', statuses: ['requested'] },
  { value: 'active', label: 'Active', statuses: ['accepted', 'paid', 'in_progress'] },
  { value: 'closed', label: 'Closed', statuses: ['completed', 'rejected', 'cancelled'] },
]

// Which status change each button makes, and how it is worded
const ACTIONS = {
  accept: { status: 'accepted', label: 'Accept', title: 'Accept This Booking?', body: 'The traveller will be asked to pay the 30% advance through Khalti.' },
  reject: { status: 'rejected', label: 'Reject', title: 'Reject This Booking?', body: 'The traveller will be told the dates are not available. This cannot be undone.' },
  start: { status: 'in_progress', label: 'Start Trip', title: 'Mark Trip As Started?', body: 'Use this on the first day of the trek.' },
  complete: { status: 'completed', label: 'Mark Completed', title: 'Mark Trip As Completed?', body: 'The held payment becomes eligible for release, and the traveller can leave a review.' },
}

export default function RequestsPage() {
  const query = useApiData('/bookings/mine')
  const showToast = useToast()
  const [filter, setFilter] = useState('requested')
  const [pending, setPending] = useState(null)
  const [isBusy, setIsBusy] = useState(false)

  const bookings = listFrom(query.data, 'bookings')
  const counts = {}
  const rowsByFilter = {}
  for (const option of FILTERS) {
    rowsByFilter[option.value] = []
    for (const booking of bookings) {
      if (option.statuses.includes(booking.status)) {
        rowsByFilter[option.value].push(booking)
      }
    }
    counts[option.value] = rowsByFilter[option.value].length
  }
  const rows = rowsByFilter[filter]

  async function confirmAction() {
    setIsBusy(true)
    try {
      await api('/bookings/' + pending.booking.id + '/status', {
        method: 'PATCH',
        body: { status: pending.action.status },
      })
      showToast('Booking updated.', 'success')
      setPending(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsBusy(false)
    }
  }

  function actionButtons(booking) {
    const buttons = []
    if (booking.status === 'requested') {
      buttons.push(
        <button key="reject" type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => setPending({ booking, action: ACTIONS.reject })}>
          Reject
        </button>
      )
      buttons.push(
        <button key="accept" type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setPending({ booking, action: ACTIONS.accept })}>
          Accept
        </button>
      )
    }
    if (booking.status === 'paid') {
      buttons.push(
        <button key="start" type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setPending({ booking, action: ACTIONS.start })}>
          Start Trip
        </button>
      )
    }
    if (booking.status === 'in_progress') {
      buttons.push(
        <button key="complete" type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setPending({ booking, action: ACTIONS.complete })}>
          Mark Completed
        </button>
      )
    }
    if (booking.status === 'accepted') {
      return <span className="dmuted">Awaiting advance</span>
    }
    if (buttons.length === 0) {
      return <span className="dmuted">No action</span>
    }
    return <div className="dactions">{buttons}</div>
  }

  const columns = [
    {
      key: 'booking',
      label: 'Booking',
      primary: true,
      render: (booking) => (
        <div>
          <p className="dcell__title">{bookingTitle(booking)}</p>
          <p className="dcell__meta">
            {bookingType(booking)} · #{booking.id}
          </p>
        </div>
      ),
    },
    {
      key: 'traveller',
      label: 'Traveller',
      render: (booking) => {
        const name = firstOf(booking, ['travellerName', 'customerName']) || 'Traveller'
        const count = firstOf(booking, ['travellersCount', 'travellers']) || 1
        return name + ' · ' + count + (count === 1 ? ' person' : ' people')
      },
    },
    {
      key: 'dates',
      label: 'Dates',
      render: (booking) => formatDate(field(booking, 'startDate')) + ' – ' + formatDate(field(booking, 'endDate')),
    },
    { key: 'total', label: 'Total', align: 'right', render: (booking) => formatRupees(field(booking, 'totalPaisa')) },
    { key: 'status', label: 'Status', render: (booking) => <StatusBadge status={booking.status} /> },
    { key: 'actions', label: 'Actions', align: 'right', actions: true, render: actionButtons },
  ]

  return (
    <div className="dpage">
      <PageHeader title="Booking Requests" description="Reply to new requests quickly. Response time affects your Trust Score." />
      <Tabs
        active={filter}
        onChange={setFilter}
        tabs={FILTERS.map((option) => ({ value: option.value, label: option.label, count: counts[option.value] }))}
      />
      <Panel className="dpanel--flush">
        <QueryState query={query}>
          {rows.length === 0 ? (
            <EmptyState icon="requests" title="Nothing Here" body="Bookings in this group will appear here." />
          ) : (
            <DataTable columns={columns} rows={rows} />
          )}
        </QueryState>
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(pending)}
        title={pending ? pending.action.title : ''}
        body={pending ? pending.action.body : ''}
        confirmLabel={pending ? pending.action.label : ''}
        tone={pending && pending.action.status === 'rejected' ? 'danger' : undefined}
        isBusy={isBusy}
        onConfirm={confirmAction}
        onCancel={() => setPending(null)}
      />
    </div>
  )
}
