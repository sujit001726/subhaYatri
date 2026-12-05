// Shared dashboard building blocks: headers, stat cards, badges, tables,
// empty / error / loading states, modal, confirm dialog, toasts and form fields.
// Every page uses these so spacing, colours and wording stay consistent.

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon.jsx'
import { statusLabel } from '../lib.js'

// ---------- Page header ----------
export function PageHeader({ title, description, actions }) {
  return (
    <header className="dpage__head">
      <div>
        <h1 className="dpage__title">{title}</h1>
        {description && <p className="dpage__desc">{description}</p>}
      </div>
      {actions && <div className="dpage__actions">{actions}</div>}
    </header>
  )
}

export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={'dpanel ' + className}>
      {title && (
        <div className="dpanel__head">
          <h2 className="dpanel__title">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

// ---------- Stat card ----------
export function StatCard({ label, value, hint, tone }) {
  let className = 'dstat'
  if (tone === 'accent') {
    className += ' dstat--accent'
  }
  return (
    <div className={className}>
      <p className="dstat__label">{label}</p>
      <p className="dstat__value">{value}</p>
      {hint && <p className="dstat__hint">{hint}</p>}
    </div>
  )
}

// ---------- Status badge ----------
// One colour per meaning, used for every status in the product
const STATUS_TONES = {
  success: ['approved', 'completed', 'released', 'active', 'resolved', 'paid', 'refunded', 'synced'],
  progress: ['accepted', 'in_progress', 'acknowledged', 'release_pending', 'paid_held', 'held'],
  danger: ['rejected', 'cancelled', 'suspended', 'open', 'disputed', 'expired', 'failed'],
}

export function StatusBadge({ status, label }) {
  let tone = 'waiting'
  for (const [name, statuses] of Object.entries(STATUS_TONES)) {
    if (statuses.includes(status)) {
      tone = name
    }
  }
  let text = label
  if (!text) {
    text = statusLabel(status)
  }
  return <span className={'dbadge dbadge--' + tone}>{text}</span>
}

// ---------- Data table (becomes stacked cards on phones) ----------
export function DataTable({ columns, rows, rowKey = 'id', rowClassName }) {
  return (
    <div className="dtable-wrap">
      <table className="dtable">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.align === 'right' ? 'is-right' : ''}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            let className = ''
            if (rowClassName) {
              className = rowClassName(row)
            }
            let key = row[rowKey]
            if (key === undefined) {
              key = index
            }
            return (
              <tr key={key} className={className}>
                {columns.map((column) => {
                  let content = row[column.key]
                  if (column.render) {
                    content = column.render(row)
                  }
                  let cellClass = ''
                  if (column.align === 'right') {
                    cellClass = 'is-right'
                  }
                  if (column.primary) {
                    cellClass += ' is-primary'
                  }
                  if (column.actions) {
                    cellClass += ' is-actions'
                  }
                  return (
                    <td key={column.key} data-label={column.label} className={cellClass}>
                      {content}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ---------- Empty, error and loading states ----------
export function EmptyState({ icon = 'overview', title, body, action }) {
  return (
    <div className="dempty">
      <span className="dempty__icon">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="dempty__title">{title}</h3>
      {body && <p className="dempty__body">{body}</p>}
      {action && <div className="dempty__action">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  let title = 'Unable To Load This Section'
  let body = 'Please try again in a moment.'
  if (error && error.message) {
    body = error.message
  }
  if (error && error.status === 404) {
    title = 'This Section Is Not Available Yet'
    body = 'The service behind this page is still being set up. Please check back shortly.'
  }
  if (error && error.status === 403) {
    title = 'Access Restricted'
  }
  return (
    <div className="dempty dempty--error" role="alert">
      <span className="dempty__icon">
        <Icon name="sos" size={22} />
      </span>
      <h3 className="dempty__title">{title}</h3>
      <p className="dempty__body">{body}</p>
      {onRetry && (
        <div className="dempty__action">
          <button type="button" className="dbtn dbtn--ghost" onClick={onRetry}>
            Try Again
          </button>
        </div>
      )}
    </div>
  )
}

export function Skeleton({ rows = 4, height = 56 }) {
  const items = []
  for (let index = 0; index < rows; index++) {
    items.push(<div key={index} className="dskeleton" style={{ height }} />)
  }
  return (
    <div className="dskeleton-list" aria-busy="true" aria-label="Loading">
      {items}
    </div>
  )
}

export function SkeletonStats({ count = 4 }) {
  const items = []
  for (let index = 0; index < count; index++) {
    items.push(<div key={index} className="dskeleton dskeleton--stat" />)
  }
  return <div className="dstats">{items}</div>
}

// Shows a skeleton, an error or the content of one useApiData() query
export function QueryState({ query, skeleton, children }) {
  if (query.isLoading && !query.data) {
    if (skeleton) {
      return skeleton
    }
    return <Skeleton />
  }
  if (query.error) {
    return <ErrorState error={query.error} onRetry={query.reload} />
  }
  return children
}

// ---------- Modal and confirm dialog ----------
export function Modal({ isOpen, title, onClose, children, footer, size }) {
  const panelRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!isOpen) {
      return
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        closeRef.current()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    if (panelRef.current) {
      panelRef.current.focus()
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) {
    return null
  }

  let panelClass = 'dmodal__panel'
  if (size === 'wide') {
    panelClass += ' dmodal__panel--wide'
  }

  return createPortal(
    <div className="dmodal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="dmodal__backdrop" onClick={onClose} />
      <div className={panelClass} ref={panelRef} tabIndex={-1}>
        <div className="dmodal__head">
          <h2 className="dmodal__title">{title}</h2>
          <button type="button" className="dicon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="dmodal__body">{children}</div>
        {footer && <div className="dmodal__foot">{footer}</div>}
      </div>
    </div>,
    document.body
  )
}

export function ConfirmDialog({ isOpen, title, body, confirmLabel = 'Confirm', tone, isBusy, onConfirm, onCancel, children }) {
  let confirmClass = 'dbtn dbtn--dark'
  if (tone === 'danger') {
    confirmClass = 'dbtn dbtn--accent'
  }
  let confirmText = confirmLabel
  if (isBusy) {
    confirmText = 'Working…'
  }
  return (
    <Modal
      isOpen={isOpen}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="dbtn dbtn--ghost" onClick={onCancel} disabled={isBusy}>
            Cancel
          </button>
          <button type="button" className={confirmClass} onClick={onConfirm} disabled={isBusy}>
            {confirmText}
          </button>
        </>
      }
    >
      {body && <p className="dmodal__text">{body}</p>}
      {children}
    </Modal>
  )
}

// ---------- Toasts ----------
const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  function showToast(message, tone = 'neutral') {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current, { id, message, tone }])
    setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, 4200)
  }

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="dtoasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={'dtoast dtoast--' + toast.tone}>
            <span className="dtoast__dot" />
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}

// ---------- Tabs ----------
export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="dtabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={active === tab.value}
          className={active === tab.value ? 'dtab is-active' : 'dtab'}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
          {tab.count !== undefined && <span className="dtab__count">{tab.count}</span>}
        </button>
      ))}
    </div>
  )
}

// ---------- Form fields ----------
export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={'dfield ' + className}>
      <span className="dfield__label">{label}</span>
      {children}
      {error && <span className="dfield__error">{error}</span>}
      {!error && hint && <span className="dfield__hint">{hint}</span>}
    </label>
  )
}

export function KeyValue({ items }) {
  return (
    <dl className="dkv">
      {items.map((item) => (
        <div key={item.label} className="dkv__row">
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
