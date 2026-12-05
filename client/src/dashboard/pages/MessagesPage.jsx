// Messages for every role: conversation list and a live thread over Socket.io.
// Each message keeps its original text; a toggle shows the translation into the reader's language.
// On phones the list and the thread are shown one at a time.

import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import Icon from '../components/Icon.jsx'
import { EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui.jsx'
import { field, firstOf, formatDateTime, listFrom, useApiData } from '../lib.js'

const LANGUAGE_KEY = 'sy_chat_language'
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'ne', label: 'Nepali' },
  { value: 'hi', label: 'Hindi' },
  { value: 'zh', label: 'Chinese' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'es', label: 'Spanish' },
  { value: 'ja', label: 'Japanese' },
  { value: 'ko', label: 'Korean' },
]

function readLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    if (saved) {
      return saved
    }
  } catch {
    // Fall back to English below
  }
  return 'en'
}

function partnerName(conversation) {
  const name = firstOf(conversation, ['partnerName', 'otherName', 'title', 'name'])
  if (name) {
    return name
  }
  if (conversation.partner && conversation.partner.fullName) {
    return conversation.partner.fullName
  }
  return 'Conversation #' + conversation.id
}

function lastMessageText(conversation) {
  const last = field(conversation, 'lastMessage')
  if (!last) {
    return 'No messages yet'
  }
  if (typeof last === 'string') {
    return last
  }
  return last.body || 'No messages yet'
}

function Thread({ conversation, socket, isConnected, userId, language, onBack }) {
  const [messages, setMessages] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [draft, setDraft] = useState('')
  const [sendError, setSendError] = useState('')
  const [showTranslations, setShowTranslations] = useState(true)
  const listRef = useRef(null)

  // Load history and join the conversation room
  useEffect(() => {
    let isCancelled = false
    setIsLoading(true)
    setError(null)
    api('/conversations/' + conversation.id + '/messages')
      .then((data) => {
        if (!isCancelled) {
          setMessages(listFrom(data, 'messages'))
        }
      })
      .catch((requestError) => {
        if (!isCancelled) {
          setError(requestError)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false)
        }
      })

    if (socket) {
      socket.emit('join', { conversationId: conversation.id })
    }
    return () => {
      isCancelled = true
    }
  }, [conversation.id, socket])

  // Live messages for this conversation
  useEffect(() => {
    if (!socket) {
      return
    }
    function onMessage(message) {
      const messageConversation = field(message, 'conversationId')
      if (messageConversation && Number(messageConversation) !== Number(conversation.id)) {
        return
      }
      addMessage(message)
    }
    socket.on('message', onMessage)
    return () => socket.off('message', onMessage)
  }, [socket, conversation.id])

  // Keep the newest message in view
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  function addMessage(message) {
    setMessages((current) => {
      for (const existing of current) {
        if (existing.id === message.id) {
          return current
        }
      }
      return [...current, message]
    })
  }

  // Sends over the socket when connected, otherwise through the REST fallback
  async function send(event) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) {
      return
    }
    setDraft('')
    setSendError('')

    if (socket && isConnected) {
      socket.emit('message', { conversationId: conversation.id, body, language }, (reply) => {
        if (reply && reply.error) {
          setSendError(reply.error)
          setDraft(body)
          return
        }
        if (reply && reply.message) {
          addMessage(reply.message)
        }
      })
      return
    }

    try {
      const data = await api('/conversations/' + conversation.id + '/messages', {
        method: 'POST',
        body: { body, language },
      })
      if (data.message) {
        addMessage(data.message)
      }
    } catch (requestError) {
      setSendError(requestError.message)
      setDraft(body)
    }
  }

  return (
    <div className="dchat__thread">
      <div className="dchat__thread-head">
        <button type="button" className="dicon-btn dchat__back" onClick={onBack} aria-label="Back to conversations">
          <Icon name="chevronRight" size={18} />
        </button>
        <div className="dchat__who">
          <p className="dchat__name">{partnerName(conversation)}</p>
          <p className="dchat__status">
            <span className={isConnected ? 'dchat__live is-on' : 'dchat__live'} />
            {isConnected ? 'Live' : 'Offline mode'}
          </p>
        </div>
        <label className="dswitch">
          <input
            type="checkbox"
            checked={showTranslations}
            onChange={(event) => setShowTranslations(event.target.checked)}
          />
          <span className="dswitch__track" />
          <span className="dswitch__label">Translate</span>
        </label>
      </div>

      <div className="dchat__messages" ref={listRef}>
        {isLoading && <Skeleton rows={3} height={44} />}
        {error && <ErrorState error={error} />}
        {!isLoading && !error && messages.length === 0 && (
          <p className="dchat__hint">Send the first message. It will be translated for the other person automatically.</p>
        )}
        {messages.map((message) => {
          const isMine = Number(field(message, 'senderId')) === Number(userId)
          const translations = message.translations || {}
          let translated = ''
          if (message.language !== language && translations[language]) {
            translated = translations[language]
          }
          return (
            <div key={message.id} className={isMine ? 'dmsg is-mine' : 'dmsg'}>
              <div className="dmsg__bubble">
                <p>{message.body}</p>
                {showTranslations && translated && (
                  <p className="dmsg__translation">
                    <Icon name="globe" size={14} />
                    {translated}
                  </p>
                )}
              </div>
              <span className="dmsg__time">
                {formatDateTime(field(message, 'createdAt'))}
                {message.language ? ' · ' + String(message.language).toUpperCase() : ''}
              </span>
            </div>
          )
        })}
      </div>

      {sendError && <p className="dchat__error" role="alert">{sendError}</p>}
      <form className="dchat__composer" onSubmit={send}>
        <input
          className="dinput"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Write a message"
          aria-label="Message"
          maxLength={2000}
        />
        <button type="submit" className="dbtn dbtn--dark dbtn--icon" disabled={!draft.trim()} aria-label="Send">
          <Icon name="send" size={18} />
        </button>
      </form>
    </div>
  )
}

