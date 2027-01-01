import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useEmailPreferences } from '../hooks/useEmailPreferences'
import { recheckUnread } from '../hooks/useUnreadMessages'
import { supabase } from '../lib/supabase'
import SiteNav from '../components/SiteNav'
import ReportButton from '../components/ReportButton'
import PageTop from '../components/PageTop'
import Avatar from '../components/Avatar'
import { DrawnTile } from '../components/BrandMarks'
import ErrorState from '../components/ErrorState'

function MessageEmailSwitch() {
  const { preferences, setPreference } = useEmailPreferences()
  if (!preferences) return null
  return (
    <label className="msg-email">
      Email me new messages
      <input type="checkbox" role="switch" className="switch" checked={preferences.message_emails} onChange={e => setPreference('message_emails', e.target.checked)} />
    </label>
  )
}

export default function Messages() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [conversations, setConversations] = useState([])
  const [activeConvo, setActiveConvo] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [fetchError, setFetchError] = useState(false)
  const scrollRef = useRef(null)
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
    // Only the chat moves, never the page around it
    const box = scrollRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [messages, showChat])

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

  function getOtherPerson(convo) {
    return user.id === convo.buyer_id ? convo.seller : convo.buyer
  }

  function selectConvo(convo) {
    setActiveConvo(convo)
    setShowChat(true)
  }

  const top = <><Helmet><title>Messages | Coaches Pay Coaches</title></Helmet><SiteNav active="messages" /></>

  if (loading || fetchError || !conversations.length) return (
    <div className="page-body cream-page">
      {top}
      <PageTop title={<>My <em className="mark-swipe">messages</em></>} text="Ask a coach a question, or answer one." />
      <div className="dash-body">
        {loading ? <p className="muted">Loading...</p>
          : fetchError ? <ErrorState message="We couldn't load your messages right now." onRetry={() => { setLoading(true); fetchConversations() }} />
          : (
            <div className="cpc-card msg-none">
              <DrawnTile mark="play" />
              <h2>No messages yet</h2>
              <p>Want to know if a plan fits your team? Open a coach's page and tap Message Coach.</p>
              <Link className="btn btn-green" to="/coaches">Find a Coach</Link>
            </div>
          )}
      </div>
    </div>
  )

  const other = activeConvo && getOtherPerson(activeConvo)
  const Name = isMobile ? 'h1' : 'h2' // on a phone the chat is the whole page
  return (
    <div className="page-body cream-page">
      {top}
      <div className={'msgs' + (showChat ? ' chatting' : '')}>
        <div className="msg-list">
          <div className="msg-list-top">
            <h1>My messages</h1>
            <MessageEmailSwitch />
          </div>
          {conversations.map(convo => {
            const person = getOtherPerson(convo)
            return (
              <button key={convo.id} type="button" aria-current={activeConvo?.id === convo.id ? 'true' : undefined} onClick={() => selectConvo(convo)}>
                <Avatar url={person?.avatar_url} name={person?.full_name} size={46} radius={999} />
                <span><strong>{person?.full_name || 'A coach'}</strong>{convo.listings?.title && <small>About {convo.listings.title}</small>}</span>
              </button>
            )
          })}
        </div>

        {activeConvo ? (
          <section className="msg-chat" aria-label={`Messages with ${other?.full_name || 'a coach'}`}>
            <div className="msg-chat-top">
              <button type="button" className="msg-back" onClick={() => setShowChat(false)}><span aria-hidden="true">‹ </span>All</button>
              <Avatar url={other?.avatar_url} name={other?.full_name} size={42} radius={999} />
              <div>
                <Name>{other?.full_name || 'A coach'}</Name>
                {activeConvo.listings?.title && <Link to={'/listing/' + activeConvo.listings.id}>{activeConvo.listings.title}</Link>}
              </div>
              {other?.id && <Link className="btn btn-ghost-dark" to={'/coach/' + other.id}>See Page</Link>}
            </div>

            <div ref={scrollRef} className="msg-scroll" role="log" tabIndex={0} aria-label="Messages">
              {messages.length === 0 && <p className="muted" style={{ textAlign: 'center', marginTop: '2rem' }}>No messages yet. Say hello.</p>}
              {messages.map(msg => {
                const mine = msg.sender_id === user.id
                return (
                  <div key={msg.id} className={'msg' + (mine ? ' mine' : '')}>
                    <span className="sr-only">{mine ? 'You' : other?.full_name}: </span>
                    {msg.content}
                    <div>
                      {!mine && <ReportButton contentType="message" contentId={msg.id} reportedUserId={msg.sender_id} contentSnapshot={msg.content} />}
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </div>
                  </div>
                )
              })}
            </div>

            <form className="msg-write" onSubmit={sendMessage}>
              <input className="form-input" aria-label="Your message" value={newMessage} onChange={e => setNewMessage(e.target.value)} placeholder="Type a message" />
              <button type="submit" className="btn btn-green" disabled={sending || !newMessage.trim()}>Send</button>
            </form>
          </section>
        ) : <p className="msg-pick muted">Pick a conversation to read it.</p>}
      </div>
    </div>
  )
}
