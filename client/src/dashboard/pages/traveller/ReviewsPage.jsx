// Reviews: travellers rate completed bookings. Every rating comes from a real trip
// and feeds the company's and guide's Trust Score.

import { useState } from 'react'
import { api } from '../../../lib/api.js'
import { EmptyState, Field, Modal, PageHeader, QueryState, Skeleton, StatusBadge, useToast } from '../../components/ui.jsx'
import { bookingTitle, bookingType, errorMessage, field, firstOf, formatDate, listFrom, useApiData } from '../../lib.js'

const RATING_LABELS = ['', 'Poor', 'Below Expectations', 'Good', 'Very Good', 'Excellent']

function StarInput({ value, onChange }) {
  const stars = [1, 2, 3, 4, 5]
  return (
    <div className="dstars" role="radiogroup" aria-label="Rating">
      {stars.map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={star + ' out of 5'}
          className={star <= value ? 'dstar is-on' : 'dstar'}
          onClick={() => onChange(star)}
        >
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="M12 3.5l2.6 5.4 5.9.7-4.4 4 1.2 5.9L12 16.6l-5.3 2.9 1.2-5.9-4.4-4 5.9-.7z" />
          </svg>
        </button>
      ))}
      <span className="dstars__label">{RATING_LABELS[value]}</span>
    </div>
  )
}

export default function ReviewsPage() {
  const query = useApiData('/bookings/mine')
  const showToast = useToast()
  const [target, setTarget] = useState(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [reviewedIds, setReviewedIds] = useState([])

  const completed = []
  for (const booking of listFrom(query.data, 'bookings')) {
    if (booking.status === 'completed') {
      completed.push(booking)
    }
  }

  function isReviewed(booking) {
    if (reviewedIds.includes(booking.id)) {
      return true
    }
    return Boolean(firstOf(booking, ['reviewed', 'hasReview', 'reviewId']))
  }

  function openForm(booking) {
    setTarget(booking)
    setRating(5)
    setComment('')
  }

  async function submit(event) {
    event.preventDefault()
    setIsSaving(true)
    try {
      await api('/reviews', { method: 'POST', body: { bookingId: target.id, rating, comment: comment.trim() } })
      setReviewedIds([...reviewedIds, target.id])
      showToast('Thank you. Your review is published.', 'success')
      setTarget(null)
    } catch (error) {
      if (error.status === 409) {
        setReviewedIds([...reviewedIds, target.id])
        setTarget(null)
      }
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="dpage">
      <PageHeader title="Reviews" description="Rate completed trips. Reviews are only accepted from verified bookings." />
      <QueryState query={query} skeleton={<Skeleton rows={3} height={88} />}>
        {completed.length === 0 ? (
          <div className="dpanel">
            <EmptyState icon="reviews" title="Nothing To Review Yet" body="Once a trek is marked completed you can rate the company and guide here." />
          </div>
        ) : (
          <div className="dpanel dpanel--flush">
            <ul className="drows">
              {completed.map((booking) => (
                <li key={booking.id} className="drow">
                  <div className="drow__main">
                    <p className="drow__title">{bookingTitle(booking)}</p>
                    <p className="drow__meta">
                      {bookingType(booking)} · {formatDate(field(booking, 'endDate'))}
                    </p>
                  </div>
                  {isReviewed(booking) ? (
                    <StatusBadge status="completed" label="Reviewed" />
                  ) : (
                    <button type="button" className="dbtn dbtn--dark dbtn--sm" onClick={() => openForm(booking)}>
                      Write Review
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </QueryState>

      <Modal
        isOpen={Boolean(target)}
        title="Write A Review"
        onClose={() => setTarget(null)}
        footer={
          <>
            <button type="button" className="dbtn dbtn--ghost" onClick={() => setTarget(null)}>
              Cancel
            </button>
            <button type="submit" form="review-form" className="dbtn dbtn--dark" disabled={isSaving}>
              {isSaving ? 'Publishing…' : 'Publish Review'}
            </button>
          </>
        }
      >
        {target && (
          <form id="review-form" className="dform" onSubmit={submit}>
            <p className="dmodal__text">{bookingTitle(target)}</p>
            <StarInput value={rating} onChange={setRating} />
            <Field label="Your Experience" hint="Guide, safety, food, accommodation. Specific details help other travellers.">
              <textarea
                className="dinput dinput--area"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={1500}
                rows={5}
              />
            </Field>
          </form>
        )}
      </Modal>
    </div>
  )
}
