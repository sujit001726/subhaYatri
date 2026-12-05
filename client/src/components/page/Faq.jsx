// Visible FAQ list. The same items feed the FAQPage JSON-LD on the page.

export default function Faq({ items, title = 'Frequently Asked Questions' }) {
  return (
    <section className="pg-section" aria-labelledby="faq-title">
      <div className="container faq">
        <div className="faq__head reveal">
          <p className="eyebrow eyebrow--dark">Answers</p>
          <h2 className="pg-h2" id="faq-title">{title}</h2>
        </div>
        <div className="faq__list">
          {items.map((item) => (
            <details key={item.question} className="faq__item reveal">
              <summary>
                <h3>{item.question}</h3>
                <span className="faq__icon" aria-hidden="true" />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
