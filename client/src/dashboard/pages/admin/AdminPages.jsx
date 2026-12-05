// Admin pages: overview, users, payments (with release and event history) and SOS alerts.
// Approvals live in ApprovalsPage.jsx.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatRupees } from '../../../lib/api.js'
import { BarChart } from '../../components/charts.jsx'
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Panel,
  QueryState,
  Skeleton,
  SkeletonStats,
  StatCard,
  StatusBadge,
  Tabs,
  useToast,
} from '../../components/ui.jsx'
import { errorMessage, field, firstOf, formatDate, formatDateTime, listFrom, statusLabel, useApiData } from '../../lib.js'
import { roleLabel } from '../../navigation.js'

function mapLink(alert) {
  if (!alert.latitude || !alert.longitude) {
    return null
  }
  return 'https://www.openstreetmap.org/?mlat=' + alert.latitude + '&mlon=' + alert.longitude + '#map=13/' + alert.latitude + '/' + alert.longitude
}

function monthLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return String(value)
  }
  return date.toLocaleDateString('en-GB', { month: 'short' })
}

// ---------- SOS list (used on overview and SOS page) ----------
function SosList({ alerts, onAction, busyId }) {
  return (
    <ul className="dsoslist">
      {alerts.map((alert) => {
        const link = mapLink(alert)
        return (
          <li key={alert.id} className={alert.status === 'open' ? 'dsosrow is-open' : 'dsosrow'}>
            <div className="dsosrow__main">
              <p className="dsosrow__title">
                {firstOf(alert, ['userName', 'fullName', 'travellerName']) || 'User #' + field(alert, 'userId')}
                {firstOf(alert, ['trekName', 'bookingTitle']) && <span className="dsosrow__trek"> · {firstOf(alert, ['trekName', 'bookingTitle'])}</span>}
              </p>
              <p className="dsosrow__meta">
                {formatDateTime(field(alert, 'createdAt'))}
                {firstOf(alert, ['userPhone', 'phone']) && ' · ' + firstOf(alert, ['userPhone', 'phone'])}
                {link && (
                  <>
                    {' · '}
                    <a href={link} target="_blank" rel="noreferrer" className="dlink">
                      {Number(alert.latitude).toFixed(4)}, {Number(alert.longitude).toFixed(4)}
                    </a>
                  </>
                )}
              </p>
              {alert.message && <p className="dsosrow__message">{alert.message}</p>}
            </div>
            <div className="dsosrow__side">
              <StatusBadge status={alert.status} />
              {onAction && alert.status === 'open' && (
                <button type="button" className="dbtn dbtn--dark dbtn--sm" disabled={busyId === alert.id} onClick={() => onAction(alert, 'acknowledged')}>
                  Acknowledge
                </button>
              )}
              {onAction && alert.status !== 'resolved' && (
                <button type="button" className="dbtn dbtn--ghost dbtn--sm" disabled={busyId === alert.id} onClick={() => onAction(alert, 'resolved')}>
                  Resolve
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// ---------- Overview ----------
export function AdminOverview() {
  const statsQuery = useApiData('/admin/stats')
  const sosQuery = useApiData('/admin/sos')
  const stats = statsQuery.data || {}

  const chartData = []
  for (const item of field(stats, 'bookingsByMonth') || []) {
    let label = item.label
    if (!label) {
      label = monthLabel(item.month)
    }
    chartData.push({ label, value: Number(item.count) || 0 })
  }

  const openAlerts = []
  for (const alert of listFrom(sosQuery.data, 'alerts')) {
    if (alert.status === 'open') {
      openAlerts.push(alert)
    }
  }

  return (
    <div className="dpage">
      <PageHeader title="Overview" description="Platform activity, payments held by the platform and safety alerts." />

      {openAlerts.length > 0 && (
        <Link to="/dashboard/sos" className="dalert">
          <span className="dalert__pulse" />
          <span className="dalert__text">
            {openAlerts.length} open SOS alert{openAlerts.length === 1 ? '' : 's'} need attention
          </span>
          <span className="dalert__cta">Respond</span>
        </Link>
      )}

      <QueryState query={statsQuery} skeleton={<SkeletonStats />}>
        <div className="dstats">
          <StatCard label="Users" value={stats.users || 0} hint={(stats.companies || 0) + ' companies'} />
          <StatCard label="Bookings" value={stats.bookings || 0} />
          <StatCard label="Held By Platform" value={formatRupees(field(stats, 'heldPaisa'))} hint={'Revenue ' + formatRupees(field(stats, 'revenuePaisa'))} />
          <StatCard
            label="Pending Approvals"
            value={field(stats, 'pendingApprovals') || 0}
            hint={(field(stats, 'openSos') || 0) + ' open SOS'}
            tone={field(stats, 'openSos') > 0 ? 'accent' : undefined}
          />
        </div>

        <div className="dgrid dgrid--wide-left">
          <Panel title="Bookings By Month">
            {chartData.length === 0 ? (
              <EmptyState icon="overview" title="No Bookings Yet" body="Monthly bookings will be charted here." />
            ) : (
              <BarChart data={chartData} />
            )}
          </Panel>
          <Panel title="Open SOS Alerts" action={<Link to="/dashboard/sos" className="dlink">All Alerts</Link>}>
            {sosQuery.isLoading && !sosQuery.data && <Skeleton rows={2} height={56} />}
            {sosQuery.error && <ErrorState error={sosQuery.error} onRetry={sosQuery.reload} />}
            {!sosQuery.isLoading && !sosQuery.error && openAlerts.length === 0 && (
              <EmptyState icon="sos" title="No Open Alerts" body="All trekkers are safe as far as we know." />
            )}
            {openAlerts.length > 0 && <SosList alerts={openAlerts.slice(0, 4)} />}
          </Panel>
        </div>
      </QueryState>
    </div>
  )
}

// ---------- Users ----------
const ROLE_FILTERS = [
  { value: '', label: 'All' },
  { value: 'traveller', label: 'Travellers' },
  { value: 'business', label: 'Businesses' },
  { value: 'guide', label: 'Guides' },
  { value: 'admin', label: 'Admins' },
]

export function UsersPage() {
  const showToast = useToast()
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [target, setTarget] = useState(null)
  const [isBusy, setIsBusy] = useState(false)

  // Wait for typing to pause before searching
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  const query = useApiData('/admin/users?role=' + role + '&q=' + encodeURIComponent(debounced))
  const users = listFrom(query.data, 'users')

  async function confirm() {
    setIsBusy(true)
    try {
      await api('/admin/users/' + target.user.id, { method: 'PATCH', body: { status: target.status } })
      showToast(target.status === 'suspended' ? 'Account suspended.' : 'Account reactivated.', 'success')
      setTarget(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsBusy(false)
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'User',
      primary: true,
      render: (user) => (
        <div>
          <p className="dcell__title">{firstOf(user, ['fullName', 'name'])}</p>
          <p className="dcell__meta">
            {user.email}
            {user.companyName ? ' · ' + user.companyName : ''}
          </p>
        </div>
      ),
    },
    { key: 'role', label: 'Role', render: (user) => roleLabel(user.role) },
    { key: 'joined', label: 'Joined', render: (user) => formatDate(field(user, 'createdAt')) },
    { key: 'status', label: 'Status', render: (user) => <StatusBadge status={user.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      actions: true,
      render: (user) => {
        if (user.role === 'admin') {
          return <span className="dmuted">—</span>
        }
        if (user.status === 'suspended') {
          return (
            <button type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => setTarget({ user, status: 'active' })}>
              Reactivate
            </button>
          )
        }
        return (
          <button type="button" className="dbtn dbtn--ghost dbtn--sm dbtn--danger-text" onClick={() => setTarget({ user, status: 'suspended' })}>
            Suspend
          </button>
        )
      },
    },
  ]

  const isSuspend = target && target.status === 'suspended'

  return (
    <div className="dpage">
      <PageHeader title="Users" description="Search accounts and suspend anyone breaking the platform rules." />
      <div className="dtoolbar">
        <Tabs tabs={ROLE_FILTERS} active={role} onChange={setRole} />
        <input
          type="search"
          className="dinput dtoolbar__search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name or email"
          aria-label="Search users"
        />
      </div>
      <Panel className="dpanel--flush">
        <QueryState query={query}>
          {users.length === 0 ? (
            <EmptyState icon="users" title="No Users Found" body="Try another name, email or role." />
          ) : (
            <DataTable columns={columns} rows={users} />
          )}
        </QueryState>
      </Panel>
      <ConfirmDialog
        isOpen={Boolean(target)}
        title={isSuspend ? 'Suspend This Account?' : 'Reactivate This Account?'}
        body={
          isSuspend
            ? 'The user is signed out and cannot sign in or take bookings until reactivated.'
            : 'The user can sign in and use SubhaYatri again.'
        }
        confirmLabel={isSuspend ? 'Suspend' : 'Reactivate'}
        tone={isSuspend ? 'danger' : undefined}
        isBusy={isBusy}
        onConfirm={confirm}
        onCancel={() => setTarget(null)}
      />
    </div>
  )
}

// ---------- Payments ----------
const PAYMENT_FILTERS = [
  { value: '', label: 'All' },
  { value: 'paid_held', label: 'Held' },
  { value: 'release_pending', label: 'Release Pending' },
  { value: 'released', label: 'Released' },
  { value: 'initiated', label: 'Initiated' },
]

function canRelease(payment) {
  if (typeof payment.canRelease === 'boolean') {
    return payment.canRelease
  }
  const releasable = payment.status === 'paid_held' || payment.status === 'release_pending'
  const bookingStatus = firstOf(payment, ['bookingStatus'])
  return releasable && bookingStatus === 'completed'
}

export function PaymentsPage() {
  const showToast = useToast()
  const [status, setStatus] = useState('')
  const [releaseTarget, setReleaseTarget] = useState(null)
  const [eventsTarget, setEventsTarget] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  const query = useApiData('/admin/payments?status=' + status)
  const payments = listFrom(query.data, 'payments')

  async function release() {
    setIsBusy(true)
    try {
      await api('/admin/payments/' + releaseTarget.id + '/release', { method: 'POST' })
      showToast('Payout released to the company.', 'success')
      setReleaseTarget(null)
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsBusy(false)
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
          <p className="dcell__meta">
            {firstOf(payment, ['companyName']) || 'Company'} · {firstOf(payment, ['travellerName']) || 'Traveller'}
          </p>
        </div>
      ),
    },
    { key: 'amount', label: 'Amount', align: 'right', render: (payment) => formatRupees(firstOf(payment, ['amountPaisa', 'amount'])) },
    {
      key: 'trip',
      label: 'Trip',
      render: (payment) => {
        const bookingStatus = firstOf(payment, ['bookingStatus'])
        return bookingStatus ? statusLabel(bookingStatus) : '—'
      },
    },
    { key: 'status', label: 'Payment', render: (payment) => <StatusBadge status={payment.status} /> },
    { key: 'updated', label: 'Updated', render: (payment) => formatDate(firstOf(payment, ['updatedAt', 'createdAt'])) },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      actions: true,
      render: (payment) => (
        <div className="dactions">
          <button type="button" className="dbtn dbtn--ghost dbtn--sm" onClick={() => setEventsTarget(payment)}>
            History
          </button>
          {canRelease(payment) && (
            <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setReleaseTarget(payment)}>
              Release Payout
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="dpage">
      <PageHeader title="Payments" description="Advances are held until the trip is completed, then released to the company." />
      <Tabs tabs={PAYMENT_FILTERS} active={status} onChange={setStatus} />
      <Panel className="dpanel--flush">
        <QueryState query={query}>
          {payments.length === 0 ? (
            <EmptyState icon="payments" title="No Payments" body="Payments with this status will appear here." />
          ) : (
            <DataTable columns={columns} rows={payments} />
          )}
        </QueryState>
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(releaseTarget)}
        title="Release This Payout?"
        body={
          releaseTarget
            ? formatRupees(firstOf(releaseTarget, ['amountPaisa', 'amount'])) + ' less commission will be paid to ' + (firstOf(releaseTarget, ['companyName']) || 'the company') + '. This is recorded in the payment history.'
            : ''
        }
        confirmLabel="Release Payout"
        isBusy={isBusy}
        onConfirm={release}
        onCancel={() => setReleaseTarget(null)}
      />

      <PaymentEvents payment={eventsTarget} onClose={() => setEventsTarget(null)} />
    </div>
  )
}

// Payment history timeline. Uses events on the payment, or loads them if the API offers it.
function PaymentEvents({ payment, onClose }) {
  // Use the logged events when the API sends them; otherwise rebuild the key steps from the payment itself
  let events = []
  if (payment && Array.isArray(payment.events)) {
    events = payment.events
  } else if (payment) {
    events.push({ toStatus: 'initiated', createdAt: payment.createdAt, note: 'Advance payment started through Khalti.' })
    if (payment.status !== 'initiated') {
      events.push({ fromStatus: 'initiated', toStatus: payment.status, createdAt: payment.updatedAt })
    }
    if (payment.payout) {
      events.push({
        toStatus: 'payout_sent',
        createdAt: payment.payout.releasedAt,
        note: formatRupees(payment.payout.amountPaisa) + ' paid out after ' + formatRupees(payment.payout.commissionPaisa) + ' commission.',
      })
    }
  }

  return (
    <Modal isOpen={Boolean(payment)} title="Payment History" onClose={onClose}>
      {payment && (
        <>
          <p className="dmodal__text">
            Payment #{payment.id} · {formatRupees(firstOf(payment, ['amountPaisa', 'amount']))}
            {payment.pidx ? ' · Khalti ' + payment.pidx : ''}
          </p>
          {events.length === 0 ? (
            <EmptyState icon="payments" title="No Events Recorded" body="Status changes to this payment are logged here." />
          ) : (
            <ol className="devents">
              {events.map((event, index) => (
                <li key={event.id || index}>
                  <span className="devents__dot" />
                  <div>
                    <p className="devents__title">
                      {field(event, 'fromStatus') ? statusLabel(field(event, 'fromStatus')) + ' → ' : ''}
                      {statusLabel(field(event, 'toStatus'))}
                    </p>
                    <p className="devents__meta">
                      {formatDateTime(field(event, 'createdAt'))}
                      {firstOf(event, ['actorName']) ? ' · ' + firstOf(event, ['actorName']) : ''}
                    </p>
                    {event.note && <p className="devents__note">{event.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Modal>
  )
}

// ---------- SOS alerts ----------
const SOS_FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'resolved', label: 'Resolved' },
]

export function SosPage() {
  const query = useApiData('/admin/sos')
  const showToast = useToast()
  const [filter, setFilter] = useState('active')
  const [busyId, setBusyId] = useState(null)
  const alerts = listFrom(query.data, 'alerts')

  const shown = []
  let activeCount = 0
  for (const alert of alerts) {
    const isResolved = alert.status === 'resolved'
    if (!isResolved) {
      activeCount += 1
    }
    if ((filter === 'resolved') === isResolved) {
      shown.push(alert)
    }
  }

  async function updateAlert(alert, status) {
    setBusyId(alert.id)
    try {
      await api('/admin/sos/' + alert.id, { method: 'PATCH', body: { status } })
      showToast('Alert ' + statusLabel(status).toLowerCase() + '.', 'success')
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="dpage">
      <PageHeader title="SOS Alerts" description="Acknowledge an alert as soon as someone is responding, then resolve it when the trekker is safe." />
      <Tabs
        tabs={[
          { value: 'active', label: SOS_FILTERS[0].label, count: activeCount },
          { value: 'resolved', label: SOS_FILTERS[1].label, count: alerts.length - activeCount },
        ]}
        active={filter}
        onChange={setFilter}
      />
      <Panel>
        <QueryState query={query}>
          {shown.length === 0 ? (
            <EmptyState icon="sos" title={filter === 'active' ? 'No Active Alerts' : 'No Resolved Alerts'} body="SOS alerts from trekkers appear here instantly." />
          ) : (
            <SosList alerts={shown} onAction={updateAlert} busyId={busyId} />
          )}
        </QueryState>
      </Panel>
    </div>
  )
}
