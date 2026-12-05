// Compact trek card for the listing grid and the "You May Also Like" strip.
// Light card with the photo on top; the photo stays still on hover, only the link pill fills.

import { Link } from 'react-router-dom'
import { formatRupees } from '../../lib/api.js'
import { formatMetres } from './format.js'

export default function TrekCard({ trek, reason }) {
  let image = trek.image
  if (!image) {
    image = '/images/hero.jpg'
  }

  return (
    <Link to={'/treks/' + trek.slug} className="tk">
      <div className="tk__media">
        <img src={image} alt={trek.name + ' trekking route in the ' + trek.region + ' region of Nepal'} loading="lazy" />
        <div className="tk__pills">
          <span className="pill">{trek.level}</span>
          {trek.requiresGuide && <span className="pill pill--light">Guide Required</span>}
        </div>
      </div>
      <div className="tk__body">
        <p className="tk__meta">{trek.region} Region</p>
        <h3 className="tk__name">{trek.name}</h3>
        {reason && <p className="tk__reason">{reason}</p>}
        <dl className="tk__facts">
          <div><dt>Duration</dt><dd>{trek.days} days</dd></div>
          <div><dt>Max Altitude</dt><dd>{formatMetres(trek.maxAltitude)}</dd></div>
          <div><dt>Level</dt><dd>{trek.level}</dd></div>
        </dl>
        <div className="tk__foot">
          <p className="tk__price"><small>From</small> {formatRupees(trek.pricePaisa)}</p>
          <span className="tk__link"><span>View Trek</span><i aria-hidden="true">→</i></span>
        </div>
      </div>
    </Link>
  )
}
