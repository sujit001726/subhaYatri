// Services a business runs (trekking, tours, hotel), each approved separately.
// Shows the status of each one and lets the business ask for a service it does not have yet.
// Also exports ServiceGate, which wraps module pages so only approved services open.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../lib/api.js'
import { useAuth } from '../../../lib/auth.jsx'
import Icon from '../../components/Icon.jsx'
import { ConfirmDialog, EmptyState, PageHeader, StatusBadge, useToast } from '../../components/ui.jsx'
import { errorMessage } from '../../lib.js'

export const SERVICES = [
  { value: 'trekking', label: 'Trekking', icon: 'trekking', text: 'Offer treks at your own price, manage guides and assign them to bookings.' },
  { value: 'tours', label: 'Tours', icon: 'tours', text: 'Publish tour packages. Each package is reviewed before it goes live.' },
  { value: 'hotel', label: 'Hotel', icon: 'hotel', text: 'List properties and rooms with nightly prices and capacity.' },
]

export function serviceStatus(user, service) {
  if (!user || !user.company) {
    return null
  }
  for (const item of user.company.services || []) {
    if (item.service === service) {
      return item.status
    }
  }
  return null
}

// Only renders its children when the service is approved
export function ServiceGate({ service, children }) {
  const { user } = useAuth()
  const status = serviceStatus(user, service)
  if (status === 'approved') {
    return children
  }

  let label = service
  for (const item of SERVICES) {
    if (item.value === service) {
      label = item.label
    }
  }

  let title = label + ' Is Not Active'
  let body = 'Request this service and it will open once SubhaYatri approves it.'
  if (status === 'pending') {
    title = 'Awaiting Approval'
    body = 'Your ' + label.toLowerCase() + ' service is being reviewed. This module opens as soon as it is approved, usually within two working days.'
  }
  if (status === 'rejected') {
    title = label + ' Was Not Approved'
    body = 'Contact SubhaYatri support for the reason and how to apply again.'
  }

  return (
    <div className="dpage">
      <div className="dpanel">
        <EmptyState
          icon={status === 'pending' ? 'approvals' : 'services'}
          title={title}
          body={body}
          action={
            <Link to="/dashboard/services" className="dbtn dbtn--ghost">
              View Services
            </Link>
          }
        />
      </div>
    </div>
  )
}

export default function ServicesPage() {
  const { user, refresh } = useAuth()
  const showToast = useToast()
  const [requested, setRequested] = useState(null)
  const [isBusy, setIsBusy] = useState(false)

  async function confirmRequest() {
    setIsBusy(true)
    try {
      await api('/company/services', { method: 'POST', body: { service: requested.value } })
      showToast(requested.label + ' requested. You will be notified after review.', 'success')
      setRequested(null)
      await refresh()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="dpage">
      <PageHeader title="Services" description="Each service is verified separately and unlocks its own module." />
      <div className="dservices">
        {SERVICES.map((service) => {
          const status = serviceStatus(user, service.value)
          return (
            <article key={service.value} className="dservice">
              <div className="dservice__top">
                <span className="dservice__icon">
                  <Icon name={service.icon} size={22} />
                </span>
                {status ? <StatusBadge status={status} label={status === 'pending' ? 'Awaiting Approval' : undefined} /> : <StatusBadge status="none" label="Not Requested" />}
              </div>
              <h3 className="dservice__title">{service.label}</h3>
              <p className="dservice__text">{service.text}</p>
              <div className="dservice__foot">
                {status === 'approved' && (
                  <Link to={'/dashboard/' + service.value} className="dbtn dbtn--ghost dbtn--sm">
                    Open {service.label}
                  </Link>
                )}
                {status === 'pending' && <span className="dmuted">Review usually takes two working days.</span>}
                {status === 'rejected' && <span className="dmuted">Contact support to apply again.</span>}
                {!status && (
                  <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setRequested(service)}>
                    Request Service
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      <ConfirmDialog
        isOpen={Boolean(requested)}
        title={requested ? 'Request ' + requested.label + '?' : ''}
        body="An administrator will check your registration details before the module opens."
        confirmLabel="Send Request"
        isBusy={isBusy}
        onConfirm={confirmRequest}
        onCancel={() => setRequested(null)}
      />
    </div>
  )
}
