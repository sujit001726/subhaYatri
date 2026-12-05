// Guide dashboard pages: overview, licence verification (upload + OCR check),
// assigned treks and profile. Check-ins reuse the shared Live Trek page.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../../lib/api.js'
import { useAuth } from '../../../lib/auth.jsx'
import Icon from '../../components/Icon.jsx'
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  KeyValue,
  PageHeader,
  Panel,
  QueryState,
  Skeleton,
  SkeletonStats,
  StatCard,
  StatusBadge,
  useToast,
} from '../../components/ui.jsx'
import { bookingTitle, errorMessage, field, firstOf, formatDate, listFrom, statusLabel, useApiData } from '../../lib.js'

const MAX_LICENCE_BYTES = 6 * 1024 * 1024

const VERIFICATION_TEXT = {
  not_submitted: 'Upload your Nepal trekking guide licence to be assigned to treks.',
  pending: 'Your licence is with the SubhaYatri team for review.',
  approved: 'Your licence is verified. Companies can assign you to treks.',
  rejected: 'Your licence could not be verified. Upload a clearer photo or a valid licence.',
  expired: 'Your licence has expired. Upload the renewed licence.',
}

// Guide record from /guide/me, falling back to the summary on the signed-in user
function useGuide() {
  const { user } = useAuth()
  const query = useApiData('/guide/me')
  let guide = null
  if (query.data) {
    guide = query.data.guide || query.data
  }
  let status = 'not_submitted'
  if (guide && field(guide, 'verificationStatus')) {
    status = field(guide, 'verificationStatus')
  } else if (user.guide && user.guide.verificationStatus) {
    status = user.guide.verificationStatus
  }
  return { query, guide, status }
}

// ---------- Overview ----------
export function GuideOverview() {
  const { user } = useAuth()
  const { status } = useGuide()
  const bookingsQuery = useApiData('/bookings/mine')
  const bookings = listFrom(bookingsQuery.data, 'bookings')

  let activeCount = 0
  let completedCount = 0
  let nextTrek = null
  for (const booking of bookings) {
    if (booking.status === 'completed') {
      completedCount += 1
    }
    if (['accepted', 'paid', 'in_progress'].includes(booking.status)) {
      activeCount += 1
      if (!nextTrek || new Date(field(booking, 'startDate')) < new Date(field(nextTrek, 'startDate'))) {
        nextTrek = booking
      }
    }
  }

  const firstName = (user.fullName || '').split(' ')[0]

  return (
    <div className="dpage">
      <PageHeader title={'Welcome Back, ' + firstName} description="Your verification, assigned treks and next departure." />

      {status !== 'approved' && (
        <div className="dbanner">
          <Icon name="licence" />
          <div>
            <p className="dbanner__title">Licence {statusLabel(status)}</p>
            <p className="dbanner__text">{VERIFICATION_TEXT[status]}</p>
          </div>
          <Link to="/dashboard/licence" className="dbtn dbtn--dark dbtn--sm">
            {status === 'pending' ? 'View Status' : 'Verify Licence'}
          </Link>
        </div>
      )}

      <QueryState query={bookingsQuery} skeleton={<SkeletonStats count={3} />}>
        <div className="dstats dstats--three">
          <StatCard label="Verification" value={statusLabel(status)} />
          <StatCard label="Upcoming Treks" value={activeCount} />
          <StatCard label="Completed Treks" value={completedCount} />
        </div>
        <Panel title="Next Departure" action={<Link to="/dashboard/treks" className="dlink">All Treks</Link>}>
          {nextTrek ? (
            <div className="drow drow--plain">
              <div className="drow__main">
                <p className="drow__title">{bookingTitle(nextTrek)}</p>
                <p className="drow__meta">
                  {formatDate(field(nextTrek, 'startDate'))} – {formatDate(field(nextTrek, 'endDate'))} ·{' '}
                  {firstOf(nextTrek, ['travellersCount', 'travellers']) || 1} travellers
                </p>
              </div>
              <StatusBadge status={nextTrek.status} />
            </div>
          ) : (
            <EmptyState icon="trekking" title="No Treks Assigned" body="Companies assign verified guides to their bookings. New assignments appear here." />
          )}
        </Panel>
      </QueryState>
    </div>
  )
}

