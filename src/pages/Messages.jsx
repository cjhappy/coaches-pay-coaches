import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useEmailPreferences } from '../hooks/useEmailPreferences'
import { recheckUnread } from '../hooks/useUnreadMessages'
import { supabase } from '../lib/supabase'
import SiteNav from '../components/SiteNav'
import ReportButton from '../components/ReportButton'
import ErrorState from '../components/ErrorState'

function MessageEmailSwitch() {
  const { preferences, setPreference } = useEmailPreferences()
  if (!preferences) return null
  return (
    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '10px', color: 'var(--off)', fontSize: '.875rem', cursor: 'pointer' }}>
      Email me new messages
      <input type="checkbox" role="switch" className="switch on-navy" checked={preferences.message_emails} onChange={e => setPreference('message_emails', e.target.checked)} />
    </label>
  )
}

export default function Messages() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [conversations, setConversations] = useState([])
  const [activeConvo, setActiveConvo] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [fetchError, setFetchError] = useState(false)
  const messagesEndRef = useRef(null)
  const isMobile = window.innerWidth <= 768

  useEffect(() => { fetchConversations() }, [])

  useEffect(() => {
    if (activeConvo) {
      fetchMessages(activeConvo.id)
      markAsRead(activeConvo.id)

      const subscription = supabase
        .channel('messages-' + activeConvo.id)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: 'conversation_id=eq.' + activeConvo.id
        }, (payload) => {
          setMessages(prev => {
            const exists = prev.find(m => m.id === payload.new.id)
            if (exists) return prev
            return [...prev, payload.new]
          })
        })
        .subscribe()

      return () => subscription.unsubscribe()
    }
  }, [activeConvo])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function fetchConversations() {
    setFetchError(false)
    const { data, error } = await supabase
      .from('conversations')
      .select('*, buyer:profiles!conversations_buyer_id_fkey(id, full_name, avatar_url), seller:profiles!conversations_seller_id_fkey(id, full_name, avatar_url), listings(id, title, thumbnail_url)')
      .or('buyer_id.eq.' + user.id + ',seller_id.eq.' + user.id)
      .order('updated_at', { ascending: false })

    if (error) { setFetchError(true); setLoading(false); return }
    setConversations(data || [])

    const convoId = searchParams.get('convo')
    if (convoId && data) {
      const found = data.find(c => c.id === convoId)
      if (found) { setActiveConvo(found); setShowChat(true) }
    } else if (data && data.length > 0 && !isMobile) {
      setActiveConvo(data[0])
    }

    setLoading(false)
  }

  async function fetchMessages(convoId) {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', convoId)
      .order('created_at', { ascending: true })
    setMessages(data || [])
  }

  async function markAsRead(convoId) {
    await supabase
      .from('messages')
      .update({ read: true })
      .eq('conversation_id', convoId)
      .neq('sender_id', user.id)
    recheckUnread()
  }

  // Never holds up or fails the message itself
  async function emailRecipient(messageId) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      await fetch('/.netlify/functions/notify-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
        body: JSON.stringify({ messageId }),
      })
    } catch (err) {
      console.error('Message email failed:', err.message)
    }
  }

  async function sendMessage(e) {
    e.preventDefault()
    if (!newMessage.trim() || !activeConvo) return
    setSending(true)

    const optimisticMsg = {
      id: 'temp-' + Date.now(),
      conversation_id: activeConvo.id,
      sender_id: user.id,
      content: newMessage.trim(),
      read: false,
      created_at: new Date().toISOString()
    }

    setMessages(prev => [...prev, optimisticMsg])
    setNewMessage('')

    const { data } = await supabase
      .from('messages')
      .insert({ conversation_id: activeConvo.id, sender_id: user.id, content: optimisticMsg.content })
      .select()
      .single()

    if (data) {
      setMessages(prev => prev.map(m => m.id === optimisticMsg.id ? data : m))
      emailRecipient(data.id)
    }

    await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', activeConvo.id)
    setSending(false)
  }

  async function handleSignOut() {
    await signOut()
    navigate('/auth')
  }

  function getOtherPerson(convo) {
    return user.id === convo.buyer_id ? convo.seller : convo.buyer
  }

  function getInitials(name) {
    return name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '??'
  }

  function selectConvo(convo) {
    setActiveConvo(convo)
    setShowChat(true)
  }

  if (loading) return <div className="page-body" style={{ padding: '4rem 5%', color: 'var(--muted)' }}>Loading...</div>

  return (
    <div className="page-body">
      <SiteNav active="messages" />

      <div style={{ height: 'calc(100vh - 72px - var(--bar))', overflow: 'hidden', display: 'flex' }}>

        {/* Sidebar — hide on mobile when chat is open */}
        <div style={{
          width: isMobile ? '100%' : '320px',
          display: isMobile && showChat ? 'none' : 'flex',
          flexDirection: 'column',
          borderRight: '1px solid var(--border)',
          background: 'var(--navy-mid)',
          overflowY: 'auto',
          flexShrink: 0
        }}>
          <div style={{ padding: '1.25rem', borderBottom: '1px solid var(--border)' }}>
            <h1 style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.2rem', textTransform: 'uppercase' }}>Messages</h1>
            <MessageEmailSwitch />
          </div>

          {fetchError ? (
            <div style={{ padding: '1.5rem' }}>
              <ErrorState message="We couldn't load your messages right now." onRetry={fetchConversations} dark />
            </div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--muted)', fontSize: '.9rem' }}>
              No conversations yet. Message a coach from their profile or a listing page.
            </div>
          ) : (
            conversations.map(convo => {
              const other = getOtherPerson(convo)
              const isActive = activeConvo?.id === convo.id
              return (
                <div
                  key={convo.id}
                  onClick={() => selectConvo(convo)}
                  style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', cursor: 'pointer', background: isActive ? 'var(--navy-light)' : 'transparent', transition: 'background .15s' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '.875rem', color: 'var(--navy)', flexShrink: 0 }}>
                      {getInitials(other?.full_name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '.95rem', textTransform: 'uppercase', marginBottom: '2px' }}>{other?.full_name}</div>
                      {convo.listings?.title && (
                        <div style={{ color: 'var(--muted)', fontSize: '.875rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          re: {convo.listings.title}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Chat — full screen on mobile */}
        {activeConvo && (isMobile ? showChat : true) ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', background: 'var(--navy-mid)', display: 'flex', alignItems: 'center', gap: '12px' }}>
              {isMobile && (
                <button
                  onClick={() => setShowChat(false)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--green)', cursor: 'pointer', fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', paddingRight: '8px' }}
                >
                  ← Back
                </button>
              )}
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '.875rem', color: 'var(--navy)' }}>
                {getInitials(getOtherPerson(activeConvo)?.full_name)}
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 700, fontSize: '1rem', textTransform: 'uppercase' }}>{getOtherPerson(activeConvo)?.full_name}</div>
                {activeConvo.listings?.title && (
                  <div style={{ color: 'var(--muted)', fontSize: '.875rem' }}>re: {activeConvo.listings.title}</div>
                )}
              </div>
              <button
                className="btn btn-ghost"
                style={{ marginLeft: 'auto', padding: '6px 14px', fontSize: '.875rem' }}
                onClick={() => navigate('/coach/' + getOtherPerson(activeConvo)?.id)}
              >
                View Profile
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {messages.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '.9rem', marginTop: '2rem' }}>
                  No messages yet. Start the conversation!
                </div>
              ) : (
                messages.map(msg => {
                  const isMe = msg.sender_id === user.id
                  return (
                    <div key={msg.id} style={{ display: 'flex', justifyContent: isMe ? 'flex-end' : 'flex-start' }}>
                      <div style={{
                        maxWidth: '75%', padding: '.75rem 1rem',
                        borderRadius: isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                        background: isMe ? 'var(--green)' : 'var(--navy-card)',
                        color: isMe ? 'var(--navy)' : 'var(--off)',
                        fontSize: '.9rem', lineHeight: 1.5,
                        border: isMe ? 'none' : '1px solid var(--border)'
                      }}>
                        {msg.content}
                        <div style={{ fontSize: '.875rem', opacity: 0.6, marginTop: '4px', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                          {!isMe && (
                            <ReportButton
                              contentType="message"
                              contentId={msg.id}
                              reportedUserId={msg.sender_id}
                              contentSnapshot={msg.content}
                              dark
                            />
                          )}
                          {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} style={{ padding: '1rem', borderTop: '1px solid var(--border)', background: 'var(--navy-mid)', display: 'flex', gap: '10px' }}>
              <input
                className="form-input"
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-green" disabled={sending || !newMessage.trim()} style={{ padding: '0 20px', flexShrink: 0 }}>
                Send
              </button>
            </form>
          </div>
        ) : !isMobile ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: '1rem' }}>
            Select a conversation to start messaging.
          </div>
        ) : null}
      </div>
    </div>
  )
}