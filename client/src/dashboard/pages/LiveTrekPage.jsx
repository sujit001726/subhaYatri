// Live trek tools for travellers and guides: GPS check-in, an offline queue that
// syncs when the phone is back online, a family tracking link and the SOS button.

import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import Icon from '../components/Icon.jsx'
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  QueryState,
  Skeleton,
  StatusBadge,
  useToast,
} from '../components/ui.jsx'
import { bookingTitle, errorMessage, field, formatDate, formatDateTime, listFrom, useApiData } from '../lib.js'

const QUEUE_KEY = 'sy_checkin_queue'
const GPS_OPTIONS = { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }

function readQueue() {
  try {
    const saved = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
    if (Array.isArray(saved)) {
      return saved
    }
  } catch {
    // Broken or blocked storage: start with an empty queue
  }
  return []
}

function writeQueue(queue) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // Storage blocked; queued items stay in memory for this visit
  }
}

// Wraps the callback-based geolocation API in a promise
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This device cannot share its location.'))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, () => {
      reject(new Error('Location permission is needed to check in.'))
    }, GPS_OPTIONS)
  })
}

export default function LiveTrekPage({ title = 'Live Trek', description, allowShare = true }) {
  const bookingsQuery = useApiData('/bookings/mine')
  const showToast = useToast()
  const [selectedId, setSelectedId] = useState(null)
  const [queue, setQueue] = useState(readQueue)
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [note, setNote] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [isSosOpen, setIsSosOpen] = useState(false)
  const [isSendingSos, setIsSendingSos] = useState(false)

  // Treks already under way come first, so they are selected by default
  const liveBookings = []
  const allBookings = listFrom(bookingsQuery.data, 'bookings')
  for (const status of ['in_progress', 'paid']) {
    for (const booking of allBookings) {
      if (booking.status === status) {
        liveBookings.push(booking)
      }
    }
  }

  let bookingId = selectedId
  if (!bookingId && liveBookings.length > 0) {
    bookingId = liveBookings[0].id
  }

  const trackingQuery = useApiData(bookingId ? '/tracking/' + bookingId : null)
  const checkins = listFrom(trackingQuery.data, 'checkins')

  async function syncQueue() {
    const pending = readQueue()
    if (pending.length === 0 || !navigator.onLine) {
      return
    }
    try {
      await api('/tracking/checkins', { method: 'POST', body: pending })
      writeQueue([])
      setQueue([])
      showToast(pending.length + ' saved check-ins synced.', 'success')
      trackingQuery.reload()
    } catch {
      // Still offline or the server is busy; try again on the next online event
    }
  }

  // Track connection state and sync queued check-ins when the phone reconnects
  useEffect(() => {
    function goOnline() {
      setIsOnline(true)
      syncQueue()
    }
    function goOffline() {
      setIsOnline(false)
    }
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    syncQueue()
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  function addToQueue(checkin) {
    const next = [...readQueue(), checkin]
    writeQueue(next)
    setQueue(next)
  }

  async function checkIn() {
    setIsCheckingIn(true)
    try {
      const position = await getPosition()
      const checkin = {
        bookingId,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        recordedAt: new Date().toISOString(),
      }
      if (position.coords.altitude) {
        checkin.altitude = Math.round(position.coords.altitude)
      }
      if (note.trim()) {
        checkin.note = note.trim()
      }

      if (!navigator.onLine) {
        addToQueue(checkin)
        showToast('No signal. Check-in saved and will sync automatically.', 'neutral')
      } else {
        try {
          await api('/tracking/checkins', { method: 'POST', body: checkin })
          showToast('Check-in recorded.', 'success')
          trackingQuery.reload()
        } catch (error) {
          if (error.status) {
            throw error
          }
          addToQueue(checkin)
          showToast('Connection lost. Check-in saved for later.', 'neutral')
        }
      }
      setNote('')
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsCheckingIn(false)
    }
  }

  async function createShareLink() {
    try {
      const data = await api('/tracking/' + bookingId + '/share', { method: 'POST' })
      let url = data.url
      if (url && url.startsWith('/')) {
        url = window.location.origin + url
      }
      setShareUrl(url)
      try {
        await navigator.clipboard.writeText(url)
        showToast('Family link copied to clipboard.', 'success')
      } catch {
        showToast('Family link created.', 'success')
      }
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    }
  }

  async function sendSos() {
    setIsSendingSos(true)
    const body = { message: 'SOS from the trail' }
    if (bookingId) {
      body.bookingId = bookingId
    }
    try {
      const position = await getPosition()
      body.latitude = position.coords.latitude
      body.longitude = position.coords.longitude
    } catch {
      // Send the alert without coordinates rather than not at all
    }
    try {
      await api('/sos', { method: 'POST', body })
      showToast('SOS sent. The SubhaYatri safety team has been alerted.', 'danger')
      setIsSosOpen(false)
    } catch (error) {
      showToast(errorMessage(error) + ' Call 1144 (Tourist Police) if you cannot connect.', 'danger')
    } finally {
      setIsSendingSos(false)
    }
  }

  return (
    <div className="dpage">
      <PageHeader
        title={title}
        description={description || 'Check in along the trail, share your route with family and call for help.'}
        actions={
          <span className={isOnline ? 'dconn is-online' : 'dconn'}>
            <Icon name={isOnline ? 'check' : 'wifiOff'} size={16} />
            {isOnline ? 'Online' : 'Offline'}
          </span>
        }
      />

      <QueryState query={bookingsQuery} skeleton={<Skeleton rows={2} height={160} />}>
        {liveBookings.length === 0 ? (
          <div className="dgrid dgrid--wide-left">
            <div className="dpanel">
              <EmptyState
                icon="live"
                title="No Trek In Progress"
                body="Check-ins open once a booking is paid. The SOS button is always available below."
              />
            </div>
            <SosPanel onOpen={() => setIsSosOpen(true)} />
          </div>
        ) : (
          <div className="dgrid dgrid--wide-left">
            <Panel title="Check In">
              {liveBookings.length > 1 && (
                <label className="dfield">
                  <span className="dfield__label">Trek</span>
                  <select className="dinput" value={bookingId} onChange={(event) => setSelectedId(Number(event.target.value))}>
                    {liveBookings.map((booking) => (
                      <option key={booking.id} value={booking.id}>
                        {bookingTitle(booking)} · {formatDate(field(booking, 'startDate'))}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {liveBookings.length === 1 && (
                <p className="dlive__trek">
                  {bookingTitle(liveBookings[0])}
                  <StatusBadge status={liveBookings[0].status} />
                </p>
              )}
              <label className="dfield">
                <span className="dfield__label">Note (optional)</span>
                <input
                  className="dinput"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="For example: reached Namche, feeling well"
                  maxLength={200}
                />
              </label>
              <div className="dlive__row">
                <button type="button" className="dbtn dbtn--dark dbtn--lg" onClick={checkIn} disabled={isCheckingIn}>
                  <Icon name="checkin" size={18} />
                  {isCheckingIn ? 'Getting Location…' : 'Check In Here'}
                </button>
                {allowShare && (
                  <button type="button" className="dbtn dbtn--ghost dbtn--lg" onClick={createShareLink}>
                    <Icon name="share" size={18} />
                    Share Family Link
                  </button>
                )}
              </div>
              {queue.length > 0 && (
                <p className="dlive__queue">
                  <Icon name="wifiOff" size={16} />
                  {queue.length} check-in{queue.length === 1 ? '' : 's'} saved offline. They sync automatically when you reconnect.
                </p>
              )}
              {shareUrl && (
                <div className="dlive__share">
                  <span className="dfield__label">Family Tracking Link</span>
                  <input className="dinput" value={shareUrl} readOnly onFocus={(event) => event.target.select()} />
                </div>
              )}
            </Panel>

            <SosPanel onOpen={() => setIsSosOpen(true)} />

            <Panel title="Recent Check-ins" className="dgrid__full">
              {trackingQuery.isLoading && !trackingQuery.data && <Skeleton rows={3} height={44} />}
              {trackingQuery.error && <ErrorState error={trackingQuery.error} onRetry={trackingQuery.reload} />}
              {!trackingQuery.isLoading && !trackingQuery.error && checkins.length === 0 && (
                <EmptyState icon="checkin" title="No Check-ins Yet" body="Your first check-in will appear here and on the family link." />
              )}
              {checkins.length > 0 && (
                <ol className="dcheckins">
                  {checkins.map((checkin, index) => {
                    const altitude = field(checkin, 'altitudeM') || checkin.altitude
                    return (
                      <li key={checkin.id || index}>
                        <span className="dcheckins__dot" />
                        <div>
                          <p className="dcheckins__time">{formatDateTime(field(checkin, 'recordedAt'))}</p>
                          <p className="dcheckins__place">
                            {Number(checkin.latitude).toFixed(4)}, {Number(checkin.longitude).toFixed(4)}
                            {altitude ? ' · ' + altitude + ' m' : ''}
                          </p>
                          {checkin.note && <p className="dcheckins__note">{checkin.note}</p>}
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </Panel>
          </div>
        )}
      </QueryState>

      <ConfirmDialog
        isOpen={isSosOpen}
        title="Send An SOS Alert?"
        body="Your location and trek details go to the SubhaYatri safety team and your company immediately. Use this only in an emergency."
        confirmLabel="Send SOS Now"
        tone="danger"
        isBusy={isSendingSos}
        onConfirm={sendSos}
        onCancel={() => setIsSosOpen(false)}
      />
    </div>
  )
}

function SosPanel({ onOpen }) {
  return (
    <section className="dpanel dsos">
      <h2 className="dpanel__title">Emergency</h2>
      <p className="dsos__text">Sends your location to the safety team and your trek company.</p>
      <button type="button" className="dsos__btn" onClick={onOpen}>
        <span>SOS</span>
      </button>
      <p className="dsos__hint">Tourist Police 1144 · Ambulance 102</p>
    </section>
  )
}
