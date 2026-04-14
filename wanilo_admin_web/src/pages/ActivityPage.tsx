import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { UserPlus, Navigation, Calendar, MessageCircle, Truck, CheckCircle, XCircle, Wifi, WifiOff, Trash2 } from 'lucide-react'

interface Ev { id:string; time:Date; Icon:any; title:string; detail:string; color:string; bg:string; isNew?:boolean }

const CFG: any = {
  inscription: { Icon:UserPlus, color:'var(--primary)', bg:'var(--primary-light)' },
  trajet:      { Icon:Navigation, color:'var(--success)', bg:'var(--success-light)' },
  reservation: { Icon:Calendar, color:'var(--warning)', bg:'var(--warning-light)' },
  message:     { Icon:MessageCircle, color:'var(--purple)', bg:'var(--purple-light)' },
  conducteur:  { Icon:Truck, color:'#F97316', bg:'#FFF7ED' },
  activation:  { Icon:CheckCircle, color:'var(--success)', bg:'var(--success-light)' },
  suspension:  { Icon:XCircle, color:'var(--danger)', bg:'var(--danger-light)' },
}

function ago(d: Date) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000)
  if (s < 60) return `il y a ${s}s`
  if (s < 3600) return `il y a ${Math.floor(s/60)}min`
  return `il y a ${Math.floor(s/3600)}h`
}

