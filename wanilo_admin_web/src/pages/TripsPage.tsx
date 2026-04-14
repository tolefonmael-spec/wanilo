import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Search, X, Navigation, Clock, CheckCircle, XCircle, Truck, MapPin, Users, CreditCard } from 'lucide-react'

const ST: any = {
  scheduled:       { bg:'var(--primary-light)', c:'var(--primary)', l:'Planifié', Icon:Clock },
  in_progress:     { bg:'var(--success-light)', c:'var(--success)', l:'En cours 🔴', Icon:Truck },
  completed:       { bg:'var(--gray-100)', c:'var(--gray-500)', l:'Terminé', Icon:CheckCircle },
  cancelled:       { bg:'var(--danger-light)', c:'var(--danger)', l:'Annulé', Icon:XCircle },
  driver_departed: { bg:'var(--warning-light)', c:'var(--warning)', l:'En route', Icon:Navigation },
}

export function TripsPage() {
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sel, setSel] = useState<any>(null)
  const [bookings, setBookings] = useState<any[]>([])

  const load = async () => {
    setLoading(true)
    const { data } = await supabase.from('trips')
      .select('*,driver:profiles!trips_driver_id_fkey(first_name,last_name,email,phone,avatar_url)')
      .order('created_at',{ascending:false}).limit(200)
    setTrips(data ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])
  useEffect(() => {
    const ch = supabase.channel('trips_live')
      .on('postgres_changes',{event:'*',schema:'public',table:'trips'},load)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const loadBookings = async (tripId: string) => {
    const { data } = await supabase.from('bookings')
      .select('*,passenger:profiles!bookings_passenger_id_fkey(first_name,last_name,phone,avatar_url),payment:payments(*)')
      .eq('trip_id', tripId).order('created_at',{ascending:true})
    setBookings(data ?? [])
  }

  const openTrip = (t: any) => { setSel(t); loadBookings(t.id) }

  const filtered = trips.filter(t => {
    if (filter !== 'all' && t.status !== filter) return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return t.origin_address?.toLowerCase().includes(q) || t.destination_address?.toLowerCase().includes(q) || (t.driver as any)?.first_name?.toLowerCase().includes(q)
  })

  const inProgress = trips.filter(t => t.status === 'in_progress')
  const bookingStatusCfg:any = {
    pending:{bg:'#FFFBEB',c:'#D97706',l:'En attente'},
    approved:{bg:'#EEF0FF',c:'var(--primary)',l:'Approuvée'},
    confirmed:{bg:'var(--success-light)',c:'var(--success)',l:'Payée'},
    completed:{bg:'var(--gray-100)',c:'var(--gray-500)',l:'Terminée'},
    rejected:{bg:'var(--danger-light)',c:'var(--danger)',l:'Refusée'},
    cancelled:{bg:'var(--gray-100)',c:'var(--gray-500)',l:'Annulée'},
  }

  return (
    <div>
      <div className="page-header" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
        <div>
          <h1 className="page-title">Trajets</h1>
          <p className="page-subtitle">Monitoring et suivi en temps réel</p>
        </div>
        {inProgress.length > 0 && (
          <div style={{display:'flex',alignItems:'center',gap:8,background:'var(--success-light)',border:'1px solid var(--success-border)',borderRadius:'var(--radius-md)',padding:'8px 14px'}}>
            <div style={{width:8,height:8,borderRadius:4,background:'var(--success)',animation:'pulse 1.5s infinite'}}/>
            <span style={{fontSize:13,fontWeight:700,color:'var(--success)'}}>{inProgress.length} trajet(s) en cours</span>
          </div>
        )}
      </div>

      {/* Trajets en cours - live */}
      {inProgress.length > 0 && (
        <div style={{marginBottom:24}}>
          <h2 style={{fontSize:14,fontWeight:700,color:'var(--gray-700)',marginBottom:12,display:'flex',alignItems:'center',gap:8}}>
            <span style={{width:8,height:8,borderRadius:4,background:'var(--danger)',display:'inline-block',animation:'pulse 1.5s infinite'}}/>
            En cours maintenant
          </h2>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:12}}>
            {inProgress.map(t => {
              const d = t.driver as any
              return (
                <div key={t.id} className="card" style={{padding:16,cursor:'pointer',borderLeft:'3px solid var(--success)'}} onClick={() => openTrip(t)}>
                  <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    {d?.avatar_url ? <img src={d.avatar_url} style={{width:36,height:36,borderRadius:18,objectFit:'cover'}}/> :
                      <div style={{width:36,height:36,borderRadius:18,background:'var(--primary-light)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,fontWeight:700,color:'var(--primary)'}}>{d?.first_name?.[0]}</div>}
                    <div>
                      <p style={{fontSize:13,fontWeight:700,margin:0}}>{d?.first_name} {d?.last_name}</p>
                      <p style={{fontSize:11,color:'var(--gray-400)',margin:0}}>{d?.phone}</p>
                    </div>
                    <span className="badge badge-active" style={{marginLeft:'auto'}}>En cours</span>
                  </div>
                  <div style={{background:'var(--gray-50)',borderRadius:'var(--radius-md)',padding:'10px 12px'}}>
                    <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}>
                      <div style={{width:8,height:8,borderRadius:4,background:'var(--primary)',flexShrink:0}}/>
                      <p style={{fontSize:12,margin:0,color:'var(--gray-700)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.origin_address}</p>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:6}}>
                      <div style={{width:8,height:8,borderRadius:4,background:'var(--danger)',flexShrink:0}}/>
                      <p style={{fontSize:12,margin:0,color:'var(--gray-700)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.destination_address}</p>
                    </div>
                  </div>
                  <div style={{display:'flex',justifyContent:'space-between',marginTop:10}}>
                    <span style={{fontSize:11,color:'var(--gray-400)'}}>{t.booked_seats}/{t.available_seats} places</span>
                    <span style={{fontSize:12,fontWeight:700,color:'var(--primary)'}}>{t.price_per_seat?.toLocaleString()} FCFA/place</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
        <button onClick={() => setFilter('all')} className={`filter-pill ${filter==='all'?'filter-pill-active':'filter-pill-inactive'}`}>Tous — {trips.length}</button>
        {['scheduled','in_progress','completed','cancelled'].map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`filter-pill ${filter===s?'filter-pill-active':'filter-pill-inactive'}`}>{ST[s]?.l ?? s}</button>
        ))}
      </div>

      <div className="search-bar" style={{marginBottom:20}}>
        <Search size={15} color="var(--gray-400)"/>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Origine, destination, conducteur..."/>
        {search && <button onClick={() => setSearch('')} style={{background:'none',border:'none',cursor:'pointer',display:'flex'}}><X size={14} color="var(--gray-400)"/></button>}
      </div>

      {loading ? <div style={{textAlign:'center',padding:60,color:'var(--gray-400)'}}>Chargement...</div> : (
        <div className="card" style={{overflow:'hidden'}}>
          <table style={{width:'100%'}}>
            <thead>
              <tr>{['Trajet','Conducteur','Départ','Places','Prix/place','Statut',''].map(h => <th key={h} className="table-header">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const cfg = ST[t.status] ?? ST.scheduled; const d = t.driver as any
                const Icon = cfg.Icon
                return <tr key={t.id} className="table-row">
                  <td className="table-cell">
                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                      <div style={{width:32,height:32,borderRadius:8,background:cfg.bg,display:'flex',alignItems:'center',justifyContent:'center'}}>
                        <Icon size={14} color={cfg.c}/>
                      </div>
                      <div>
                        <p style={{fontSize:12,fontWeight:600,margin:0,color:'var(--gray-900)',maxWidth:150,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.origin_address?.substring(0,22)}...</p>
                        <p style={{fontSize:11,color:'var(--gray-400)',margin:'2px 0 0'}}>→ {t.destination_address?.substring(0,22)}...</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell">
                    <p style={{fontSize:13,fontWeight:600,margin:0}}>{d?.first_name} {d?.last_name}</p>
                    <p style={{fontSize:11,color:'var(--gray-400)',margin:0}}>{d?.phone ?? '—'}</p>
                  </td>
                  <td className="table-cell">
                    <p style={{fontSize:12,color:'var(--gray-700)',margin:0}}>{new Date(t.departure_time).toLocaleDateString('fr',{day:'2-digit',month:'short'})}</p>
                    <p style={{fontSize:11,color:'var(--gray-400)',margin:0}}>{new Date(t.departure_time).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})}</p>
                  </td>
                  <td className="table-cell" style={{fontSize:13,color:'var(--gray-700)'}}>{t.booked_seats ?? 0}/{t.available_seats}</td>
                  <td className="table-cell" style={{fontSize:13,fontWeight:700}}>{t.price_per_seat?.toLocaleString()} FCFA</td>
                  <td className="table-cell"><span className="badge" style={{background:cfg.bg,color:cfg.c}}>{cfg.l}</span></td>
                  <td className="table-cell">
                    <button onClick={() => openTrip(t)} className="btn btn-ghost" style={{padding:'6px 12px',fontSize:12}}>Détails</button>
                  </td>
                </tr>
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <div style={{textAlign:'center',padding:40,color:'var(--gray-400)'}}>Aucun trajet trouvé</div>}
        </div>
      )}

      {/* Side panel détail trajet */}
      {sel && (
        <>
          <div className="overlay" onClick={() => setSel(null)}/>
          <div className="side-panel">
            <div style={{padding:'24px 24px 20px',borderBottom:'1px solid var(--gray-100)',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <h2 style={{fontSize:17,fontWeight:800}}>Détail du trajet</h2>
              <button onClick={() => setSel(null)} style={{width:30,height:30,borderRadius:8,background:'var(--gray-100)',border:'none',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}><X size={14} color="var(--gray-500)"/></button>
            </div>
            <div style={{padding:24,display:'flex',flexDirection:'column',gap:18}}>
              {/* Status live */}
              {(()=>{const cfg=ST[sel.status]??ST.scheduled;const Icon=cfg.Icon;return(
                <div style={{display:'flex',alignItems:'center',gap:10,background:cfg.bg,borderRadius:'var(--radius-md)',padding:'12px 16px',border:`1px solid ${cfg.c}30`}}>
                  {sel.status==='in_progress'&&<div style={{width:8,height:8,borderRadius:4,background:'var(--success)',animation:'pulse 1s infinite'}}/>}
                  <Icon size={16} color={cfg.c}/>
                  <span style={{fontWeight:700,color:cfg.c,fontSize:14}}>{cfg.l}</span>
                </div>
              )})()}

              {/* Route */}
              <div style={{background:'var(--gray-50)',borderRadius:'var(--radius-md)',padding:14}}>
                <div style={{display:'flex',alignItems:'flex-start',gap:10,marginBottom:12}}>
                  <div style={{display:'flex',flexDirection:'column',alignItems:'center',paddingTop:4}}>
                    <div style={{width:10,height:10,borderRadius:5,background:'var(--primary)'}}/>
                    <div style={{width:2,height:24,background:'var(--gray-200)',margin:'3px 0'}}/>
                    <div style={{width:10,height:10,borderRadius:5,background:'var(--danger)'}}/>
                  </div>
                  <div style={{flex:1}}>
                    <p style={{fontSize:13,fontWeight:600,margin:'0 0 14px',color:'var(--gray-900)'}}>{sel.origin_address}</p>
                    <p style={{fontSize:13,fontWeight:600,margin:0,color:'var(--gray-900)'}}>{sel.destination_address}</p>
                  </div>
                </div>
                {[
                  ['Départ',new Date(sel.departure_time).toLocaleString('fr',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})],
                  ['RDV',sel.meeting_point??'—'],
                  ['Places',`${sel.booked_seats??0}/${sel.available_seats} réservées`],
                  ['Prix/place',`${sel.price_per_seat?.toLocaleString()} FCFA`],
                ].map(([l,v])=>(
                  <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderTop:'1px solid var(--gray-100)'}}>
                    <span style={{fontSize:12,color:'var(--gray-500)'}}>{l}</span>
                    <span style={{fontSize:12,fontWeight:600,color:'var(--gray-800)'}}>{v}</span>
                  </div>
                ))}
              </div>

              {/* Réservations */}
              <div>
                <h3 style={{fontSize:13,fontWeight:700,color:'var(--gray-700)',marginBottom:10}}>Réservations ({bookings.length})</h3>
                {bookings.length === 0 ? (
                  <p style={{fontSize:12,color:'var(--gray-400)',textAlign:'center',padding:20}}>Aucune réservation</p>
                ) : bookings.map(b => {
                  const p = b.passenger; const bCfg = bookingStatusCfg[b.status]??bookingStatusCfg.pending
                  return (
                    <div key={b.id} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',background:'var(--gray-50)',borderRadius:'var(--radius-md)',marginBottom:6}}>
                      {p?.avatar_url?<img src={p.avatar_url} style={{width:32,height:32,borderRadius:16,objectFit:'cover'}}/>:
                        <div style={{width:32,height:32,borderRadius:16,background:'var(--primary-light)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,color:'var(--primary)'}}>{p?.first_name?.[0]}</div>}
                      <div style={{flex:1}}>
                        <p style={{fontSize:12,fontWeight:600,margin:0}}>{p?.first_name} {p?.last_name}</p>
                        <p style={{fontSize:11,color:'var(--gray-400)',margin:0}}>{b.seats_booked} place(s) • {b.total_price?.toLocaleString()} FCFA</p>
                      </div>
                      <span style={{fontSize:10,padding:'2px 8px',borderRadius:20,background:bCfg.bg,color:bCfg.c,fontWeight:700,whiteSpace:'nowrap'}}>{bCfg.l}</span>
                      {b.payment && <span style={{fontSize:10,padding:'2px 7px',borderRadius:20,background:'var(--success-light)',color:'var(--success)',fontWeight:700}}>💳</span>}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </>
      )}
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
    </div>
  )
}

export function SettingsPage({ role }: { role: string }) {
  const [settings, setSettings] = useState<any>(null)
  const [commission, setCommission] = useState('10')
  const [trial, setTrial] = useState('14')
  const [meeting, setMeeting] = useState('20')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    supabase.from('app_settings').select('*').single().then(({ data }) => {
      if (data) { setSettings(data); setCommission(String(data.platform_commission_percent)); setTrial(String(data.trial_duration_days)); setMeeting(String(data.max_meeting_time_minutes)) }
    })
  }, [])

  const save = async () => {
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    const upd = { platform_commission_percent:parseFloat(commission), trial_duration_days:parseInt(trial), max_meeting_time_minutes:parseInt(meeting), updated_by:user?.id??null, updated_at:new Date().toISOString() }
    if (settings?.id) await supabase.from('app_settings').update(upd).eq('id',settings.id)
    else await supabase.from('app_settings').insert(upd)
    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 3000)
  }

  const Block = ({ title, sub, children }: any) => (
    <div className="card" style={{padding:24}}>
      <h3 style={{fontSize:14,fontWeight:700,color:'var(--gray-800)',marginBottom:4}}>{title}</h3>
      <p style={{fontSize:12,color:'var(--gray-400)',marginBottom:20}}>{sub}</p>
      {children}
    </div>
  )
  const inp: React.CSSProperties = {width:'100%',padding:'14px',borderRadius:'var(--radius-md)',border:'1.5px solid var(--gray-200)',fontSize:28,fontWeight:800,textAlign:'center',color:'var(--gray-900)',outline:'none',background:'var(--gray-50)'}

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Paramètres</h1>
        <p className="page-subtitle">Règles financières et opérationnelles de Wanilo</p>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,maxWidth:860,marginBottom:28}}>
        <Block title="Commission plateforme" sub="Pourcentage prélevé sur chaque trajet">
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:12}}>
            <input type="number" min="1" max="50" step="0.5" value={commission} onChange={e=>setCommission(e.target.value)} style={inp}/>
            <span style={{fontSize:28,fontWeight:800,color:'var(--primary)'}}>%</span>
          </div>
          <div style={{background:'var(--success-light)',borderRadius:'var(--radius-md)',padding:'12px 14px',border:'1px solid var(--success-border)'}}>
            <p style={{fontSize:12,color:'#065F46',margin:0}}>
              Trajet 5 000 FCFA → Wanilo : <strong>{Math.round(5000*parseFloat(commission||'10')/100).toLocaleString()} FCFA</strong> — Conducteur : <strong>{Math.round(5000*(1-parseFloat(commission||'10')/100)).toLocaleString()} FCFA</strong>
            </p>
          </div>
        </Block>
        <Block title="Numéro de paiement Wanilo" sub="Numéro qui reçoit tous les paiements">
          <div style={{background:'var(--primary-light)',borderRadius:'var(--radius-md)',padding:20,textAlign:'center',border:'1px solid var(--primary-border)'}}>
            <p style={{fontSize:11,color:'var(--gray-500)',marginBottom:4}}>Numéro officiel</p>
            <p style={{fontSize:24,fontWeight:900,color:'var(--primary)',letterSpacing:2}}>+229 01 50 08 23 88</p>
            <p style={{fontSize:11,color:'var(--gray-400)',marginTop:4}}>MTN MoMo · Moov Money · Celtis Cash</p>
          </div>
        </Block>
        <Block title="Période d'essai" sub="Durée avant inscription complète">
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:10}}>
            <input type="number" min="1" max="90" value={trial} onChange={e=>setTrial(e.target.value)} style={inp}/>
            <span style={{fontSize:16,fontWeight:700,color:'var(--gray-500)'}}>jours</span>
          </div>
        </Block>
        <Block title="Temps de rencontre max" sub="Au point de rendez-vous">
          <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:10}}>
            <input type="number" min="5" max="60" value={meeting} onChange={e=>setMeeting(e.target.value)} style={inp}/>
            <span style={{fontSize:16,fontWeight:700,color:'var(--gray-500)'}}>min</span>
          </div>
        </Block>
      </div>
      <div style={{display:'flex',alignItems:'center',gap:16}}>
        <button onClick={save} disabled={saving} className="btn btn-primary" style={{padding:'12px 28px',fontSize:14}}>
          {saving ? 'Enregistrement...' : 'Enregistrer'}
        </button>
        {saved && <span style={{fontSize:13,fontWeight:600,color:'var(--success)'}}>✓ Sauvegardé</span>}
      </div>
    </div>
  )
}

export function ManagersPage() {
  const [managers, setManagers] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [sel, setSel] = useState('')
  const [acting, setActing] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [toast, setToast] = useState('')
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000) }

  const load = async () => {
    setLoading(true)
    const [mR, uR] = await Promise.all([
      supabase.from('profiles').select('*').in('role',['manager','admin']).order('created_at',{ascending:false}),
      supabase.from('profiles').select('id,first_name,last_name,email').eq('role','passenger').order('first_name'),
    ])
    setManagers(mR.data ?? []); setUsers(uR.data ?? []); setLoading(false)
  }
  useEffect(() => { load() }, [])

  const promote = async () => {
    if (!sel) return; setActing(true)
    await supabase.from('profiles').update({role:'manager'}).eq('id',sel)
    await load(); setShowModal(false); setSel(''); setActing(false); showToast('Gérant ajouté !')
  }
  const demote = async (id: string, name: string) => {
    if (!confirm(`Révoquer ${name} ?`)) return; setActing(true)
    await supabase.from('profiles').update({role:'passenger'}).eq('id',id)
    await load(); setActing(false)
  }

  return (
    <div>
      {toast && <div style={{position:'fixed',top:20,right:20,background:'var(--gray-900)',color:'white',padding:'12px 20px',borderRadius:'var(--radius-md)',fontSize:13,fontWeight:600,zIndex:9999}}>{toast}</div>}
      <div className="page-header" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
        <div><h1 className="page-title">Gérants</h1><p className="page-subtitle">Équipe administrative Wanilo</p></div>
        <button onClick={() => setShowModal(true)} className="btn btn-primary">+ Ajouter</button>
      </div>
      {loading ? <div style={{textAlign:'center',padding:60,color:'var(--gray-400)'}}>Chargement...</div> : (
        <div className="card" style={{overflow:'hidden'}}>
          <table style={{width:'100%'}}>
            <thead><tr>{['Membre','Email','Rôle','Depuis',''].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
            <tbody>
              {managers.map(m => (
                <tr key={m.id} className="table-row">
                  <td className="table-cell">
                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                      <div style={{width:36,height:36,borderRadius:10,background:m.role==='admin'?'var(--primary-light)':'#FFFBEB',display:'flex',alignItems:'center',justifyContent:'center',fontSize:14,fontWeight:700,color:m.role==='admin'?'var(--primary)':'#D97706'}}>
                        {m.first_name?.[0]?.toUpperCase()}
                      </div>
                      <span style={{fontSize:13,fontWeight:600}}>{m.first_name} {m.last_name}</span>
                    </div>
                  </td>
                  <td className="table-cell" style={{fontSize:13,color:'var(--gray-500)'}}>{m.email}</td>
                  <td className="table-cell"><span className={`badge ${m.role==='admin'?'badge-admin':'badge-manager'}`}>{m.role==='admin'?'Admin':'Gérant'}</span></td>
                  <td className="table-cell" style={{fontSize:12,color:'var(--gray-400)'}}>{new Date(m.created_at).toLocaleDateString('fr',{day:'2-digit',month:'short',year:'numeric'})}</td>
                  <td className="table-cell">
                    {m.role==='manager' ? <button onClick={() => demote(m.id,`${m.first_name} ${m.last_name}`)} disabled={acting} className="btn btn-ghost" style={{padding:'6px 12px',fontSize:12,color:'var(--danger)'}}>Révoquer</button>
                    : <span style={{fontSize:11,color:'var(--gray-300)'}}>—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {showModal && <div className="modal-overlay"><div className="modal-panel">
        <h3 style={{fontWeight:800,marginBottom:8}}>Promouvoir un gérant</h3>
        <p style={{color:'var(--gray-500)',fontSize:13,marginBottom:16}}>Sélectionnez un utilisateur à promouvoir.</p>
        <select value={sel} onChange={e => setSel(e.target.value)} className="input-field" style={{marginBottom:16}}>
          <option value="">— Choisir —</option>
          {users.map(u => <option key={u.id} value={u.id}>{u.first_name} {u.last_name} — {u.email}</option>)}
        </select>
        <div style={{display:'flex',gap:10}}>
          <button onClick={() => { setShowModal(false); setSel('') }} className="btn btn-ghost" style={{flex:1,justifyContent:'center',padding:12}}>Annuler</button>
          <button onClick={promote} disabled={acting||!sel} className="btn btn-primary" style={{flex:1,justifyContent:'center',padding:12}}>Promouvoir</button>
        </div>
      </div></div>}
    </div>
  )
}

export default TripsPage
