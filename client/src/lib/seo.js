// Per-page SEO: title, description, canonical link, Open Graph tags and JSON-LD structured data.
// Usage inside a page: useSeo({ title, description, path, image, jsonLd: [ {...schema} ] })

import { useEffect } from 'react'

const SITE_NAME = 'SubhaYatri'
const SITE_URL = 'https://subhayatri.com'
const DEFAULT_IMAGE = '/images/hero.jpg'

function setMeta(attribute, key, content) {
  let tag = document.head.querySelector('meta[' + attribute + '="' + key + '"]')
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function setCanonical(url) {
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', url)
}

export function useSeo({ title, description, path = '/', image = DEFAULT_IMAGE, jsonLd = [] }) {
  // jsonLd is compared as text so a new array with the same content does not re-run the effect
  const jsonLdText = JSON.stringify(jsonLd)

  useEffect(() => {
    const fullTitle = title + ' | ' + SITE_NAME
    const url = SITE_URL + path
    const imageUrl = SITE_URL + image

    document.title = fullTitle
    setMeta('name', 'description', description)
    setCanonical(url)
    setMeta('property', 'og:type', 'website')
    setMeta('property', 'og:site_name', SITE_NAME)
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:image', imageUrl)
    setMeta('name', 'twitter:card', 'summary_large_image')

    // One script tag per page holds all structured data for that page
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.dataset.pageSeo = 'true'
    script.textContent = jsonLdText
    document.head.appendChild(script)

    return () => script.remove()
  }, [title, description, path, image, jsonLdText])
}

// Builds a schema.org FAQPage from [{ question, answer }]
export function faqSchema(items) {
  const questions = []
  for (const item of items) {
    questions.push({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })
  }
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: questions }
}

export function breadcrumbSchema(items) {
  const list = []
  for (let index = 0; index < items.length; index++) {
    list.push({ '@type': 'ListItem', position: index + 1, name: items[index].name, item: SITE_URL + items[index].path })
  }
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list }
}
