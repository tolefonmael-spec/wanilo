import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { UserPlus, Eye, EyeOff, Copy, Check, X } from 'lucide-react'

export default function ManagersPage() {
  const [managers, setManagers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [acting, setActing] = useState(false)
  const [toast, setToast] = useState('')
  const [toastType, setToastType] = useState<'success'|'error'>('success')
  const [showPassword, setShowPassword] = useState(false)
  const [copied, setCopied] = useState(false)
  const [newManager, setNewManager] = useState({ firstName:'', lastName:'', email:'', phone:'', password:'' })
  const [createdCreds, setCreatedCreds] = useState<{email:string;password:string}|null>(null)
  const [sqlModal, setSqlModal] = useState('')

  const showToast = (msg: string, type: 'success'|'error' = 'success') => {
    setToast(msg); setToastType(type)
    setTimeout(() => setToast(''), 4000)
  }

  const load = async () => {
    setLoading(true)
    const { data } = await supabase.from('profiles')
      .select('*')
      .in('role', ['manager', 'admin'])
      .order('created_at', { ascending: false })
    setManagers(data ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!'
    return Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  }

  const handleCreate = async () => {
    const { firstName, lastName, email, phone, password } = newManager
    if (!firstName || !lastName || !email || !password) { showToast('Tous les champs sont requis', 'error'); return }
    if (password.length < 8) { showToast('Mot de passe minimum 8 caractères', 'error'); return }
    setActing(true)
    try {
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: { data: { first_name: firstName, last_name: lastName } }
      })
      if (signUpError) throw signUpError
      if (!signUpData.user) throw new Error('Compte non créé')

      await supabase.from('profiles').upsert({
        id: signUpData.user.id,
        first_name: firstName,
        last_name: lastName,
        email: email.trim(),
        phone: phone || null,
        role: 'manager',
        account_status: 'active',
      })

      setCreatedCreds({ email: email.trim(), password })
      setNewManager({ firstName:'', lastName:'', email:'', phone:'', password:'' })
      setShowModal(false)
      await load()
      showToast('Compte gérant créé !')
    } catch (e: any) {
      showToast(e.message || 'Erreur', 'error')
    } finally { setActing(false) }
  }

  // Confirmation du compte — essaie via RPC, sinon montre le SQL
  const confirmAccount = async (id: string, email: string) => {
    await supabase.from('profiles').update({ account_status: 'active' }).eq('id', id)
    const { error } = await supabase.rpc('admin_confirm_user', { target_user_id: id })
    if (error) {
      // Montrer le SQL à copier dans Supabase SQL Editor
      setSqlModal(`UPDATE auth.users SET email_confirmed_at = NOW() WHERE id = '${id}';`)
    } else {
      showToast(`✅ Compte ${email} confirmé !`)
      await load()
    }
  }

  const demote = async (id: string, name: string) => {
    if (!confirm(`Révoquer les droits de ${name} ?`)) return
    await supabase.from('profiles').update({ role: 'passenger' }).eq('id', id)
    await load()
    showToast('Droits révoqués')
  }

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', top:20, right:20, background:toastType==='success'?'var(--gray-900)':'var(--danger)', color:'white', padding:'12px 20px', borderRadius:'var(--radius-md)', fontSize:13, fontWeight:600, zIndex:9999, boxShadow:'var(--shadow-lg)' }}>
          {toast}
        </div>
      )}

      {/* Modal SQL confirmation */}
      {sqlModal && (
        <div className="modal-overlay">
          <div className="modal-panel">
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
              <h3 style={{ fontWeight:800, fontSize:15, margin:0 }}>⚠️ Confirmation requise</h3>
              <button onClick={() => setSqlModal('')} style={{ background:'var(--gray-100)', border:'none', borderRadius:8, width:28, height:28, cursor:'pointer' }}>✕</button>
            </div>
            <p style={{ fontSize:13, color:'var(--gray-600)', marginBottom:12 }}>
              Exécutez ce SQL dans <strong>Supabase → SQL Editor</strong> pour activer le compte :
            </p>
            <div style={{ background:'#1E293B', borderRadius:10, padding:'14px 16px', marginBottom:14, display:'flex', alignItems:'center', gap:10 }}>
              <code style={{ fontSize:12, color:'#7DD3FC', flex:1, fontFamily:'monospace', wordBreak:'break-all' }}>{sqlModal}</code>
              <button onClick={() => copyText(sqlModal)} style={{ background:'rgba(255,255,255,0.12)', border:'none', borderRadius:6, padding:'6px 10px', color:'white', fontSize:11, cursor:'pointer', flexShrink:0, display:'flex', alignItems:'center', gap:4 }}>
                {copied ? <Check size={12}/> : <Copy size={12}/>} Copier
              </button>
            </div>
            <p style={{ fontSize:11, color:'var(--gray-400)', marginBottom:16 }}>
              Après avoir exécuté le SQL, le gérant peut se connecter normalement.
            </p>
            <button onClick={() => { copyText(sqlModal); setSqlModal('') }} className="btn btn-primary" style={{ width:'100%', justifyContent:'center', padding:12 }}>
              <Copy size={14}/> Copier le SQL et fermer
            </button>
          </div>
        </div>
      )}

      <div className="page-header" style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <h1 className="page-title">Gérants</h1>
          <p className="page-subtitle">Créez et gérez les comptes de l'équipe administrative</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn btn-primary">
          <UserPlus size={15}/> Créer un compte gérant
        </button>
      </div>

      {/* Credentials affichées après création */}
      {createdCreds && (
        <div style={{ background:'var(--success-light)', border:'2px solid var(--success)', borderRadius:'var(--radius-lg)', padding:20, marginBottom:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h3 style={{ fontWeight:800, color:'var(--success)', margin:0 }}>✅ Compte créé !</h3>
            <button onClick={() => setCreatedCreds(null)} style={{ background:'none', border:'none', cursor:'pointer' }}><X size={16} color="var(--success)"/></button>
          </div>
          <p style={{ fontSize:13, color:'#065F46', marginBottom:12 }}>Transmettez ces identifiants au gérant. Pensez à confirmer le compte ci-dessous.</p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:12 }}>
            {[['Email', createdCreds.email], ['Mot de passe', createdCreds.password]].map(([l, v]) => (
              <div key={l} style={{ background:'white', borderRadius:8, padding:'12px 14px', border:'1px solid var(--success-border)' }}>
                <p style={{ fontSize:11, color:'var(--gray-500)', margin:'0 0 4px', fontWeight:600 }}>{l}</p>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                  <code style={{ fontSize:13, fontWeight:700, color:'var(--gray-900)' }}>{v}</code>
                  <button onClick={() => copyText(v)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--primary)' }}>
                    {copied ? <Check size={13}/> : <Copy size={13}/>}
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button onClick={() => copyText(`Email: ${createdCreds.email}\nMot de passe: ${createdCreds.password}`)} className="btn btn-success" style={{ width:'100%', justifyContent:'center' }}>
            <Copy size={14}/> Copier les deux identifiants
          </button>
        </div>
      )}

      {/* Permissions */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:24 }}>
        {[
          { title:'👑 Administrateur', color:'var(--primary)', items:['Accès complet', 'Gérer les gérants', 'Créer des comptes', 'Modifier la commission', 'Tous les rapports'] },
          { title:'🛡️ Gérant', color:'#D97706', items:['Valider les comptes', 'Approuver les conducteurs', 'Modifier les paramètres', 'Voir les transactions', 'Envoyer des messages'] },
        ].map(({ title, color, items }) => (
          <div key={title} className="card" style={{ padding:18, borderTop:`3px solid ${color}` }}>
            <h3 style={{ fontWeight:700, color, marginBottom:10, fontSize:14 }}>{title}</h3>
            {items.map(item => (
              <div key={item} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:5 }}>
                <div style={{ width:5, height:5, borderRadius:3, background:color, flexShrink:0 }}/>
                <span style={{ fontSize:12, color:'var(--gray-600)' }}>{item}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Table */}
      {loading ? <div style={{ textAlign:'center', padding:60, color:'var(--gray-400)' }}>Chargement...</div> : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table style={{ width:'100%' }}>
            <thead><tr>{['Membre','Email','Téléphone','Rôle','Depuis','Actions'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
            <tbody>
              {managers.map(m => (
                <tr key={m.id} className="table-row">
                  <td className="table-cell">
                    <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                      <div style={{ width:36, height:36, borderRadius:10, background:m.role==='admin'?'var(--primary-light)':'#FFFBEB', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:800, color:m.role==='admin'?'var(--primary)':'#D97706' }}>
                        {m.first_name?.[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p style={{ fontSize:13, fontWeight:700, margin:0 }}>{m.first_name} {m.last_name}</p>
                        <p style={{ fontSize:10, color:'var(--gray-400)', margin:0 }}>ID: {m.id?.substring(0,12)}...</p>
                      </div>
                    </div>
                  </td>
                  <td className="table-cell" style={{ fontSize:13, color:'var(--gray-600)' }}>{m.email}</td>
                  <td className="table-cell" style={{ fontSize:13, color:'var(--gray-600)' }}>{m.phone ?? '—'}</td>
                  <td className="table-cell">
                    <span className={`badge ${m.role==='admin'?'badge-admin':'badge-manager'}`}>
                      {m.role==='admin'?'Admin':'Gérant'}
                    </span>
                  </td>
                  <td className="table-cell" style={{ fontSize:12, color:'var(--gray-400)' }}>
                    {new Date(m.created_at).toLocaleDateString('fr', { day:'2-digit', month:'short', year:'numeric' })}
                  </td>
                  <td className="table-cell">
                    <div style={{ display:'flex', gap:6 }}>
                      {m.role === 'manager' && (
                        <>
                          <button
                            onClick={() => confirmAccount(m.id, m.email)}
                            className="btn btn-success"
                            style={{ padding:'5px 10px', fontSize:11 }}>
                            ✅ Confirmer
                          </button>
                          <button
                            onClick={() => demote(m.id, `${m.first_name} ${m.last_name}`)}
                            className="btn btn-ghost"
                            style={{ padding:'5px 10px', fontSize:11, color:'var(--danger)' }}>
                            Révoquer
                          </button>
                        </>
                      )}
                      {m.role === 'admin' && <span style={{ fontSize:11, color:'var(--gray-300)' }}>—</span>}
                    </div>
                  </td>
                </tr>
              ))}
              {managers.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign:'center', padding:40, color:'var(--gray-400)' }}>Aucun membre</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal création */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-panel" style={{ maxWidth:500 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
              <h3 style={{ fontWeight:800, fontSize:16, margin:0 }}>Créer un compte gérant</h3>
              <button onClick={() => setShowModal(false)} style={{ background:'var(--gray-100)', border:'none', borderRadius:8, width:30, height:30, cursor:'pointer' }}>✕</button>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
              {[['Prénom *', 'firstName', 'Jean'], ['Nom *', 'lastName', 'Dupont']].map(([label, key, placeholder]) => (
                <div key={key}>
                  <label style={{ fontSize:12, fontWeight:600, color:'var(--gray-700)', display:'block', marginBottom:5 }}>{label}</label>
                  <input type="text" value={(newManager as any)[key]} onChange={e => setNewManager(p => ({ ...p, [key]: e.target.value }))} placeholder={placeholder} className="input-field"/>
                </div>
              ))}
            </div>
            {[['Email *', 'email', 'email', 'gerant@wanilo.com'], ['Téléphone', 'phone', 'tel', '+229 97 00 00 00']].map(([label, key, type, placeholder]) => (
              <div key={key} style={{ marginBottom:12 }}>
                <label style={{ fontSize:12, fontWeight:600, color:'var(--gray-700)', display:'block', marginBottom:5 }}>{label}</label>
                <input type={type} value={(newManager as any)[key]} onChange={e => setNewManager(p => ({ ...p, [key]: e.target.value }))} placeholder={placeholder} className="input-field"/>
              </div>
            ))}
            <div style={{ marginBottom:16 }}>
              <label style={{ fontSize:12, fontWeight:600, color:'var(--gray-700)', display:'block', marginBottom:5 }}>Mot de passe *</label>
              <div style={{ position:'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newManager.password}
                  onChange={e => setNewManager(p => ({ ...p, password: e.target.value }))}
                  placeholder="Minimum 8 caractères"
                  className="input-field"
                  style={{ paddingRight:90 }}
                />
                <div style={{ position:'absolute', right:8, top:'50%', transform:'translateY(-50%)', display:'flex', gap:4, alignItems:'center' }}>
                  <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)', display:'flex' }}>
                    {showPassword ? <EyeOff size={15}/> : <Eye size={15}/>}
                  </button>
                  <button type="button" onClick={() => setNewManager(p => ({ ...p, password: generatePassword() }))} style={{ background:'var(--primary-light)', border:'none', borderRadius:6, padding:'3px 8px', fontSize:10, fontWeight:700, color:'var(--primary)', cursor:'pointer' }}>
                    Générer
                  </button>
                </div>
              </div>
            </div>
            <div style={{ background:'var(--warning-light)', border:'1px solid var(--warning-border)', borderRadius:'var(--radius-md)', padding:'10px 14px', marginBottom:16, fontSize:12, color:'#92400E' }}>
              ⚠️ Notez le mot de passe maintenant — il ne sera plus affiché après.
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={() => setShowModal(false)} className="btn btn-ghost" style={{ flex:1, justifyContent:'center', padding:12 }}>Annuler</button>
              <button onClick={handleCreate} disabled={acting} className="btn btn-primary" style={{ flex:1, justifyContent:'center', padding:12 }}>
                {acting ? 'Création...' : 'Créer le compte'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