export default function ActivityPage() {
  const [events, setEvents] = useState<Ev[]>([])
  const [connected, setConnected] = useState(false)
  const [total, setTotal] = useState(0)
  const [filter, setFilter] = useState('all')

  const add = (type: string, title: string, detail: string) => {
    const c = CFG[type] ?? CFG.inscription
    const ev: Ev = { id:Math.random().toString(36), time:new Date(), ...c, title, detail, isNew:true }
    setEvents(p => [ev, ...p].slice(0, 200))
    setTotal(n => n + 1)
    setTimeout(() => setEvents(p => p.map(e => e.id === ev.id ? {...e, isNew:false} : e)), 1500)
  }

  useEffect(() => {
    const init = async () => {
      const [pR, tR, bR, dR] = await Promise.all([
        supabase.from('profiles').select('first_name,last_name,email,account_status,created_at').order('created_at',{ascending:false}).limit(10),
        supabase.from('trips').select('origin_address,destination_address,created_at').order('created_at',{ascending:false}).limit(6),
        supabase.from('bookings').select('created_at').order('created_at',{ascending:false}).limit(5),
        supabase.from('driver_applications').select('status,created_at').order('created_at',{ascending:false}).limit(5),
      ])
      const all: Ev[] = []
      pR.data?.forEach(p => { const c=CFG.inscription; all.push({id:Math.random().toString(36),time:new Date(p.created_at),...c,title:'Inscription',detail:`${p.first_name} ${p.last_name}`,isNew:false}) })
      tR.data?.forEach(t => { const c=CFG.trajet; all.push({id:Math.random().toString(36),time:new Date(t.created_at),...c,title:'Trajet publié',detail:`${t.origin_address?.substring(0,40)} → ${t.destination_address?.substring(0,40)}`,isNew:false}) })
      bR.data?.forEach(b => { const c=CFG.reservation; all.push({id:Math.random().toString(36),time:new Date(b.created_at),...c,title:'Réservation',detail:'Nouvelle réservation de place',isNew:false}) })
      dR.data?.forEach(d => { const c=CFG.conducteur; all.push({id:Math.random().toString(36),time:new Date(d.created_at),...c,title:'Dossier conducteur',detail:`Statut : ${d.status}`,isNew:false}) })
      all.sort((a,b) => b.time.getTime() - a.time.getTime())
      setEvents(all.slice(0, 60))
    }
    init()
  }, [])

  useEffect(() => {
    const ch = supabase.channel('activity_final')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'profiles'},p => {
        const u = p.new as any
        add('inscription','Nouvelle inscription',`${u.first_name} ${u.last_name} — ${u.email}`)
      })
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'profiles'},p => {
        const u = p.new as any
        if (u.account_status === 'active') add('activation','Compte activé',`${u.first_name} ${u.last_name}`)
        else if (u.account_status === 'suspended') add('suspension','Compte suspendu',`${u.first_name} ${u.last_name}`)
      })
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'trips'},p => {
        const t = p.new as any
        add('trajet','Trajet publié',`${t.origin_address?.substring(0,45)} → ${t.destination_address?.substring(0,45)}`)
      })
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'bookings'},() => {
        add('reservation','Nouvelle réservation','Un passager vient de réserver une place')
      })
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},p => {
        const m = p.new as any
        add('message','Message envoyé',m.content?.substring(0,60) ?? 'Média partagé')
      })
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'driver_applications'},() => {
        add('conducteur','Dossier conducteur soumis','En attente de validation par un administrateur')
      })
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'driver_applications'},p => {
        const a = p.new as any
        if (a.status === 'approved') add('activation','Conducteur approuvé','Un dossier conducteur a été validé')
        else if (a.status === 'rejected') add('suspension','Conducteur refusé','Un dossier conducteur a été refusé')
      })
      .subscribe(s => setConnected(s === 'SUBSCRIBED'))
    return () => { supabase.removeChannel(ch) }
  }, [])

  const types = ['all','inscription','trajet','reservation','message','conducteur','activation','suspension']
  const filtered = filter === 'all' ? events : events.filter(e => {
    if (filter === 'inscription') return e.title.includes('inscription') || e.title.includes('Inscription')
    if (filter === 'trajet') return e.title.includes('rajet')
    if (filter === 'reservation') return e.title.includes('servation')
    if (filter === 'message') return e.title.includes('essage')
    if (filter === 'conducteur') return e.title.includes('onducteur')
    if (filter === 'activation') return e.title.includes('tiv')
    if (filter === 'suspension') return e.title.includes('suspendu') || e.title.includes('efus')
    return true
  })

  return (
    <div>
      <div className="page-header" style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <h1 className="page-title">Activité en direct</h1>
          <p className="page-subtitle">Tout ce qui se passe sur l'application en temps réel</p>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 14px', background:'white', borderRadius:'var(--radius-md)', border:'1px solid var(--gray-200)', boxShadow:'var(--shadow-sm)' }}>
            {connected ? <Wifi size={14} color="var(--success)"/> : <WifiOff size={14} color="var(--danger)"/>}
            <span style={{ fontSize:12, fontWeight:600, color: connected ? 'var(--success)' : 'var(--danger)' }}>
              {connected ? 'En direct' : 'Déconnecté'}
            </span>
          </div>
          <div style={{ padding:'8px 14px', background:'var(--primary)', color:'white', borderRadius:'var(--radius-md)', fontSize:12, fontWeight:700 }}>
            {total} événements
          </div>
          <button onClick={() => { setEvents([]); setTotal(0) }}
            style={{ width:36, height:36, borderRadius:'var(--radius-md)', background:'white', border:'1px solid var(--gray-200)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'var(--shadow-sm)' }}>
            <Trash2 size={14} color="var(--gray-400)"/>
          </button>
        </div>
      </div>

      {/* Filter pills */}
      <div style={{ display:'flex', gap:8, marginBottom:20, flexWrap:'wrap' }}>
        {[{k:'all',l:'Tout'},{k:'inscription',l:'Inscriptions'},{k:'trajet',l:'Trajets'},{k:'reservation',l:'Réservations'},{k:'message',l:'Messages'},{k:'conducteur',l:'Conducteurs'},{k:'activation',l:'Activations'},{k:'suspension',l:'Suspensions'}].map(({k,l}) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`filter-pill ${filter === k ? 'filter-pill-active' : 'filter-pill-inactive'}`}>{l}
          </button>
        ))}
      </div>

      <style>{`@keyframes slideDown{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:translateY(0)}}`}</style>

      {filtered.length === 0 ? (
        <div className="card" style={{ padding:60, textAlign:'center' }}>
          <div style={{ width:60, height:60, borderRadius:16, background:'var(--gray-100)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
            <Wifi size={28} color="var(--gray-300)"/>
          </div>
          <p style={{ fontWeight:700, fontSize:15, color:'var(--gray-700)', marginBottom:6 }}>En attente d'activité</p>
          <p style={{ fontSize:13, color:'var(--gray-400)' }}>Les actions apparaîtront ici instantanément</p>
        </div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
          {filtered.map((ev, i) => {
            const Icon = ev.Icon
            return (
              <div key={ev.id} className="card" style={{ padding:'14px 20px', display:'flex', alignItems:'center', gap:14, borderLeft:`3px solid ${ev.color}`, animation: ev.isNew ? 'slideDown .3s ease' : 'none', transition:'box-shadow .2s' }}>
                <div style={{ width:40, height:40, borderRadius:10, background:ev.bg, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <Icon size={18} color={ev.color} strokeWidth={2}/>
                </div>
                <div style={{ flex:1, minWidth:0 }}>
                  <p style={{ fontSize:13, fontWeight:600, margin:0, color:'var(--gray-900)' }}>{ev.title}</p>
                  <p style={{ fontSize:12, color:'var(--gray-500)', margin:'2px 0 0', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{ev.detail}</p>
                </div>
                <div style={{ textAlign:'right', flexShrink:0 }}>
                  <p style={{ fontSize:11, color:'var(--gray-400)', margin:0, fontWeight:500 }}>{ago(ev.time)}</p>
                  <p style={{ fontSize:10, color:'var(--gray-300)', margin:'2px 0 0' }}>{ev.time.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})}</p>
                </div>
                {ev.isNew && <div style={{ width:7, height:7, borderRadius:4, background:ev.color, flexShrink:0, animation:'pulse 1s ease' }}/>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
