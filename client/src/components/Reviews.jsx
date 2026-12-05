// Verified reviews in two rows that scroll slowly in opposite directions.
// Each row's list is repeated twice so the loop has no visible gap.

import { reviews } from '../data.js'

function ReviewCard({ review }) {
  return (
    <figure className="rcard">
      <p className="rcard__chip">Verified booking · {review.route}</p>
      <blockquote>{review.text}</blockquote>
      <figcaption>
        <strong>{review.name}</strong>
        <span>{review.country} · {review.month}</span>
      </figcaption>
    </figure>
  )
}

function ReviewRow({ items, isReversed }) {
  const doubledItems = [...items, ...items]
  return (
    <div className="marquee">
      <div className={isReversed ? 'marquee__track is-reversed' : 'marquee__track'}>
        {doubledItems.map((review, index) => (
          <ReviewCard review={review} key={index} />
        ))}
      </div>
    </div>
  )
}

export default function Reviews() {
  const firstRow = reviews.slice(0, 3)
  const secondRow = reviews.slice(3)

  return (
    <section className="reviews" id="reviews">
      <div className="container">
        <header className="section-head section-head--split">
          <div>
            <p className="eyebrow eyebrow--dark">Reviews</p>
            <h2 className="h2">Written Only After a Completed Booking</h2>
          </div>
          <p className="muted-dark">Reviews cannot be posted without a finished trip, so every rating reflects a real experience.</p>
        </header>
      </div>

      <ReviewRow items={firstRow} isReversed={false} />
      <ReviewRow items={secondRow} isReversed={true} />
    </section>
  )
}
