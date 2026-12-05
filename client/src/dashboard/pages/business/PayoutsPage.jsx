// Payouts for a business: advances held by the platform, payments being released,
// and payouts already sent. SubhaYatri releases money only after a trip is completed.

import { formatRupees } from '../../../lib/api.js'
import { DataTable, EmptyState, PageHeader, Panel, QueryState, SkeletonStats, StatCard, StatusBadge } from '../../components/ui.jsx'
import { field, firstOf, formatDate, listFrom, useApiData } from '../../lib.js'

export default function PayoutsPage() {
  const query = useApiData('/payments/mine')
  const payments = listFrom(query.data, 'payments')

  let heldPaisa = 0
  let pendingPaisa = 0
  let releasedPaisa = 0
  for (const payment of payments) {
    const amount = Number(firstOf(payment, ['amountPaisa', 'amount']) || 0)
    if (payment.status === 'paid_held') {
      heldPaisa += amount
    }
    if (payment.status === 'release_pending') {
      pendingPaisa += amount
    }
    if (payment.status === 'released') {
      releasedPaisa += Number(firstOf(payment, ['payoutPaisa', 'amountPaisa', 'amount']) || 0)
    }
  }

  const columns = [
    {
      key: 'booking',
      label: 'Booking',
      primary: true,
      render: (payment) => (
        <div>
          <p className="dcell__title">{firstOf(payment, ['title', 'bookingTitle', 'trekName', 'packageName', 'hotelName']) || 'Booking #' + field(payment, 'bookingId')}</p>
          <p className="dcell__meta">{firstOf(payment, ['travellerName']) || 'Payment #' + payment.id}</p>
        </div>
      ),
    },
    { key: 'date', label: 'Paid On', render: (payment) => formatDate(firstOf(payment, ['paidAt', 'createdAt'])) },
    { key: 'amount', label: 'Amount', align: 'right', render: (payment) => formatRupees(firstOf(payment, ['amountPaisa', 'amount'])) },
    { key: 'status', label: 'Status', render: (payment) => <StatusBadge status={payment.status} label={payment.status === 'paid_held' ? 'Held' : undefined} /> },
  ]

  return (
    <div className="dpage">
      <PageHeader title="Payouts" description="Advances are held safely and released to you after each trip is completed." />
      <QueryState query={query} skeleton={<SkeletonStats count={3} />}>
        <div className="dstats dstats--three">
          <StatCard label="Held By Platform" value={formatRupees(heldPaisa)} hint="Trips not yet completed" />
          <StatCard label="Being Released" value={formatRupees(pendingPaisa)} hint="Approved by SubhaYatri" />
          <StatCard label="Paid Out" value={formatRupees(releasedPaisa)} hint="Sent to your account" />
        </div>
        <Panel title="Payment History" className="dpanel--flush">
          {payments.length === 0 ? (
            <EmptyState icon="payouts" title="No Payments Yet" body="Advances paid by travellers through Khalti will be listed here." />
          ) : (
            <DataTable columns={columns} rows={payments} />
          )}
        </Panel>
      </QueryState>
    </div>
  )
}