// ---------- Licence verification ----------
export function LicencePage() {
  const { refresh } = useAuth()
  const { query, guide, status } = useGuide()
  const showToast = useToast()
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [ocr, setOcr] = useState(null)
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [warnings, setWarnings] = useState([])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  function chooseFile(event) {
    const chosen = event.target.files[0]
    if (!chosen) {
      return
    }
    if (!chosen.type.startsWith('image/')) {
      showToast('Please choose a photo of your licence (JPG or PNG).', 'danger')
      return
    }
    if (chosen.size > MAX_LICENCE_BYTES) {
      showToast('The photo is larger than 6 MB. Please choose a smaller one.', 'danger')
      return
    }
    setFile(chosen)
    setPreviewUrl(URL.createObjectURL(chosen))
    setOcr(null)
    setIsConfirmed(false)
  }

  async function upload() {
    setIsUploading(true)
    const form = new FormData()
    form.append('licence', file)
    try {
      const data = await api('/guide/licence', { method: 'POST', body: form })
      setOcr(data.ocr || { rawText: '' })
      if (Array.isArray(data.warnings) && data.warnings.length > 0) {
        setWarnings(data.warnings)
      }
      showToast('Licence read. Please check the details below.', 'success')
      query.reload()
      refresh()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsUploading(false)
    }
  }

  const canUpload = status !== 'approved' && status !== 'pending'
  const showUploader = canUpload || ocr

  let licenceDetails = null
  if (guide) {
    licenceDetails = [
      { label: 'Licence No.', value: field(guide, 'licenceNo') || '—' },
      { label: 'Expiry', value: formatDate(field(guide, 'licenceExpiry')) },
      { label: 'Status', value: <StatusBadge status={status} /> },
    ]
    if (guide.companyName) {
      licenceDetails.push({ label: 'Company', value: guide.companyName })
    }
    if (field(guide, 'rejectionReason')) {
      licenceDetails.push({ label: 'Reason', value: field(guide, 'rejectionReason') })
    }
  }

  return (
    <div className="dpage">
      <PageHeader title="Licence Verification" description="A verified licence is required before companies can assign you to treks." />

      <div className="dbanner dbanner--plain">
        <StatusBadge status={status} />
        <p className="dbanner__text">{VERIFICATION_TEXT[status]}</p>
      </div>

      <div className="dgrid">
        {showUploader && (
          <Panel title="Upload Licence">
            <label className="dupload">
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseFile} />
              {previewUrl ? (
                <img src={previewUrl} alt="Selected licence" className="dupload__preview" />
              ) : (
                <span className="dupload__empty">
                  <Icon name="upload" size={22} />
                  <span className="dupload__title">Choose A Photo</span>
                  <span className="dupload__text">JPG or PNG, up to 6 MB. Photograph the card flat in good light.</span>
                </span>
              )}
            </label>
            <button type="button" className="dbtn dbtn--dark dbtn--block" onClick={upload} disabled={!file || isUploading}>
              {isUploading ? 'Reading Licence…' : 'Upload And Read Licence'}
            </button>
          </Panel>
        )}

        {ocr && (
          <Panel title="Extracted Details">
            <p className="dnote-text">Text read automatically from your photo. Check it carefully before confirming.</p>
            {warnings.map((warning) => (
              <p key={warning} className="dwarning">{warning}</p>
            ))}
            <KeyValue
              items={[
                { label: 'Name', value: ocr.name || 'Not found' },
                { label: 'Licence No.', value: ocr.licenceNo || 'Not found' },
                { label: 'Expiry', value: ocr.expiry || 'Not found' },
              ]}
            />
            {ocr.rawText && <pre className="docr">{ocr.rawText}</pre>}
            {isConfirmed ? (
              <p className="dconfirmed">
                <Icon name="check" size={18} />
                Confirmed and submitted for review.
              </p>
            ) : (
              <div className="dactions">
                <button
                  type="button"
                  className="dbtn dbtn--ghost"
                  onClick={() => {
                    setOcr(null)
                    setFile(null)
                    setPreviewUrl('')
                  }}
                >
                  Upload Again
                </button>
                <button type="button" className="dbtn dbtn--dark" onClick={() => setIsConfirmed(true)}>
                  Details Are Correct
                </button>
              </div>
            )}
          </Panel>
        )}

        {!ocr && (
          <Panel title="Licence On File">
            {query.isLoading && !query.data && <Skeleton rows={3} height={36} />}
            {guide && guide.hasLicenceImage && guide.id && (
              <img src={'/api/guide/licence/' + guide.id + '/image'} alt="Licence photo on file" className="dlicence-photo" />
            )}
            {licenceDetails && <KeyValue items={licenceDetails} />}
            {!query.isLoading && !licenceDetails && (
              <EmptyState icon="licence" title="No Licence On File" body="Upload a photo of your licence to begin verification." />
            )}
          </Panel>
        )}
      </div>
    </div>
  )
}

