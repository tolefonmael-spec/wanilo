import React, { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import LoginPage from './pages/LoginPage'
import Layout from './components/Layout'
import DashboardPage from './pages/DashboardPage'
import ActivityPage from './pages/ActivityPage'
import UsersPage from './pages/UsersPage'
import DriversPage from './pages/DriversPage'
import TripsPage from './pages/TripsPage'
import SettingsPage from './pages/SettingsPage'
import ManagersPage from './pages/ManagersPage'
import TransactionsPage from './pages/TransactionsPage'
import MessagesPage from './pages/MessagesPage'
import MapPage from './pages/MapPage'

const LOCAL_KEY = 'wanilo_admin_v3'

export default function App() {
  const [authed, setAuthed] = useState(false)
  const [role, setRole] = useState('admin')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const local = localStorage.getItem(LOCAL_KEY)
    if (local) { setAuthed(true); setRole(local); setLoading(false); return }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        supabase.from('profiles').select('role').eq('id', session.user.id).single()
          .then(({ data: p }) => {
            if (p && ['admin','manager'].includes(p.role)) { setAuthed(true); setRole(p.role) }
            setLoading(false)
          })
      } else setLoading(false)
    })
  }, [])

  const handleLogin = (r: string) => { setAuthed(true); setRole(r) }
  const handleLogout = () => { localStorage.removeItem(LOCAL_KEY); supabase.auth.signOut(); setAuthed(false) }

  if (loading) return (
    <div style={{ display:'flex', height:'100vh', alignItems:'center', justifyContent:'center', background:'#F5F6FA', flexDirection:'column', gap:20 }}>
      <div style={{ width:52, height:52, borderRadius:14, background:'var(--primary)', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <svg width="28" height="28" viewBox="0 0 100 100"><g fill="none" stroke="white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 28 L32 68 L50 42 L68 68 L82 28"/></g></svg>
      </div>
      <p style={{ color:'var(--gray-400)', fontSize:13 }}>Chargement...</p>
    </div>
  )

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={!authed ? <LoginPage onLogin={handleLogin}/> : <Navigate to="/"/>}/>
        {authed ? (
          <Route path="/" element={<Layout role={role} onLogout={handleLogout}/>}>
            <Route index element={<DashboardPage/>}/>
            <Route path="activity" element={<ActivityPage/>}/>
            <Route path="users" element={<UsersPage/>}/>
            <Route path="drivers" element={<DriversPage/>}/>
            <Route path="trips" element={<TripsPage/>}/>
            <Route path="transactions" element={<TransactionsPage/>}/>
            <Route path="messages" element={<MessagesPage/>}/>
            <Route path="map" element={<MapPage/>}/>
            <Route path="settings" element={<SettingsPage role={role}/>}/>
            {role==='admin' && <Route path="managers" element={<ManagersPage/>}/>}
          </Route>
        ) : <Route path="*" element={<Navigate to="/login"/>}/>}
      </Routes>
    </BrowserRouter>
  )
}
