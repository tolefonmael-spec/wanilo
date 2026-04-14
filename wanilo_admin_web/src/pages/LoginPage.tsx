import React, { useState } from 'react'
import { supabase } from '../lib/supabase'

const LOCAL_KEY = 'wanilo_admin_v3'
const ADMIN_EMAIL = 'admin@wanilo.com'
const ADMIN_PASS = 'djaougloria1247895@'

export default function LoginPage({ onLogin }: { onLogin: (role: string) => void }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPass, setShowPass] = useState(false)

  const handle = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      // Cas 1 : Compte admin hardcodé
      if (email.trim().toLowerCase() === ADMIN_EMAIL && pass === ADMIN_PASS) {
        await supabase.auth.signInWithPassword({ email: ADMIN_EMAIL, password: ADMIN_PASS }).catch(() => {})
        localStorage.setItem(LOCAL_KEY, 'admin')
        onLogin('admin')
        return
      }

      // Cas 2 : Gérant avec son propre compte Supabase
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: pass,
      })

      if (authError) {
        if (authError.message.includes('Invalid login credentials')) {
          throw new Error('Email ou mot de passe incorrect.')
        }
        if (authError.message.includes('Email not confirmed')) {
          throw new Error("Votre compte n'est pas encore confirmé. Contactez l'administrateur.")
        }
        throw new Error(authError.message)
      }

      if (!data.user) throw new Error('Connexion échouée.')

      // Vérifier le rôle dans profiles
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role, account_status, first_name, last_name')
        .eq('id', data.user.id)
        .single()

      if (profileError || !profile) {
        await supabase.auth.signOut()
        throw new Error('Profil introuvable. Contactez l\'administrateur.')
      }

      if (!['admin', 'manager'].includes(profile.role)) {
        await supabase.auth.signOut()
        throw new Error('Accès refusé. Ce portail est réservé aux administrateurs et gérants.')
      }

      if (profile.account_status === 'suspended') {
        await supabase.auth.signOut()
        throw new Error('Votre compte est suspendu. Contactez l\'administrateur.')
      }

      localStorage.setItem(LOCAL_KEY, profile.role)
      onLogin(profile.role)

    } catch (err: any) {
      setError(err.message || 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight:'100vh', display:'flex', background:'#F5F6FA' }}>
      {/* Left panel */}
      <div style={{ flex:1, background:'var(--sidebar-bg)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:48, position:'relative', overflow:'hidden' }}>
        <div style={{ position:'absolute', top:-80, left:-80, width:300, height:300, borderRadius:'50%', background:'rgba(99,102,241,0.12)' }}/>
        <div style={{ position:'absolute', bottom:-60, right:-60, width:250, height:250, borderRadius:'50%', background:'rgba(99,102,241,0.08)' }}/>
        <div style={{ position:'relative', zIndex:1, textAlign:'center', maxWidth:360 }}>
          <div style={{ width:72, height:72, borderRadius:20, background:'rgba(99,102,241,0.25)', border:'1px solid rgba(99,102,241,0.4)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 24px' }}>
            <svg width="40" height="40" viewBox="0 0 100 100"><g fill="none" stroke="white" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"><path d="M18 28 L32 68 L50 42 L68 68 L82 28"/></g></svg>
          </div>
          <div style={{ fontSize:34, fontWeight:900, color:'white', letterSpacing:-1, marginBottom:14 }}>wanilo.</div>
          <p style={{ color:'rgba(255,255,255,0.5)', fontSize:14, lineHeight:1.7, marginBottom:40 }}>
            Plateforme de covoiturage au Bénin.<br/>Espace réservé à l'équipe administrative.
          </p>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {[
              ['👑', 'Administrateur', 'Accès complet à toutes les fonctions'],
              ['🛡️', 'Gérant', 'Validation utilisateurs et conducteurs'],
            ].map(([icon, role, desc]) => (
              <div key={role} style={{ display:'flex', alignItems:'center', gap:12, background:'rgba(255,255,255,0.06)', borderRadius:10, padding:'12px 16px', border:'1px solid rgba(255,255,255,0.08)', textAlign:'left' }}>
                <span style={{ fontSize:20, flexShrink:0 }}>{icon}</span>
                <div>
                  <p style={{ color:'white', fontSize:13, fontWeight:700, margin:0 }}>{role}</p>
                  <p style={{ color:'rgba(255,255,255,0.5)', fontSize:11, margin:'2px 0 0' }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div style={{ width:480, display:'flex', alignItems:'center', justifyContent:'center', padding:48 }}>
        <div style={{ width:'100%', maxWidth:380 }}>
          <div style={{ marginBottom:36 }}>
            <h1 style={{ fontSize:28, fontWeight:900, color:'var(--gray-900)', letterSpacing:-.5, marginBottom:8 }}>Connexion</h1>
            <p style={{ color:'var(--gray-500)', fontSize:14 }}>
              Connectez-vous avec votre compte administrateur ou gérant.
            </p>
          </div>

          <form onSubmit={handle} style={{ display:'flex', flexDirection:'column', gap:18 }}>
            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--gray-700)', marginBottom:6 }}>Adresse email</label>
              <input
                className="input-field"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="votre@email.com"
                autoComplete="email"
                autoFocus
              />
            </div>

            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--gray-700)', marginBottom:6 }}>Mot de passe</label>
              <div style={{ position:'relative' }}>
                <input
                  className="input-field"
                  type={showPass ? 'text' : 'password'}
                  value={pass}
                  onChange={e => setPass(e.target.value)}
                  required
                  placeholder="••••••••"
                  style={{ paddingRight:44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)', fontSize:16, display:'flex', alignItems:'center' }}>
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            {error && (
              <div style={{ background:'var(--danger-light)', border:'1px solid var(--danger-border)', color:'var(--danger)', padding:'12px 16px', borderRadius:'var(--radius-md)', fontSize:13, display:'flex', alignItems:'flex-start', gap:8 }}>
                <span style={{ flexShrink:0, marginTop:1 }}>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ background:'var(--primary)', color:'white', padding:14, borderRadius:'var(--radius-md)', fontSize:15, fontWeight:700, border:'none', cursor:'pointer', opacity:loading ? 0.7 : 1, marginTop:4, boxShadow:'0 4px 16px rgba(79,70,229,0.3)', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
              {loading ? 'Connexion en cours...' : 'Se connecter →'}
            </button>
          </form>

          <div style={{ marginTop:32, padding:'16px', background:'var(--gray-50)', borderRadius:'var(--radius-md)', border:'1px solid var(--gray-200)' }}>
            <p style={{ fontSize:12, color:'var(--gray-500)', margin:0, textAlign:'center', lineHeight:1.6 }}>
              Vous n'avez pas de compte ?<br/>
              Contactez l'administrateur Wanilo pour obtenir vos accès.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