// ---------- Assigned treks ----------
export function AssignedTreksPage() {
  const query = useApiData('/bookings/mine')
  const showToast = useToast()
  const [target, setTarget] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  const bookings = listFrom(query.data, 'bookings')

  async function markCompleted() {
    setIsBusy(true)
    try {
      await api('/bookings/' + target.id + '/status', { method: 'PATCH', body: { status: 'completed' } })
      showToast('Trek marked completed.', 'success')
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
      key: 'trek',
      label: 'Trek',
      primary: true,
      render: (booking) => (
        <div>
          <p className="dcell__title">{bookingTitle(booking)}</p>
          <p className="dcell__meta">{firstOf(booking, ['companyName']) || 'Booking #' + booking.id}</p>
        </div>
      ),
    },
    { key: 'traveller', label: 'Lead Traveller', render: (booking) => firstOf(booking, ['travellerName']) || '—' },
    { key: 'group', label: 'Group', align: 'right', render: (booking) => firstOf(booking, ['travellersCount', 'travellers']) || 1 },
    { key: 'dates', label: 'Dates', render: (booking) => formatDate(field(booking, 'startDate')) + ' – ' + formatDate(field(booking, 'endDate')) },
    { key: 'status', label: 'Status', render: (booking) => <StatusBadge status={booking.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      actions: true,
      render: (booking) => {
        if (booking.status !== 'in_progress') {
          return <span className="dmuted">—</span>
        }
        return (
          <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => setTarget(booking)}>
            Mark Completed
          </button>
        )
      },
    },
  ]

  return (
    <div className="dpage">
      <PageHeader title="Assigned Treks" description="Treks companies have assigned to you." />
      <Panel className="dpanel--flush">
        <QueryState query={query}>
          {bookings.length === 0 ? (
            <EmptyState icon="trekking" title="No Treks Assigned" body="Once your licence is verified, companies can assign you to bookings." />
          ) : (
            <DataTable columns={columns} rows={bookings} />
          )}
        </QueryState>
      </Panel>
      <ConfirmDialog
        isOpen={Boolean(target)}
        title="Mark Trek As Completed?"
        body="Confirm the group has finished the trek safely. The held payment then becomes eligible for release."
        confirmLabel="Mark Completed"
        isBusy={isBusy}
        onConfirm={markCompleted}
        onCancel={() => setTarget(null)}
      />
    </div>
  )
}

// ---------- Profile ----------
export function GuideProfilePage() {
  const { user } = useAuth()
  const { query, guide } = useGuide()
  const showToast = useToast()
  const [form, setForm] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  // Fill the form once the guide record arrives
  useEffect(() => {
    if (form || query.isLoading) {
      return
    }
    let languages = []
    if (guide && Array.isArray(guide.languages)) {
      languages = guide.languages
    }
    setForm({
      languages: languages.join(', '),
      experienceYears: field(guide, 'experienceYears') || 0,
      bio: (guide && guide.bio) || '',
    })
  }, [guide, query.isLoading, form])

  function update(name, value) {
    setForm({ ...form, [name]: value })
  }

  async function save(event) {
    event.preventDefault()
    setIsSaving(true)
    const languages = []
    for (const part of form.languages.split(',')) {
      if (part.trim()) {
        languages.push(part.trim())
      }
    }
    try {
      await api('/guide/profile', {
        method: 'PATCH',
        body: { languages, experienceYears: Number(form.experienceYears), bio: form.bio.trim() },
      })
      showToast('Profile saved.', 'success')
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="dpage">
      <PageHeader title="Profile" description="Travellers and companies see this when choosing a guide." />
      <div className="dgrid dgrid--wide-left">
        <Panel title="Guide Profile">
          {!form ? (
            <Skeleton rows={3} height={48} />
          ) : (
            <form className="dform" onSubmit={save}>
              <Field label="Languages" hint="Separate with commas, for example: English, Nepali, Hindi">
                <input className="dinput" value={form.languages} onChange={(event) => update('languages', event.target.value)} />
              </Field>
              <Field label="Years Of Experience">
                <input className="dinput" type="number" min="0" max="60" value={form.experienceYears} onChange={(event) => update('experienceYears', event.target.value)} />
              </Field>
              <Field label="About You" hint="Regions you know well, certifications, first aid training.">
                <textarea className="dinput dinput--area" rows={5} maxLength={1500} value={form.bio} onChange={(event) => update('bio', event.target.value)} />
              </Field>
              <div className="dform__foot">
                <button type="submit" className="dbtn dbtn--dark" disabled={isSaving}>
                  {isSaving ? 'Saving…' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}
        </Panel>
        <Panel title="Account">
          <KeyValue
            items={[
              { label: 'Name', value: user.fullName },
              { label: 'Email', value: user.email },
              { label: 'Phone', value: user.phone || '—' },
            ]}
          />
        </Panel>
      </div>
    </div>
  )
}
