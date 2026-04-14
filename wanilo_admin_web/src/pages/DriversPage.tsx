import React, { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { Search, CheckCircle, XCircle, MessageSquare, X, Car, User, FileText, ZoomIn } from 'lucide-react'

export default function DriversPage() {
  const [apps, setApps] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('pending')
  const [search, setSearch] = useState('')
  const [sel, setSel] = useState<any>(null)
  const [acting, setActing] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [adminMsg, setAdminMsg] = useState('')
  const [showReject, setShowReject] = useState(false)
  const [showMsg, setShowMsg] = useState(false)
  const [zoom, setZoom] = useState<string|null>(null)
  const [toast, setToast] = useState('')

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000) }

  const load = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.from('driver_applications')
      .select('*,user:profiles!driver_applications_user_id_fkey(id,first_name,last_name,email,phone,avatar_url,id_document_url,occupation,address,city)')
      .order('created_at',{ascending:false})
    setApps(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    const ch = supabase.channel('drivers_final').on('postgres_changes',{event:'*',schema:'public',table:'driver_applications'},() => load()).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  const counts = { all:apps.length, pending:apps.filter(a=>a.status==='pending').length, approved:apps.filter(a=>a.status==='approved').length, rejected:apps.filter(a=>a.status==='rejected').length }
  const filtered = apps.filter(a => {
    if (filter !== 'all' && a.status !== filter) return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return a.user?.first_name?.toLowerCase().includes(q) || a.user?.last_name?.toLowerCase().includes(q) || a.user?.email?.toLowerCase().includes(q) || a.vehicle_plate?.toLowerCase().includes(q)
  })

  const cfgBadge: any = { pending:'badge-pending', approved:'badge-active', rejected:'badge-suspended' }
  const cfgLabel: any = { pending:'En attente', approved:'Approuvé', rejected:'Refusé' }

  const approve = async () => {
    setActing(true)
    await supabase.rpc('admin_approve_driver',{p_application_id:sel.id,p_admin_id:null})
    showToast('✅ Dossier approuvé !')
    await load(); setSel(null); setActing(false)
  }
  const reject = async () => {
    if (!rejectReason.trim()) { alert('Motif requis'); return }
    setActing(true)
    await supabase.rpc('admin_reject_driver',{p_application_id:sel.id,p_admin_id:null,p_reason:rejectReason})
    showToast('Dossier refusé')
    await load(); setSel(null); setShowReject(false); setRejectReason(''); setActing(false)
  }
  const sendMsg = async () => {
    if (!adminMsg.trim()) return
    setActing(true)
    await supabase.rpc('admin_message_driver',{p_application_id:sel.id,p_message:adminMsg})
    setShowMsg(false); setAdminMsg(''); showToast('💬 Message envoyé !'); setActing(false)
  }

  return (
    <div>
      {toast && <div style={{ position:'fixed', top:20, right:20, background:'var(--gray-900)', color:'white', padding:'12px 20px', borderRadius:'var(--radius-md)', fontSize:13, fontWeight:600, zIndex:9999, animation:'slideDown .3s ease', boxShadow:'var(--shadow-lg)' }}>{toast}</div>}

      <div className="page-header">
        <h1 className="page-title">Dossiers conducteurs</h1>
        <p className="page-subtitle">Validez les candidatures à la conduite</p>
      </div>

      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        {[{k:'all',l:`Tous — ${counts.all}`},{k:'pending',l:`En attente — ${counts.pending}`},{k:'approved',l:`Approuvés — ${counts.approved}`},{k:'rejected',l:`Refusés — ${counts.rejected}`}].map(({k,l}) => (
          <button key={k} onClick={() => setFilter(k)} className={`filter-pill ${filter===k?'filter-pill-active':'filter-pill-inactive'}`}>{l}</button>
        ))}
      </div>

      <div className="search-bar" style={{ marginBottom:20 }}>
        <Search size={15} color="var(--gray-400)"/>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Nom, email, plaque..."/>
        {search && <button onClick={() => setSearch('')} style={{ background:'none', border:'none', cursor:'pointer', display:'flex' }}><X size={14} color="var(--gray-400)"/></button>}
      </div>

      {loading ? <div style={{ textAlign:'center', padding:60, color:'var(--gray-400)' }}>Chargement...</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {filtered.map(a => {
            const u = a.user
            return (
              <div key={a.id} className="card" onClick={() => setSel(a)} style={{ padding:'16px 20px', display:'flex', alignItems:'center', gap:16, cursor:'pointer', borderLeft:`3px solid ${a.status==='approved'?'var(--success)':a.status==='rejected'?'var(--danger)':'var(--warning)'}`, transition:'box-shadow .15s' }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.boxShadow='var(--shadow-md)'}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.boxShadow='var(--shadow-sm)'}>
                {u?.avatar_url ? <img src={u.avatar_url} style={{ width:48, height:48, borderRadius:12, objectFit:'cover', flexShrink:0 }}/> :
                  <div className="avatar" style={{ width:48, height:48, borderRadius:12, background:'var(--primary-light)', color:'var(--primary)', fontSize:16, flexShrink:0 }}>
                    {u?.first_name?.[0]?.toUpperCase() ?? '?'}
                  </div>}
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                    <span style={{ fontSize:14, fontWeight:700, color:'var(--gray-900)' }}>{u?.first_name} {u?.last_name}</span>
                    <span className={`badge ${cfgBadge[a.status]}`}>{cfgLabel[a.status]}</span>
                    {a.admin_message && <span className="badge badge-passenger">💬 Message envoyé</span>}
                  </div>
                  <p style={{ fontSize:12, color:'var(--gray-500)', margin:0 }}>{u?.email} · {u?.phone ?? '—'}</p>
                  {a.vehicle_plate && <p style={{ fontSize:11, color:'var(--gray-400)', margin:'3px 0 0', display:'flex', alignItems:'center', gap:4 }}><Car size={11}/> {a.vehicle_type ?? ''} — {a.vehicle_plate}</p>}
                </div>
                <div style={{ textAlign:'right', flexShrink:0 }}>
                  <p style={{ fontSize:11, color:'var(--gray-400)', margin:'0 0 4px' }}>{new Date(a.created_at).toLocaleDateString('fr',{day:'2-digit',month:'short'})}</p>
                  <span style={{ fontSize:12, color:'var(--primary)', fontWeight:600 }}>Voir →</span>
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && <div className="card" style={{ textAlign:'center', padding:40, color:'var(--gray-400)' }}>Aucune demande trouvée</div>}
        </div>
      )}

      {/* Side panel */}
      {sel && (
        <>
          <div className="overlay" onClick={() => setSel(null)}/>
          <div className="side-panel">
            <div style={{ padding:'24px 24px 20px', borderBottom:'1px solid var(--gray-100)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <h2 style={{ fontSize:17, fontWeight:800 }}>Dossier conducteur</h2>
              <button onClick={() => setSel(null)} style={{ width:30, height:30, borderRadius:8, background:'var(--gray-100)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                <X size={14} color="var(--gray-500)"/>
              </button>
            </div>
            <div style={{ padding:24, display:'flex', flexDirection:'column', gap:18 }}>
              <span className={`badge ${cfgBadge[sel.status]}`} style={{ alignSelf:'flex-start', fontSize:12, padding:'5px 12px' }}>{cfgLabel[sel.status]}</span>

              <div style={{ background:'var(--gray-50)', borderRadius:'var(--radius-md)', padding:16 }}>
                <p style={{ fontSize:11, fontWeight:700, color:'var(--gray-400)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>Identité</p>
                {[['Nom',`${sel.user?.first_name} ${sel.user?.last_name}`],['Email',sel.user?.email??'—'],['Téléphone',sel.user?.phone??'—'],['Adresse',sel.user?.address?`${sel.user.address}, ${sel.user.city??''}`:' —'],['Activité',sel.user?.occupation??'—']].map(([l,v]) => (
                  <div key={l} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid var(--gray-100)' }}>
                    <span style={{ fontSize:12, color:'var(--gray-500)' }}>{l}</span>
                    <span style={{ fontSize:12, fontWeight:500, color:'var(--gray-800)' }}>{v}</span>
                  </div>
                ))}
              </div>

              <div style={{ background:'var(--gray-50)', borderRadius:'var(--radius-md)', padding:16 }}>
                <p style={{ fontSize:11, fontWeight:700, color:'var(--gray-400)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:10 }}>Véhicule</p>
                {[['Type',sel.vehicle_type??'—'],['Plaque',sel.vehicle_plate??'—'],['Description',sel.vehicle_description??'—']].map(([l,v]) => (
                  <div key={l} style={{ display:'flex', justifyContent:'space-between', padding:'5px 0', borderBottom:'1px solid var(--gray-100)' }}>
                    <span style={{ fontSize:12, color:'var(--gray-500)' }}>{l}</span>
                    <span style={{ fontSize:12, fontWeight:l==='Plaque'?800:500, color:'var(--gray-800)' }}>{v}</span>
                  </div>
                ))}
              </div>

              <div>
                <p style={{ fontSize:11, fontWeight:700, color:'var(--gray-400)', textTransform:'uppercase', letterSpacing:0.5, marginBottom:8 }}>Documents</p>
                {sel.id_document_url && <><p style={{ fontSize:12, color:'var(--gray-500)', marginBottom:6 }}>Pièce d'identité</p>
                  <div style={{ position:'relative', marginBottom:12 }}>
                    <img src={sel.id_document_url} style={{ width:'100%', borderRadius:'var(--radius-md)', maxHeight:160, objectFit:'cover', cursor:'pointer', border:'1px solid var(--gray-200)' }} onClick={() => setZoom(sel.id_document_url)}/>
                    <div style={{ position:'absolute', top:8, right:8, background:'rgba(0,0,0,0.5)', borderRadius:6, padding:'4px 6px', cursor:'pointer' }} onClick={() => setZoom(sel.id_document_url)}>
                      <ZoomIn size={12} color="white"/>
                    </div>
                  </div></>}
                {sel.selfie_url && <><p style={{ fontSize:12, color:'var(--gray-500)', marginBottom:6 }}>Selfie avec pièce</p>
                  <div style={{ position:'relative' }}>
                    <img src={sel.selfie_url} style={{ width:'100%', borderRadius:'var(--radius-md)', maxHeight:160, objectFit:'cover', cursor:'pointer', border:'1px solid var(--gray-200)' }} onClick={() => setZoom(sel.selfie_url)}/>
                    <div style={{ position:'absolute', top:8, right:8, background:'rgba(0,0,0,0.5)', borderRadius:6, padding:'4px 6px', cursor:'pointer' }} onClick={() => setZoom(sel.selfie_url)}>
                      <ZoomIn size={12} color="white"/>
                    </div>
                  </div></>}
              </div>

              {sel.admin_message && <div style={{ background:'var(--primary-light)', borderRadius:'var(--radius-md)', padding:14, border:'1px solid var(--primary-border)' }}><p style={{ fontSize:11, fontWeight:700, color:'var(--primary)', marginBottom:4 }}>Message envoyé :</p><p style={{ fontSize:12, color:'var(--gray-700)', fontStyle:'italic', margin:0 }}>{sel.admin_message}</p></div>}
              {sel.rejection_reason && <div style={{ background:'var(--danger-light)', borderRadius:'var(--radius-md)', padding:14, border:'1px solid var(--danger-border)' }}><p style={{ fontSize:11, fontWeight:700, color:'var(--danger)', marginBottom:4 }}>Motif de refus :</p><p style={{ fontSize:12, margin:0 }}>{sel.rejection_reason}</p></div>}

              {sel.status === 'pending' && (
                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                  <button onClick={approve} disabled={acting} className="btn btn-success" style={{ width:'100%', padding:13, fontSize:14, justifyContent:'center' }}>
                    <CheckCircle size={16}/> Approuver le dossier
                  </button>
                  <button onClick={() => setShowMsg(true)} className="btn btn-outline" style={{ width:'100%', padding:13, fontSize:14, justifyContent:'center' }}>
                    <MessageSquare size={16}/> Demander une correction
                  </button>
                  <button onClick={() => setShowReject(true)} className="btn btn-danger" style={{ width:'100%', padding:13, fontSize:14, justifyContent:'center' }}>
                    <XCircle size={16}/> Refuser le dossier
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Modal refus */}
      {showReject && <div className="modal-overlay"><div className="modal-panel">
        <h3 style={{ fontWeight:800, marginBottom:8, color:'var(--gray-900)' }}>Motif du refus</h3>
        <p style={{ color:'var(--gray-500)', fontSize:13, marginBottom:16 }}>Ce message sera visible par l'utilisateur.</p>
        <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={4} placeholder="Ex: Photo de CNI illisible..." className="input-field" style={{ resize:'vertical', marginBottom:16 }}/>
        <div style={{ display:'flex', gap:10 }}>
          <button onClick={() => { setShowReject(false); setRejectReason('') }} className="btn btn-ghost" style={{ flex:1, justifyContent:'center', padding:12 }}>Annuler</button>
          <button onClick={reject} disabled={acting} className="btn btn-danger" style={{ flex:1, justifyContent:'center', padding:12 }}>Refuser</button>
        </div>
      </div></div>}

      {/* Modal message */}
      {showMsg && <div className="modal-overlay"><div className="modal-panel">
        <h3 style={{ fontWeight:800, marginBottom:8, color:'var(--gray-900)' }}>Demander une correction</h3>
        <p style={{ color:'var(--gray-500)', fontSize:13, marginBottom:16 }}>L'utilisateur recevra ce message.</p>
        <textarea value={adminMsg} onChange={e => setAdminMsg(e.target.value)} rows={4} placeholder="Ex: Votre photo est floue..." className="input-field" style={{ resize:'vertical', marginBottom:16 }}/>
        <div style={{ display:'flex', gap:10 }}>
          <button onClick={() => { setShowMsg(false); setAdminMsg('') }} className="btn btn-ghost" style={{ flex:1, justifyContent:'center', padding:12 }}>Annuler</button>
          <button onClick={sendMsg} disabled={acting} className="btn btn-primary" style={{ flex:1, justifyContent:'center', padding:12 }}>Envoyer</button>
        </div>
      </div></div>}

      {zoom && <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.9)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999, cursor:'pointer' }} onClick={() => setZoom(null)}>
        <img src={zoom} style={{ maxWidth:'90vw', maxHeight:'90vh', objectFit:'contain', borderRadius:12 }}/>
      </div>}
    </div>
  )
}
