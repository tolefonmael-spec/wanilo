import React, { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Search, X, CreditCard, ArrowUpRight, ArrowDownLeft, RefreshCw } from 'lucide-react'

const STATUS_CFG: any = {
  processing: { bg:'#FFF7ED', c:'#C2410C', l:'En cours' },
  held:        { bg:'#EFF6FF', c:'#1D4ED8', l:'En attente (escrow)' },
  released:    { bg:'var(--success-light)', c:'var(--success)', l:'Versé' },
  refunded:    { bg:'#FEF3C7', c:'#D97706', l:'Remboursé' },
  failed:      { bg:'var(--danger-light)', c:'var(--danger)', l:'Échoué' },
}

const PROVIDER_CFG: any = {
  mtn_momo:   { label:'MTN MoMo', color:'#FFC107', emoji:'🟡' },
  moov_money: { label:'Moov Money', color:'#1565C0', emoji:'🔵' },
  celtis_cash:{ label:'Celtis Cash', color:'#7B1FA2', emoji:'🟣' },
}

export default function TransactionsPage() {
  const [payments, setPayments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sel, setSel] = useState<any>(null)
  const [stats, setStats] = useState({ total: 0, held: 0, released: 0, refunded: 0, totalAmount: 0 })

  const load = async () => {
    setLoading(true)
    const { data } = await supabase.from('payments')
      .select(`*, 
        passenger:profiles!payments_passenger_id_fkey(first_name, last_name, email, phone),
        driver:profiles!payments_driver_id_fkey(first_name, last_name, phone),
        booking:bookings(seats_booked, status, trip:trips(origin_address, destination_address, departure_time))
      `)
      .order('created_at', { ascending: false })
    const p = data ?? []
    setPayments(p)
    setStats({
      total: p.length,
      held: p.filter((x:any) => x.status === 'held').length,
      released: p.filter((x:any) => x.status === 'released').length,
      refunded: p.filter((x:any) => x.status === 'refunded').length,
      totalAmount: p.reduce((sum:number, x:any) => sum + (x.amount || 0), 0),
    })
    setLoading(false)
  }

  useEffect(() => { load() }, [])
  useEffect(() => {
    const ch = supabase.channel('payments_live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, load)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  const filtered = payments.filter(p => {
    if (filter !== 'all' && p.status !== filter) return false
    if (!search.trim()) return true
    const q = search.toLowerCase()
    return p.passenger?.first_name?.toLowerCase().includes(q) ||
      p.passenger?.last_name?.toLowerCase().includes(q) ||
      p.passenger?.phone?.includes(q) ||
      p.driver?.first_name?.toLowerCase().includes(q)
  })

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Transactions</h1>
        <p className="page-subtitle">Suivi complet des paiements — escrow, versements, remboursements</p>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:14, marginBottom:24 }}>
        {[
          { label:'Total transactions', value:stats.total, color:'var(--primary)', bg:'var(--primary-light)' },
          { label:'Volume total', value:`${stats.totalAmount.toLocaleString()} FCFA`, color:'var(--gray-700)', bg:'var(--gray-100)' },
          { label:'En escrow', value:stats.held, color:'#1D4ED8', bg:'#EFF6FF' },
          { label:'Versés conducteurs', value:stats.released, color:'var(--success)', bg:'var(--success-light)' },
          { label:'Remboursés', value:stats.refunded, color:'var(--warning)', bg:'var(--warning-light)' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className="card" style={{ padding:16 }}>
            <p style={{ fontSize:11, color:'var(--gray-400)', marginBottom:6, textTransform:'uppercase', letterSpacing:.4 }}>{label}</p>
            <p style={{ fontSize:20, fontWeight:800, color }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:8, marginBottom:16, flexWrap:'wrap' }}>
        {[{k:'all',l:'Toutes'},{k:'held',l:'Escrow'},{k:'released',l:'Versées'},{k:'refunded',l:'Remboursées'},{k:'failed',l:'Échouées'}].map(({k,l}) => (
          <button key={k} onClick={() => setFilter(k)} className={`filter-pill ${filter===k?'filter-pill-active':'filter-pill-inactive'}`}>{l}</button>
        ))}
      </div>

      <div className="search-bar" style={{ marginBottom:20 }}>
        <Search size={15} color="var(--gray-400)"/>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Passager, conducteur, téléphone..."/>
        {search && <button onClick={() => setSearch('')} style={{ background:'none', border:'none', cursor:'pointer', display:'flex' }}><X size={14} color="var(--gray-400)"/></button>}
      </div>

      {loading ? <div style={{ textAlign:'center', padding:60, color:'var(--gray-400)' }}>Chargement...</div> : (
        <div className="card" style={{ overflow:'hidden' }}>
          <table style={{ width:'100%' }}>
            <thead>
              <tr>{['Date','Passager','Conducteur','Trajet','Montant','Commission','Versement','Mode','Statut',''].map(h => <th key={h} className="table-header">{h}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.map(p => {
                const cfg = STATUS_CFG[p.status] ?? STATUS_CFG.held
                const prov = PROVIDER_CFG[p.provider] ?? { label: p.provider, emoji:'💳' }
                const trip = p.booking?.trip
                return (
                  <tr key={p.id} className="table-row">
                    <td className="table-cell" style={{ fontSize:11, color:'var(--gray-400)', whiteSpace:'nowrap' }}>
                      {new Date(p.created_at).toLocaleDateString('fr',{day:'2-digit',month:'short'})}<br/>
                      <span style={{ fontSize:10 }}>{new Date(p.created_at).toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit'})}</span>
                    </td>
                    <td className="table-cell">
                      <p style={{ fontSize:12, fontWeight:600, margin:0 }}>{p.passenger?.first_name} {p.passenger?.last_name}</p>
                      <p style={{ fontSize:11, color:'var(--gray-400)', margin:0 }}>{p.passenger?.phone}</p>
                    </td>
                    <td className="table-cell">
                      <p style={{ fontSize:12, fontWeight:600, margin:0 }}>{p.driver?.first_name} {p.driver?.last_name}</p>
                      <p style={{ fontSize:11, color:'var(--gray-400)', margin:0 }}>{p.driver?.phone}</p>
                    </td>
                    <td className="table-cell">
                      <p style={{ fontSize:11, margin:0, maxWidth:130, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                        {trip?.origin_address?.substring(0,20)}...
                      </p>
                      <p style={{ fontSize:11, color:'var(--gray-400)', margin:0, maxWidth:130, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                        → {trip?.destination_address?.substring(0,20)}...
                      </p>
                    </td>
                    <td className="table-cell" style={{ fontWeight:800, color:'var(--gray-900)', whiteSpace:'nowrap' }}>
                      {p.amount?.toLocaleString()} FCFA
                    </td>
                    <td className="table-cell" style={{ fontSize:12, color:'var(--danger)', whiteSpace:'nowrap' }}>
                      {p.platform_fee?.toLocaleString()} FCFA
                    </td>
                    <td className="table-cell" style={{ fontSize:12, color:'var(--success)', fontWeight:700, whiteSpace:'nowrap' }}>
                      {p.driver_payout?.toLocaleString()} FCFA
                    </td>
                    <td className="table-cell">
                      <span style={{ fontSize:12 }}>{prov.emoji} {prov.label}</span>
                    </td>
                    <td className="table-cell">
                      <span style={{ fontSize:10, padding:'3px 9px', borderRadius:20, background:cfg.bg, color:cfg.c, fontWeight:700, whiteSpace:'nowrap' }}>{cfg.l}</span>
                    </td>
                    <td className="table-cell">
                      <button onClick={() => setSel(p)} className="btn btn-ghost" style={{ padding:'5px 10px', fontSize:11 }}>Détails</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <div style={{ textAlign:'center', padding:40, color:'var(--gray-400)' }}>Aucune transaction</div>}
        </div>
      )}

      {/* Detail panel */}
      {sel && (
        <>
          <div className="overlay" onClick={() => setSel(null)}/>
          <div className="side-panel">
            <div style={{ padding:'24px 24px 20px', borderBottom:'1px solid var(--gray-100)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <h2 style={{ fontSize:17, fontWeight:800 }}>Détail transaction</h2>
              <button onClick={() => setSel(null)} style={{ width:30, height:30, borderRadius:8, background:'var(--gray-100)', border:'none', cursor:'pointer' }}>✕</button>
            </div>
            <div style={{ padding:24 }}>
              {(()=>{ const cfg = STATUS_CFG[sel.status]??STATUS_CFG.held; return (
                <div style={{ background:cfg.bg, borderRadius:10, padding:'12px 16px', marginBottom:16, border:`1px solid ${cfg.c}30` }}>
                  <span style={{ color:cfg.c, fontWeight:700, fontSize:14 }}>{cfg.l}</span>
                </div>
              )})()}

              <div style={{ background:'var(--gray-50)', borderRadius:12, padding:16, marginBottom:16 }}>
                <p style={{ fontSize:11, fontWeight:700, color:'var(--gray-400)', textTransform:'uppercase', marginBottom:10 }}>Parties</p>
                {[
                  ['Passager', `${sel.passenger?.first_name} ${sel.passenger?.last_name} — ${sel.passenger?.phone}`],
                  ['Conducteur', `${sel.driver?.first_name} ${sel.driver?.last_name} — ${sel.driver?.phone}`],
                ].map(([l,v]) => (
                  <div key={l} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid var(--gray-100)' }}>
                    <span style={{ fontSize:12, color:'var(--gray-500)' }}>{l}</span>
                    <span style={{ fontSize:12, fontWeight:500 }}>{v}</span>
                  </div>
                ))}
              </div>

              <div style={{ background:'var(--gray-50)', borderRadius:12, padding:16, marginBottom:16 }}>
                <p style={{ fontSize:11, fontWeight:700, color:'var(--gray-400)', textTransform:'uppercase', marginBottom:10 }}>Montants</p>
                {[
                  ['Montant total', `${sel.amount?.toLocaleString()} FCFA`],
                  ['Commission Wanilo (10%)', `${sel.platform_fee?.toLocaleString()} FCFA`],
                  ['Versement conducteur', `${sel.driver_payout?.toLocaleString()} FCFA`],
                  ['Mode de paiement', (PROVIDER_CFG[sel.provider]?.label ?? sel.provider)],
                  ['Numéro payeur', sel.phone_number ?? '—'],
                  ['Date', new Date(sel.created_at).toLocaleString('fr')],
                  ['ID', sel.id.substring(0,20) + '...'],
                ].map(([l,v]) => (
                  <div key={l} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid var(--gray-100)' }}>
                    <span style={{ fontSize:12, color:'var(--gray-500)' }}>{l}</span>
                    <span style={{ fontSize:12, fontWeight:500 }}>{v}</span>
                  </div>
                ))}
              </div>

              {sel.booking?.trip && (
                <div style={{ background:'var(--gray-50)', borderRadius:12, padding:16 }}>
                  <p style={{ fontSize:11, fontWeight:700, color:'var(--gray-400)', textTransform:'uppercase', marginBottom:10 }}>Trajet</p>
                  <p style={{ fontSize:13, fontWeight:600, margin:'0 0 4px' }}>{sel.booking.trip.origin_address}</p>
                  <p style={{ fontSize:12, color:'var(--gray-500)', margin:0 }}>→ {sel.booking.trip.destination_address}</p>
                  <p style={{ fontSize:11, color:'var(--gray-400)', marginTop:6 }}>
                    {new Date(sel.booking.trip.departure_time).toLocaleString('fr')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