export default function MessagesPage() {
  const { user } = useAuth()
  const query = useApiData('/conversations')
  const conversations = listFrom(query.data, 'conversations')
  const [activeId, setActiveId] = useState(null)
  const [socket, setSocket] = useState(null)
  const [isConnected, setIsConnected] = useState(false)
  const [language, setLanguage] = useState(readLanguage)

  // One socket for the whole page, authenticated by the session cookie
  useEffect(() => {
    const connection = io('/', { withCredentials: true })
    connection.on('connect', () => setIsConnected(true))
    connection.on('disconnect', () => setIsConnected(false))
    connection.on('connect_error', () => setIsConnected(false))
    setSocket(connection)
    return () => {
      connection.disconnect()
    }
  }, [])

  function changeLanguage(value) {
    setLanguage(value)
    try {
      localStorage.setItem(LANGUAGE_KEY, value)
    } catch {
      // Not saved; still used for this visit
    }
  }

  let activeConversation = null
  for (const conversation of conversations) {
    if (conversation.id === activeId) {
      activeConversation = conversation
    }
  }

  let chatClass = 'dchat'
  if (activeConversation) {
    chatClass += ' has-active'
  }

  return (
    <div className="dpage">
      <PageHeader
        title="Messages"
        description="Talk with your trek partners. Messages are translated into your chosen language."
        actions={
          <label className="dselect-inline">
            <Icon name="globe" size={16} />
            <select value={language} onChange={(event) => changeLanguage(event.target.value)} aria-label="My language">
              {LANGUAGES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        }
      />

      {query.isLoading && !query.data && <Skeleton rows={4} height={64} />}
      {query.error && <ErrorState error={query.error} onRetry={query.reload} />}
      {!query.isLoading && !query.error && conversations.length === 0 && (
        <div className="dpanel">
          <EmptyState
            icon="messages"
            title="No Conversations Yet"
            body="A conversation opens when a booking is made, so travellers, companies and guides can talk directly."
          />
        </div>
      )}

      {conversations.length > 0 && (
        <div className={chatClass}>
          <ul className="dchat__list" aria-label="Conversations">
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <button
                  type="button"
                  className={conversation.id === activeId ? 'dconv is-active' : 'dconv'}
                  onClick={() => setActiveId(conversation.id)}
                >
                  <span className="dside__avatar dside__avatar--light">
                    {partnerName(conversation).charAt(0).toUpperCase()}
                  </span>
                  <span className="dconv__text">
                    <span className="dconv__name">{partnerName(conversation)}</span>
                    <span className="dconv__last">{lastMessageText(conversation)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {activeConversation ? (
            <Thread
              conversation={activeConversation}
              socket={socket}
              isConnected={isConnected}
              userId={user.id}
              language={language}
              onBack={() => setActiveId(null)}
            />
          ) : (
            <div className="dchat__placeholder">
              <EmptyState icon="messages" title="Select A Conversation" body="Choose a conversation on the left to read and reply." />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
