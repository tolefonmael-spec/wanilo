import React, { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { Search, X, CheckCircle, XCircle, RotateCcw, FileText, Phone, Mail, MapPin, Briefcase, Calendar, CreditCard, Receipt } from 'lucide-react'

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sel, setSel] = useState<any>(null)
  const [acting, setActing] = useState(false)
  const [zoom, setZoom] = useState<string|null>(null)
  const [toast, setToast] = useState('')
  const [history, setHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000) }

  const loadHistory = async (userId: string) => {
    setLoadingHistory(true)
    const [bRes, pRes] = await Promise.all([
      supabase.from('bookings').select('*, trip:trips(origin_address, destination_address, departure_time)').eq('passenger_id', userId).order('created_at', { ascending: false }).limit(10),
      supabase.from('payments').select('*').eq('passenger_id', userId).order('created_at', { ascending: false }).limit(10),
    ])
    const bookings = (bRes.data ?? []).map((b:any) => ({ ...b, _type:'booking' }))
    const payments = (pRes.data ?? []).map((p:any) => ({ ...p, _type:'payment' }))
    const all = [...bookings, ...payments].sort((a:any, b:any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    setHistory(all.slice(0, 15))
    setLoadingHistory(false)
  }

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.from('profiles').select('*').order('created_at',{ascending:false})
    setUsers(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const ch = supabase.channel('users_final').on('postgres_changes',{event:'*',schema:'public',table:'profiles'},() => load()).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  const counts = { all:users.length, active:users.filter(u=>u.account_status==='active').length, pending_validation:users.filter(u=>u.account_status==='pending_validation').length, suspended:users.filter(u=>u.account_status==='suspended').length }
  const filtered = users.filter(u => {
    if (filter !== 'all' && u.account_status !== filter) return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return u.first_name?.toLowerCase().includes(q) || u.last_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.phone?.includes(q)
  })

  const activate = async (id: string) => {
    setActing(true)
    await supabase.rpc('admin_activate_account',{p_user_id:id})
    await load(); setSel((s:any) => s?.id===id ? {...s,account_status:'active'} : s)
    showToast('✅ Compte activé'); setActing(false)
  }
  const suspend = async (id: string) => {
    if (!confirm('Suspendre ce compte ?')) return
    setActing(true)
    await supabase.rpc('admin_suspend_account',{p_user_id:id,p_reason:'Décision administrative'})
    await load(); setSel((s:any) => s?.id===id ? {...s,account_status:'suspended'} : s)
    showToast('🚫 Compte suspendu'); setActing(false)
  }

  const stBadge: any = { active:'badge-active', pending_validation:'badge-pending', suspended:'badge-suspended' }
  const stLabel: any = { active:'Actif', pending_validation:'En attente', suspended:'Suspendu' }
  const rlBadge: any = { passenger:'badge-passenger', driver:'badge-driver', manager:'badge-manager', admin:'badge-admin' }

  return (
    <div>
      {toast && (
        <div style={{ position:'fixed', top:20, right:20, background:'var(--gray-900)', color:'white', padding:'12px 20px', borderRadius:'var(--radius-md)', fontSize:13, fontWeight:600, zIndex:9999, animation:'slideDown .3s ease', boxShadow:'var(--shadow-lg)' }}>
          {toast}
        </div>
      )}

      <div className="page-header">
        <h1 className="page-title">Utilisateurs</h1>
        <p className="page-subtitle">Gérez tous les comptes de la plateforme</p>
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:8, marginBottom:16, flexWrap:'wrap' }}>
        {[{k:'all',l:`Tous — ${counts.all}`},{k:'pending_validation',l:`En attente — ${counts.pending_validation}`},{k:'active',l:`Actifs — ${counts.active}`},{k:'suspended',l:`Suspendus — ${counts.suspended}`}].map(({k,l}) => (
          <button key={k} onClick={() => setFilter(k)} className={`filter-pill ${filter===k?'filter-pill-active':'filter-pill-inactive'}`}>{l}</button>
        ))}
      </div>

      {/* Search */}
      <div className="search-bar" style={{ marginBottom:20 }}>
        <Search size={15} color="var(--gray-400)"/>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher par nom, email, téléphone..."/>
        {search && <button onClick={() => setSearch('')} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)', display:'flex' }}><X size={14}/></button>}
      </div>

      {loading ? (
        <div style={{ textAlign:'center', padding:60, color:'var(--gray-400)' }}>Chargement...</div>
      ) : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table style={{ width:'100%' }}>
            <thead>
              <tr>
                {['Utilisateur','Téléphone','Rôle','Statut','Inscrit le',''].map(h => <th key={h} className="table-header">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => (
                <tr key={u.id} className="table-row">
                  <td className="table-cell">
                    <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                      {u.avatar_url ? <img src={u.avatar_url} style={{ width:36, height:36, borderRadius:10, objectFit:'cover' }}/> :
                        <div className="avatar" style={{ width:36, height:36, borderRadius:10, background:'var(--primary-light)', color:'var(--primary)', fontSize:13 }}>
                          {u.first_name?.[0]?.toUpperCase() ?? '?'}
                        </div>}
                      <div>
                        <p style={{ fontSize:13, fontWeight:600, color:'var(--gray-900)', margin:0 }}>{u.first_name} {u.last_name}</p>
                        <p style={{ fontSize:11, color:'var(--gray-400)', margin:0 }}>{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell" style={{ color:'var(--gray-600)', fontSize:13 }}>{u.phone ?? '—'}</td>
                  <td className="table-cell"><span className={`badge ${rlBadge[u.role]??'badge-passenger'}`}>{u.role}</span></td>
                  <td className="table-cell"><span className={`badge ${stBadge[u.account_status]??'badge-pending'}`}>{stLabel[u.account_status]??'—'}</span></td>
                  <td className="table-cell" style={{ color:'var(--gray-400)', fontSize:12 }}>{new Date(u.created_at).toLocaleDateString('fr',{day:'2-digit',month:'short',year:'numeric'})}</td>
                  <td className="table-cell">
                    <button onClick={() => { setSel(u); loadHistory(u.id) }} className="btn btn-ghost" style={{ padding:'6px 12px', fontSize:12 }}>Voir dossier</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <div style={{ textAlign:'center', padding:40, color:'var(--gray-400)' }}>Aucun utilisateur trouvé</div>}
        </div>
      )}

      {/* Side panel */}
      {sel && (
        <>
          <div className="overlay" onClick={() => setSel(null)}/>
          <div className="side-panel">
            <div style={{ padding:'24px 24px 0', borderBottom:'1px solid var(--gray-100)', paddingBottom:20 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <h2 style={{ fontSize:17, fontWeight:800, color:'var(--gray-900)' }}>Profil utilisateur</h2>
                <button onClick={() => setSel(null)} style={{ width:30, height:30, borderRadius:8, background:'var(--gray-100)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <X size={14} color="var(--gray-500)"/>
                </button>
              </div>
            </div>
            <div style={{ padding:24, display:'flex', flexDirection:'column', gap:20 }}>
              {/* Avatar + name */}
              <div style={{ display:'flex', alignItems:'center', gap:14 }}>
                {sel.avatar_url ? <img src={sel.avatar_url} onClick={() => setZoom(sel.avatar_url)} style={{ width:64, height:64, borderRadius:16, objectFit:'cover', cursor:'pointer' }}/> :
                  <div className="avatar" style={{ width:64, height:64, borderRadius:16, background:'var(--primary-light)', color:'var(--primary)', fontSize:22, fontWeight:800 }}>
                    {sel.first_name?.[0]?.toUpperCase()}
                  </div>}
                <div>
                  <h3 style={{ fontWeight:800, margin:0, color:'var(--gray-900)' }}>{sel.first_name} {sel.last_name}</h3>
                  <p style={{ color:'var(--gray-500)', margin:'3px 0 6px', fontSize:13 }}>{sel.email}</p>
                  <span className={`badge ${stBadge[sel.account_status]??'badge-pending'}`}>{stLabel[sel.account_status]}</span>
                </div>
              </div>

              {/* Info grid */}
              <div style={{ background:'var(--gray-50)', borderRadius:'var(--radius-md)', padding:16, display:'flex', flexDirection:'column', gap:10 }}>
                {[
                  { icon:Phone, label:'Téléphone', value:sel.phone??'—' },
                  { icon:Mail, label:'Email', value:sel.email },
                  { icon:MapPin, label:'Adresse', value:sel.address ? `${sel.address}${sel.city?', '+sel.city:''}` : '—' },
                  { icon:Briefcase, label:'Activité', value:sel.occupation??'—' },
                  { icon:Calendar, label:'Date de naissance', value:sel.date_of_birth??'—' },
                  { icon:FileText, label:'Rôle', value:sel.role },
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <Icon size={14} color="var(--gray-400)" style={{ flexShrink:0 }}/>
                    <span style={{ fontSize:12, color:'var(--gray-500)', width:110, flexShrink:0 }}>{label}</span>
                    <span style={{ fontSize:12, fontWeight:500, color:'var(--gray-800)' }}>{value}</span>
                  </div>
                ))}
              </div>

              {/* CNI */}
              {sel.id_document_url && (
                <div>
                  <p style={{ fontSize:12, fontWeight:600, color:'var(--gray-600)', marginBottom:8 }}>Pièce d'identité (CIP/CNI)</p>
                  <img src={sel.id_document_url} onClick={() => setZoom(sel.id_document_url)}
                    style={{ width:'100%', borderRadius:'var(--radius-md)', objectFit:'cover', maxHeight:170, cursor:'pointer', border:'1px solid var(--gray-200)' }}/>
                  <p style={{ fontSize:11, color:'var(--primary)', textAlign:'center', marginTop:4 }}>Cliquer pour agrandir</p>
                </div>
              )}

              {/* Historique */}
              <div>
                <p style={{ fontSize:12, fontWeight:700, color:'var(--gray-600)', marginBottom:8, textTransform:'uppercase', letterSpacing:.4 }}>Historique récent</p>
                {loadingHistory ? <p style={{ fontSize:12, color:'var(--gray-400)' }}>Chargement...</p> :
                history.length === 0 ? <p style={{ fontSize:12, color:'var(--gray-400)' }}>Aucune activité</p> :
                history.map((item:any) => {
                  const bCfg:any = { pending:{bg:'#FFFBEB',c:'#D97706'}, approved:{bg:'#EEF0FF',c:'var(--primary)'}, confirmed:{bg:'var(--success-light)',c:'var(--success)'}, cancelled:{bg:'var(--gray-100)',c:'var(--gray-500)'}, completed:{bg:'var(--gray-100)',c:'var(--gray-500)'}, rejected:{bg:'var(--danger-light)',c:'var(--danger)'}, held:{bg:'#EFF6FF',c:'#1D4ED8'}, released:{bg:'var(--success-light)',c:'var(--success)'}, refunded:{bg:'#FEF3C7',c:'#D97706'} }
                  const cfg = bCfg[item.status] ?? bCfg.pending
                  return (
                    <div key={item.id} style={{ display:'flex', alignItems:'flex-start', gap:10, padding:'8px 10px', background:'var(--gray-50)', borderRadius:8, marginBottom:6 }}>
                      <div style={{ width:28, height:28, borderRadius:8, background:item._type==='payment'?'var(--success-light)':'var(--primary-light)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                        {item._type==='payment' ? <CreditCard size={12} color="var(--success)"/> : <Receipt size={12} color="var(--primary)"/>}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ fontSize:11, fontWeight:600, margin:0 }}>
                          {item._type==='payment' ? `Paiement — ${item.amount?.toLocaleString()} FCFA` : `Réservation — ${(item.trip as any)?.origin_address?.substring(0,20)}...`}
                        </p>
                        <p style={{ fontSize:10, color:'var(--gray-400)', margin:'2px 0 0' }}>{new Date(item.created_at).toLocaleDateString('fr',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</p>
                      </div>
                      <span style={{ fontSize:9, padding:'2px 7px', borderRadius:10, background:cfg.bg, color:cfg.c, fontWeight:700, whiteSpace:'nowrap' }}>{item.status}</span>
                    </div>
                  )
                })}
              </div>

              {/* Actions */}
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {sel.account_status === 'pending_validation' && (
                  <button onClick={() => activate(sel.id)} disabled={acting} className="btn btn-success" style={{ width:'100%', padding:13, fontSize:14, justifyContent:'center' }}>
                    <CheckCircle size={16}/> Activer le compte
                  </button>
                )}
                {sel.account_status === 'active' && (
                  <button onClick={() => suspend(sel.id)} disabled={acting} className="btn btn-danger" style={{ width:'100%', padding:13, fontSize:14, justifyContent:'center' }}>
                    <XCircle size={16}/> Suspendre le compte
                  </button>
                )}
                {sel.account_status === 'suspended' && (
                  <button onClick={() => activate(sel.id)} disabled={acting} className="btn btn-primary" style={{ width:'100%', padding:13, fontSize:14, justifyContent:'center' }}>
                    <RotateCcw size={16}/> Réactiver le compte
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {zoom && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.9)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999, cursor:'pointer' }} onClick={() => setZoom(null)}>
          <img src={zoom} style={{ maxWidth:'90vw', maxHeight:'90vh', objectFit:'contain', borderRadius:12 }}/>
        </div>
      )}
    </div>
  )
}
