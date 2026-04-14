import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { Search, Send, MessageSquare, Users } from 'lucide-react'

export default function MessagesPage() {
  const [users, setUsers] = useState<any[]>([])
  const [sel, setSel] = useState<any>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [sending, setSending] = useState(false)
  const [broadcastText, setBroadcastText] = useState('')
  const [broadcasting, setBroadcasting] = useState(false)
  const [broadcastDone, setBroadcastDone] = useState(false)
  const [tab, setTab] = useState<'individual'|'broadcast'>('individual')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    supabase.from('profiles')
      .select('id, first_name, last_name, email, phone, role, account_status, avatar_url')
      .neq('role', 'admin')
      .order('first_name')
      .then(({ data }) => setUsers(data ?? []))
  }, [])

  const loadMessages = async (userId: string) => {
    // Chercher une conversation admin-user ou créer via notifications
    const { data } = await supabase.from('notifications')
      .select('*')
      .or(`user_id.eq.${userId}`)
      .eq('type', 'admin_message')
      .order('created_at', { ascending: true })
    setMessages(data ?? [])
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
  }

  const handleSelect = (u: any) => {
    setSel(u)
    loadMessages(u.id)
  }

  const handleSend = async () => {
    if (!text.trim() || !sel || sending) return
    setSending(true)
    await supabase.from('notifications').insert({
      user_id: sel.id,
      type: 'admin_message',
      title: 'Message de Wanilo',
      body: text.trim(),
      data: { from: 'admin', timestamp: new Date().toISOString() },
      is_read: false,
    })
    setText('')
    await loadMessages(sel.id)
    setSending(false)
  }

  const handleBroadcast = async () => {
    if (!broadcastText.trim() || broadcasting) return
    setBroadcasting(true)
    // Envoyer à tous les utilisateurs actifs
    const activeUsers = users.filter(u => u.account_status === 'active')
    const notifications = activeUsers.map(u => ({
      user_id: u.id,
      type: 'admin_message',
      title: 'Message de Wanilo',
      body: broadcastText.trim(),
      data: { from: 'admin', broadcast: true, timestamp: new Date().toISOString() },
      is_read: false,
    }))
    // Insérer par batch de 50
    for (let i = 0; i < notifications.length; i += 50) {
      await supabase.from('notifications').insert(notifications.slice(i, i+50))
    }
    setBroadcastText('')
    setBroadcasting(false)
    setBroadcastDone(true)
    setTimeout(() => setBroadcastDone(false), 4000)
  }

  const filteredUsers = users.filter(u => {
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return u.first_name?.toLowerCase().includes(q) || u.last_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
  })

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Messages</h1>
        <p className="page-subtitle">Communiquez avec les utilisateurs de Wanilo</p>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:8, marginBottom:20 }}>
        <button onClick={() => setTab('individual')} className={`filter-pill ${tab==='individual'?'filter-pill-active':'filter-pill-inactive'}`}>
          Message individuel
        </button>
        <button onClick={() => setTab('broadcast')} className={`filter-pill ${tab==='broadcast'?'filter-pill-active':'filter-pill-inactive'}`}>
          Diffusion à tous ({users.filter(u=>u.account_status==='active').length} actifs)
        </button>
      </div>

      {tab === 'broadcast' ? (
        <div className="card" style={{ padding:28, maxWidth:600 }}>
          <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
            <div style={{ width:44, height:44, borderRadius:12, background:'var(--primary-light)', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Users size={20} color="var(--primary)"/>
            </div>
            <div>
              <h3 style={{ fontWeight:700, fontSize:15, margin:0 }}>Message de diffusion</h3>
              <p style={{ fontSize:12, color:'var(--gray-400)', margin:0 }}>Envoyé à tous les utilisateurs actifs comme notification</p>
            </div>
          </div>
          <textarea
            value={broadcastText}
            onChange={e => setBroadcastText(e.target.value)}
            placeholder="Ex: Wanilo lance une nouvelle fonctionnalité ! Découvrez..."
            className="input-field"
            style={{ height:140, resize:'vertical', marginBottom:16 }}
          />
          {broadcastDone && (
            <div style={{ background:'var(--success-light)', border:'1px solid var(--success-border)', borderRadius:8, padding:'10px 14px', marginBottom:12, fontSize:13, color:'var(--success)', fontWeight:600 }}>
              ✅ Message envoyé à {users.filter(u=>u.account_status==='active').length} utilisateurs actifs !
            </div>
          )}
          <button
            onClick={handleBroadcast}
            disabled={broadcasting || !broadcastText.trim()}
            className="btn btn-primary"
            style={{ width:'100%', justifyContent:'center', padding:13, fontSize:14 }}>
            <Send size={15}/>
            {broadcasting ? 'Envoi en cours...' : `Envoyer à tous les utilisateurs actifs`}
          </button>
        </div>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'300px 1fr', gap:20, height:'calc(100vh - 300px)' }}>
          {/* Liste utilisateurs */}
          <div className="card" style={{ overflow:'hidden', display:'flex', flexDirection:'column' }}>
            <div style={{ padding:'12px 16px', borderBottom:'1px solid var(--gray-100)' }}>
              <div className="search-bar" style={{ margin:0 }}>
                <Search size={14} color="var(--gray-400)"/>
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher..."/>
              </div>
            </div>
            <div style={{ overflow:'auto', flex:1 }}>
              {filteredUsers.map(u => (
                <div key={u.id}
                  onClick={() => handleSelect(u)}
                  style={{ padding:'12px 16px', cursor:'pointer', borderBottom:'1px solid var(--gray-50)', background:sel?.id===u.id?'var(--primary-light)':'white', display:'flex', alignItems:'center', gap:10 }}
                  onMouseEnter={e => { if(sel?.id!==u.id)(e.currentTarget as any).style.background='var(--gray-50)' }}
                  onMouseLeave={e => { if(sel?.id!==u.id)(e.currentTarget as any).style.background='white' }}>
                  <div style={{ width:36, height:36, borderRadius:18, background:sel?.id===u.id?'var(--primary)':'var(--primary-light)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:700, color:sel?.id===u.id?'white':'var(--primary)', flexShrink:0 }}>
                    {u.first_name?.[0]?.toUpperCase()}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ fontSize:13, fontWeight:600, margin:0, color:sel?.id===u.id?'var(--primary)':'var(--gray-900)' }}>{u.first_name} {u.last_name}</p>
                    <p style={{ fontSize:11, color:'var(--gray-400)', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{u.email}</p>
                  </div>
                  <span style={{ fontSize:10, padding:'2px 6px', borderRadius:10, background:u.account_status==='active'?'var(--success-light)':'var(--warning-light)', color:u.account_status==='active'?'var(--success)':'var(--warning)', flexShrink:0 }}>
                    {u.account_status === 'active' ? '●' : '○'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Zone de conversation */}
          <div className="card" style={{ display:'flex', flexDirection:'column', overflow:'hidden' }}>
            {!sel ? (
              <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12 }}>
                <MessageSquare size={40} color="var(--gray-300)"/>
                <p style={{ color:'var(--gray-400)', fontSize:14 }}>Sélectionnez un utilisateur pour lui écrire</p>
              </div>
            ) : (
              <>
                <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--gray-100)', display:'flex', alignItems:'center', gap:12 }}>
                  <div style={{ width:38, height:38, borderRadius:19, background:'var(--primary-light)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, color:'var(--primary)' }}>
                    {sel.first_name?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontWeight:700, fontSize:14, margin:0 }}>{sel.first_name} {sel.last_name}</p>
                    <p style={{ fontSize:11, color:'var(--gray-400)', margin:0 }}>{sel.email} · {sel.role}</p>
                  </div>
                </div>

                {/* Messages */}
                <div style={{ flex:1, overflow:'auto', padding:20, display:'flex', flexDirection:'column', gap:10 }}>
                  {messages.length === 0 ? (
                    <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:8 }}>
                      <MessageSquare size={28} color="var(--gray-300)"/>
                      <p style={{ color:'var(--gray-400)', fontSize:13 }}>Aucun message envoyé à cet utilisateur</p>
                    </div>
                  ) : messages.map(m => (
                    <div key={m.id} style={{ display:'flex', justifyContent:'flex-end' }}>
                      <div style={{ background:'var(--primary)', color:'white', borderRadius:'12px 12px 2px 12px', padding:'10px 14px', maxWidth:'70%' }}>
                        <p style={{ fontSize:13, margin:'0 0 4px', lineHeight:1.5 }}>{m.body}</p>
                        <p style={{ fontSize:10, margin:0, opacity:.7 }}>{new Date(m.created_at).toLocaleString('fr',{hour:'2-digit',minute:'2-digit'})}</p>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef}/>
                </div>

                {/* Input */}
                <div style={{ padding:'12px 16px', borderTop:'1px solid var(--gray-100)', display:'flex', gap:10 }}>
                  <input
                    value={text}
                    onChange={e => setText(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                    placeholder={`Écrire à ${sel.first_name}...`}
                    className="input-field"
                    style={{ flex:1, margin:0 }}
                  />
                  <button
                    onClick={handleSend}
                    disabled={sending || !text.trim()}
                    className="btn btn-primary"
                    style={{ padding:'10px 16px', flexShrink:0 }}>
                    <Send size={15}/>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
