import React, { useState } from 'react'
import { Outlet, NavLink } from 'react-router-dom'
import { LayoutDashboard, Activity, Users, Car, Map, Settings, Shield, LogOut, ChevronLeft, ChevronRight, Bell, CreditCard, MessageSquare, MapPin } from 'lucide-react'

const NAV = [
  { to:'/', end:true, icon:LayoutDashboard, label:'Tableau de bord' },
  { to:'/activity', icon:Activity, label:'Activité en direct', dot:true },
  { to:'/map', icon:MapPin, label:'Carte en direct', dot:true },
  { to:'/users', icon:Users, label:'Utilisateurs' },
  { to:'/drivers', icon:Car, label:'Conducteurs' },
  { to:'/trips', icon:Map, label:'Trajets' },
  { to:'/transactions', icon:CreditCard, label:'Transactions' },
  { to:'/messages', icon:MessageSquare, label:'Messages' },
  { to:'/settings', icon:Settings, label:'Paramètres' },
]

export default function Layout({ role, onLogout }: { role: string; onLogout: () => void }) {
  const [col, setCol] = useState(false)

  return (
    <div style={{ display:'flex', height:'100vh', overflow:'hidden' }}>
      <aside style={{ width:col?72:252, flexShrink:0, background:'var(--sidebar-bg)', display:'flex', flexDirection:'column', transition:'width .2s ease', overflow:'hidden', borderRight:'1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ padding:col?'20px 0':'20px 20px', display:'flex', alignItems:'center', justifyContent:col?'center':'space-between', borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
          {!col && (
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <div style={{ width:36, height:36, borderRadius:10, background:'var(--primary)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <svg width="20" height="20" viewBox="0 0 100 100"><g fill="none" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 28 L32 68 L50 42 L68 68 L82 28"/></g></svg>
              </div>
              <span style={{ color:'white', fontWeight:800, fontSize:18, letterSpacing:-.5 }}>wanilo.</span>
            </div>
          )}
          <button onClick={() => setCol(v=>!v)} style={{ width:28, height:28, borderRadius:8, background:'rgba(255,255,255,0.08)', border:'none', color:'rgba(255,255,255,0.5)', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            {col ? <ChevronRight size={14}/> : <ChevronLeft size={14}/>}
          </button>
        </div>

        {!col && (
          <div style={{ margin:'10px 10px 4px', padding:'7px 12px', background:'rgba(99,102,241,0.2)', borderRadius:8, border:'1px solid rgba(99,102,241,0.3)' }}>
            <div style={{ display:'flex', alignItems:'center', gap:7 }}>
              <div style={{ width:6, height:6, borderRadius:3, background: role==='admin'?'#818CF8':'#34D399' }}/>
              <span style={{ color:role==='admin'?'#A5B4FC':'#6EE7B7', fontSize:11, fontWeight:700, textTransform:'uppercase', letterSpacing:.5 }}>{role==='admin'?'Administrateur':'Gérant'}</span>
            </div>
          </div>
        )}

        <nav style={{ flex:1, padding:'6px 8px', display:'flex', flexDirection:'column', gap:2, overflowY:'auto' }}>
          {NAV.map(({ to, end, icon: Icon, label, dot }) => (
            <NavLink key={to} to={to} end={end}
              style={({ isActive }) => ({
                display:'flex', alignItems:'center', gap:10,
                padding:col?'10px':'8px 12px',
                borderRadius:8, textDecoration:'none',
                justifyContent:col?'center':'flex-start',
                background:isActive?'rgba(99,102,241,0.3)':'transparent',
                color:isActive?'white':'rgba(255,255,255,0.5)',
                fontWeight:isActive?600:400, fontSize:13,
                border:isActive?'1px solid rgba(99,102,241,0.4)':'1px solid transparent',
                transition:'all .15s',
              })}>
              <Icon size={16}/>
              {!col && <span style={{ whiteSpace:'nowrap', flex:1 }}>{label}</span>}
              {dot && !col && <div style={{ width:6, height:6, borderRadius:3, background:'#EF4444', animation:'pulse 2s infinite' }}/>}
            </NavLink>
          ))}
          {role==='admin' && (
            <NavLink to="/managers"
              style={({ isActive }) => ({
                display:'flex', alignItems:'center', gap:10,
                padding:col?'10px':'8px 12px', borderRadius:8, textDecoration:'none',
                justifyContent:col?'center':'flex-start',
                background:isActive?'rgba(99,102,241,0.3)':'transparent',
                color:isActive?'white':'rgba(255,255,255,0.5)',
                fontWeight:isActive?600:400, fontSize:13,
                border:isActive?'1px solid rgba(99,102,241,0.4)':'1px solid transparent',
              })}>
              <Shield size={16}/>
              {!col && <span>Gérants</span>}
            </NavLink>
          )}
        </nav>

        <div style={{ padding:'8px', borderTop:'1px solid rgba(255,255,255,0.06)' }}>
          <button onClick={onLogout}
            style={{ width:'100%', display:'flex', alignItems:'center', gap:10, padding:col?'10px':'8px 12px', borderRadius:8, background:'transparent', color:'rgba(255,255,255,0.35)', cursor:'pointer', justifyContent:col?'center':'flex-start', fontSize:13, border:'none', transition:'all .15s' }}
            onMouseEnter={e => { (e.currentTarget as any).style.background='rgba(239,68,68,0.15)'; (e.currentTarget as any).style.color='#FCA5A5' }}
            onMouseLeave={e => { (e.currentTarget as any).style.background='transparent'; (e.currentTarget as any).style.color='rgba(255,255,255,0.35)' }}>
            <LogOut size={15}/>
            {!col && <span>Déconnexion</span>}
          </button>
        </div>
      </aside>

      <main style={{ flex:1, overflow:'auto', background:'var(--gray-50)' }}>
        <div style={{ background:'white', borderBottom:'1px solid var(--gray-100)', padding:'10px 28px', display:'flex', alignItems:'center', justifyContent:'flex-end', position:'sticky', top:0, zIndex:10, gap:12 }}>
          <div style={{ display:'flex', alignItems:'center', gap:7, padding:'6px 12px', background:'var(--success-light)', borderRadius:20, border:'1px solid var(--success-border)' }}>
            <div style={{ width:7, height:7, borderRadius:4, background:'var(--success)', animation:'pulse 2s infinite' }}/>
            <span style={{ fontSize:11, fontWeight:600, color:'var(--success)' }}>Temps réel actif</span>
          </div>
          <div style={{ width:32, height:32, borderRadius:8, background:'var(--primary-light)', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
            <Bell size={15} color="var(--primary)"/>
          </div>
        </div>
        <div style={{ padding:'28px 32px' }}>
          <Outlet/>
        </div>
      </main>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
    </div>
  )
}
