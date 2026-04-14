import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Users, Car, Map, BookOpen, Clock, TrendingUp, AlertCircle } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'

const StatCard = ({ icon: Icon, label, value, sub, color, bg, trend }: any) => (
  <div className="card" style={{ padding:24, display:'flex', flexDirection:'column', gap:16 }}>
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
      <div style={{ width:44, height:44, borderRadius:12, background:bg, display:'flex', alignItems:'center', justifyContent:'center' }}>
        <Icon size={20} color={color} strokeWidth={2}/>
      </div>
      {trend !== undefined && (
        <span style={{ fontSize:11, fontWeight:600, color: trend >= 0 ? 'var(--success)' : 'var(--danger)', background: trend >= 0 ? 'var(--success-light)' : 'var(--danger-light)', padding:'3px 8px', borderRadius:20 }}>
          {trend >= 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <div>
      <div style={{ fontSize:30, fontWeight:800, color:'var(--gray-900)', letterSpacing:-1 }}>{value.toLocaleString()}</div>
      <div style={{ fontSize:13, color:'var(--gray-500)', marginTop:2 }}>{label}</div>
      {sub && <div style={{ fontSize:11, color:'var(--gray-400)', marginTop:4 }}>{sub}</div>}
    </div>
  </div>
)

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background:'white', border:'1px solid var(--gray-200)', borderRadius:8, padding:'10px 14px', boxShadow:'var(--shadow-md)' }}>
      <p style={{ fontSize:11, color:'var(--gray-500)', marginBottom:4 }}>{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ fontSize:13, fontWeight:700, color:p.color }}>{p.value} {p.name}</p>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const [stats, setStats] = useState({ users:0, active:0, pending:0, suspended:0, drivers:0, pendingDrivers:0, trips:0, bookings:0 })
  const [tripsData, setTripsData] = useState<any[]>([])
  const [usersData, setUsersData] = useState<any[]>([])
  const [recentUsers, setRecentUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    try {
      const [pR, tR, bR, dR] = await Promise.all([
        supabase.from('profiles').select('account_status,role,created_at'),
        supabase.from('trips').select('created_at,status'),
        supabase.from('bookings').select('id'),
        supabase.from('driver_applications').select('id',{count:'exact',head:true}).eq('status','pending'),
      ])
      const p = pR.data ?? [], t = tR.data ?? []
      setStats({
        users:p.length, active:p.filter(x=>x.account_status==='active').length,
        pending:p.filter(x=>x.account_status==='pending_validation').length,
        suspended:p.filter(x=>x.account_status==='suspended').length,
        drivers:p.filter(x=>x.role==='driver').length,
        pendingDrivers:dR.count??0, trips:t.length, bookings:bR.data?.length??0
      })
      const td = [], ud = []
      for (let i=6; i>=0; i--) {
        const d = new Date(); d.setDate(d.getDate()-i)
        const label = d.toLocaleDateString('fr',{weekday:'short'})
        td.push({ label, Trajets: t.filter(x=>new Date(x.created_at).toDateString()===d.toDateString()).length })
        ud.push({ label, Inscrits: p.filter(x=>new Date(x.created_at).toDateString()===d.toDateString()).length })
      }
      setTripsData(td); setUsersData(ud)
      const { data: rec } = await supabase.from('profiles').select('first_name,last_name,email,account_status,role,created_at').order('created_at',{ascending:false}).limit(7)
      setRecentUsers(rec ?? [])
    } catch(e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])
  useEffect(() => {
    const ch = supabase.channel('dash_final')
      .on('postgres_changes',{event:'*',schema:'public',table:'profiles'},load)
      .on('postgres_changes',{event:'*',schema:'public',table:'trips'},load)
      .on('postgres_changes',{event:'*',schema:'public',table:'bookings'},load)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:400 }}>
      <div style={{ textAlign:'center' }}>
        <div style={{ width:40, height:40, border:'3px solid var(--primary-border)', borderTopColor:'var(--primary)', borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto 12px' }}/>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p style={{ color:'var(--gray-400)', fontSize:13 }}>Chargement...</p>
      </div>
    </div>
  )

  const stBadge: any = { active:'badge-active', pending_validation:'badge-pending', suspended:'badge-suspended' }
  const rlBadge: any = { passenger:'badge-passenger', driver:'badge-driver', manager:'badge-manager', admin:'badge-admin' }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Tableau de bord</h1>
        <p className="page-subtitle">Bienvenue — voici l'état de votre plateforme en temps réel</p>
      </div>

      {/* Alert si comptes en attente */}
      {stats.pending > 0 && (
        <div style={{ background:'var(--warning-light)', border:'1px solid var(--warning-border)', borderRadius:'var(--radius-md)', padding:'12px 16px', marginBottom:24, display:'flex', alignItems:'center', gap:10 }}>
          <AlertCircle size={16} color="var(--warning)"/>
          <span style={{ fontSize:13, color:'#92400E', fontWeight:500 }}>
            <strong>{stats.pending} compte(s)</strong> en attente de validation et <strong>{stats.pendingDrivers} dossier(s) conducteur</strong> à traiter
          </span>
        </div>
      )}

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px,1fr))', gap:16, marginBottom:28 }}>
        <StatCard icon={Users} label="Utilisateurs total" value={stats.users} sub={`${stats.pending} en attente`} color="var(--primary)" bg="var(--primary-light)" trend={5}/>
        <StatCard icon={TrendingUp} label="Comptes actifs" value={stats.active} color="var(--success)" bg="var(--success-light)"/>
        <StatCard icon={Clock} label="En attente" value={stats.pending} color="var(--warning)" bg="var(--warning-light)"/>
        <StatCard icon={Car} label="Conducteurs" value={stats.drivers} sub={`${stats.pendingDrivers} dossier(s)`} color="var(--purple)" bg="var(--purple-light)"/>
        <StatCard icon={Map} label="Trajets publiés" value={stats.trips} color="var(--cyan)" bg="var(--cyan-light)" trend={12}/>
        <StatCard icon={BookOpen} label="Réservations" value={stats.bookings} color="var(--warning)" bg="var(--warning-light)"/>
      </div>

      {/* Charts */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:24 }}>
        <div className="card" style={{ padding:24 }}>
          <h3 style={{ fontSize:14, fontWeight:700, color:'var(--gray-800)', marginBottom:4 }}>Trajets publiés</h3>
          <p style={{ fontSize:12, color:'var(--gray-400)', marginBottom:20 }}>7 derniers jours</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={tripsData} barSize={28}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--gray-100)" vertical={false}/>
              <XAxis dataKey="label" tick={{fontSize:11, fill:'var(--gray-400)'}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:11, fill:'var(--gray-400)'}} axisLine={false} tickLine={false}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Bar dataKey="Trajets" fill="var(--primary)" radius={[6,6,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card" style={{ padding:24 }}>
          <h3 style={{ fontSize:14, fontWeight:700, color:'var(--gray-800)', marginBottom:4 }}>Nouvelles inscriptions</h3>
          <p style={{ fontSize:12, color:'var(--gray-400)', marginBottom:20 }}>7 derniers jours</p>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={usersData}>
              <defs>
                <linearGradient id="gInscrits" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.15}/>
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--gray-100)" vertical={false}/>
              <XAxis dataKey="label" tick={{fontSize:11, fill:'var(--gray-400)'}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fontSize:11, fill:'var(--gray-400)'}} axisLine={false} tickLine={false}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Area type="monotone" dataKey="Inscrits" stroke="var(--success)" fill="url(#gInscrits)" strokeWidth={2} dot={{r:4, fill:'var(--success)'}}/>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent users */}
      <div className="card">
        <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--gray-100)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <h3 style={{ fontSize:14, fontWeight:700, color:'var(--gray-800)' }}>Derniers inscrits</h3>
          <span style={{ fontSize:12, color:'var(--gray-400)' }}>{recentUsers.length} utilisateurs</span>
        </div>
        <table style={{ width:'100%' }}>
          <thead>
            <tr>
              {['Utilisateur','Email','Rôle','Statut','Date inscription'].map(h => (
                <th key={h} className="table-header">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recentUsers.map((u, i) => (
              <tr key={i} className="table-row">
                <td className="table-cell">
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    {u.avatar_url ? <img src={u.avatar_url} style={{ width:34, height:34, borderRadius:10, objectFit:'cover' }}/> :
                      <div className="avatar" style={{ width:34, height:34, background:'var(--primary-light)', color:'var(--primary)', fontSize:13, borderRadius:10 }}>
                        {u.first_name?.[0]?.toUpperCase() ?? '?'}
                      </div>}
                    <span style={{ fontSize:13, fontWeight:600, color:'var(--gray-800)' }}>{u.first_name} {u.last_name}</span>
                  </div>
                </td>
                <td className="table-cell" style={{ color:'var(--gray-500)', fontSize:13 }}>{u.email}</td>
                <td className="table-cell"><span className={`badge ${rlBadge[u.role] ?? 'badge-passenger'}`}>{u.role}</span></td>
                <td className="table-cell"><span className={`badge ${stBadge[u.account_status] ?? 'badge-pending'}`}>
                  {u.account_status === 'active' ? 'Actif' : u.account_status === 'pending_validation' ? 'En attente' : 'Suspendu'}
                </span></td>
                <td className="table-cell" style={{ color:'var(--gray-400)', fontSize:12 }}>{new Date(u.created_at).toLocaleDateString('fr', { day:'2-digit', month:'short', year:'numeric' })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
