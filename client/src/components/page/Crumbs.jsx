// Breadcrumb trail shown above each page title (matches the BreadcrumbList JSON-LD).

import { Link } from 'react-router-dom'

export default function Crumbs({ items }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li key={item.path}>
              {isLast ? <span aria-current="page">{item.name}</span> : <Link to={item.path}>{item.name}</Link>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
