// Notifications for every role: full list with read / unread state.
// Clicking an unread item marks it read; items with a link open that page.

import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api.js'
import { EmptyState, PageHeader, Panel, QueryState, useToast } from '../components/ui.jsx'
import { field, formatDateTime, listFrom, useApiData, errorMessage } from '../lib.js'

export default function NotificationsPage() {
  const query = useApiData('/notifications')
  const navigate = useNavigate()
  const showToast = useToast()
  const notifications = listFrom(query.data, 'notifications')

  let unreadCount = 0
  for (const item of notifications) {
    if (!field(item, 'readAt')) {
      unreadCount += 1
    }
  }

  async function openNotification(item) {
    if (!field(item, 'readAt')) {
      try {
        await api('/notifications/' + item.id + '/read', { method: 'PATCH' })
        query.reload()
      } catch (error) {
        showToast(errorMessage(error), 'danger')
      }
    }
    if (item.link && item.link.startsWith('/')) {
      navigate(item.link)
    }
  }

  async function markAllRead() {
    try {
      await api('/notifications/read-all', { method: 'PATCH' })
      query.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    }
  }

  return (
    <div className="dpage">
      <PageHeader
        title="Notifications"
        description={unreadCount + ' unread of ' + notifications.length + ' notifications'}
        actions={
          unreadCount > 0 && (
            <button type="button" className="dbtn dbtn--ghost" onClick={markAllRead}>
              Mark All Read
            </button>
          )
        }
      />
      <Panel>
        <QueryState query={query}>
          {notifications.length === 0 ? (
            <EmptyState icon="bell" title="No Notifications Yet" body="Booking, payment and approval updates will appear here." />
          ) : (
            <ul className="dlist">
              {notifications.map((item) => {
                const isUnread = !field(item, 'readAt')
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={isUnread ? 'dnote dnote--row is-unread' : 'dnote dnote--row'}
                      onClick={() => openNotification(item)}
                    >
                      <span className="dnote__dot" />
                      <span className="dnote__text">
                        <span className="dnote__title">{item.title}</span>
                        {item.body && <span className="dnote__body">{item.body}</span>}
                      </span>
                      <span className="dnote__time">{formatDateTime(field(item, 'createdAt'))}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </QueryState>
      </Panel>
    </div>
  )
}
