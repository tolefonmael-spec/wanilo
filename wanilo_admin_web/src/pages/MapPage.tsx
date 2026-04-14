import React, { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { MapPin, Navigation, Clock, Users, RefreshCw } from 'lucide-react'

const GOOGLE_MAPS_KEY = 'AIzaSyB5W-FX5OZNhDUia_q061Umfg3flyZmoRA'

declare global { interface Window { google: any; initMap: () => void } }

export default function MapPage() {
  const mapRef = useRef<HTMLDivElement>(null)
  const [mapLoaded, setMapLoaded] = useState(false)
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const markersRef = useRef<any[]>([])
  const mapInstanceRef = useRef<any>(null)
  const [filter, setFilter] = useState<'all'|'in_progress'|'scheduled'>('all')
  const [sel, setSel] = useState<any>(null)
  const [lastUpdate, setLastUpdate] = useState(new Date())

  // Load Google Maps
  useEffect(() => {
    if (window.google) { setMapLoaded(true); return }
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_KEY}&libraries=places`
    script.async = true
    script.onload = () => setMapLoaded(true)
    document.head.appendChild(script)
  }, [])

  const loadTrips = async () => {
    const { data } = await supabase.from('trips')
      .select(`*, driver:profiles!trips_driver_id_fkey(first_name, last_name, phone, avatar_url),
        bookings(count)`)
      .in('status', ['scheduled', 'in_progress', 'driver_departed'])
      .order('departure_time', { ascending: true })
    setTrips(data ?? [])
    setLastUpdate(new Date())
    setLoading(false)
  }

  useEffect(() => {
    loadTrips()
    const interval = setInterval(loadTrips, 30000) // refresh every 30s
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const ch = supabase.channel('map_live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, loadTrips)
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  // Init map
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || mapInstanceRef.current) return
    mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
      center: { lat: 6.3654, lng: 2.4183 }, // Cotonou
      zoom: 10,
      mapTypeId: 'roadmap',
      styles: [
        { featureType:'all', elementType:'geometry', stylers:[{ color:'#f5f5f5' }] },
        { featureType:'water', elementType:'geometry', stylers:[{ color:'#c9c9c9' }] },
        { featureType:'road', elementType:'geometry', stylers:[{ color:'#ffffff' }] },
        { featureType:'road.arterial', elementType:'geometry', stylers:[{ color:'#e8e8e8' }] },
        { featureType:'poi', elementType:'labels', stylers:[{ visibility:'off' }] },
      ],
    })
  }, [mapLoaded])

  // Geocode and add markers
  useEffect(() => {
    if (!mapLoaded || !mapInstanceRef.current || trips.length === 0) return
    const map = mapInstanceRef.current

    // Clear old markers
    markersRef.current.forEach(m => m.setMap(null))
    markersRef.current = []

    const filtered = filter === 'all' ? trips : trips.filter(t => t.status === filter)

    filtered.forEach(async (trip) => {
      const geocoder = new window.google.maps.Geocoder()
      // Geocode origin
      geocoder.geocode({ address: trip.origin_address + ', Bénin' }, (results: any, status: string) => {
        if (status !== 'OK' || !results[0]) return
        const pos = results[0].geometry.location
        const isActive = trip.status === 'in_progress'

        const marker = new window.google.maps.Marker({
          position: pos,
          map,
          title: `${trip.driver?.first_name} ${trip.driver?.last_name}`,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: isActive ? 12 : 8,
            fillColor: isActive ? '#10B981' : '#2B2FDE',
            fillOpacity: 1,
            strokeColor: 'white',
            strokeWeight: 2,
          },
          animation: isActive ? window.google.maps.Animation.BOUNCE : null,
        })

        const infoWindow = new window.google.maps.InfoWindow({
          content: `
            <div style="padding:10px;min-width:200px;font-family:Inter,sans-serif">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
                <div style="width:8px;height:8px;border-radius:4px;background:${isActive?'#10B981':'#2B2FDE'}"></div>
                <strong style="font-size:13px">${isActive ? '🔴 EN COURS' : '🔵 PLANIFIÉ'}</strong>
              </div>
              <p style="margin:0 0 4px;font-size:13px;font-weight:600">${trip.driver?.first_name} ${trip.driver?.last_name}</p>
              <p style="margin:0 0 4px;font-size:11px;color:#6B7280">${trip.driver?.phone}</p>
              <div style="background:#F9FAFB;border-radius:8px;padding:8px;margin-top:8px">
                <p style="margin:0 0 4px;font-size:11px"><strong>De :</strong> ${trip.origin_address?.substring(0,35)}</p>
                <p style="margin:0;font-size:11px"><strong>Vers :</strong> ${trip.destination_address?.substring(0,35)}</p>
              </div>
              <p style="margin:8px 0 0;font-size:11px;color:#6B7280">
                ${trip.booked_seats ?? 0}/${trip.available_seats} places • ${trip.price_per_seat?.toLocaleString()} FCFA/place
              </p>
            </div>
          `
        })

        marker.addListener('click', () => {
          infoWindow.open(map, marker)
          setSel(trip)
        })

        markersRef.current.push(marker)
      })
    })
  }, [trips, filter, mapLoaded])

  const filteredTrips = filter === 'all' ? trips : trips.filter(t => t.status === filter)
  const inProgressCount = trips.filter(t => t.status === 'in_progress').length
  const scheduledCount = trips.filter(t => t.status === 'scheduled').length

  return (
    <div>
      <div className="page-header" style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <h1 className="page-title">Carte en direct</h1>
          <p className="page-subtitle">Suivi GPS de tous les trajets actifs</p>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ fontSize:11, color:'var(--gray-400)' }}>
            Mis à jour : {lastUpdate.toLocaleTimeString('fr',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}
          </div>
          <button onClick={loadTrips} className="btn btn-ghost" style={{ padding:'8px 14px', gap:6 }}>
            <RefreshCw size={14}/> Actualiser
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display:'flex', gap:12, marginBottom:20 }}>
        <div className="card" style={{ padding:'12px 18px', display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:8, height:8, borderRadius:4, background:'#10B981', animation:'pulse 1.5s infinite' }}/>
          <span style={{ fontSize:14, fontWeight:700, color:'#10B981' }}>{inProgressCount} en cours</span>
        </div>
        <div className="card" style={{ padding:'12px 18px', display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:8, height:8, borderRadius:4, background:'var(--primary)' }}/>
          <span style={{ fontSize:14, fontWeight:700, color:'var(--primary)' }}>{scheduledCount} planifiés</span>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        {[{k:'all',l:'Tous'},{k:'in_progress',l:'En cours'},{k:'scheduled',l:'Planifiés'}].map(({k,l}) => (
          <button key={k} onClick={() => setFilter(k as any)} className={`filter-pill ${filter===k?'filter-pill-active':'filter-pill-inactive'}`}>{l}</button>
        ))}
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 300px', gap:20 }}>
        {/* Map */}
        <div className="card" style={{ overflow:'hidden', height:500 }}>
          {!mapLoaded ? (
            <div style={{ height:'100%', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:12 }}>
              <div style={{ width:36, height:36, border:'3px solid var(--primary-border)', borderTopColor:'var(--primary)', borderRadius:'50%', animation:'spin .8s linear infinite' }}/>
              <p style={{ color:'var(--gray-400)', fontSize:13 }}>Chargement de la carte...</p>
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : (
            <div ref={mapRef} style={{ width:'100%', height:'100%' }}/>
          )}
        </div>

        {/* List */}
        <div className="card" style={{ overflow:'hidden', display:'flex', flexDirection:'column' }}>
          <div style={{ padding:'14px 16px', borderBottom:'1px solid var(--gray-100)', fontWeight:700, fontSize:13 }}>
            Trajets ({filteredTrips.length})
          </div>
          <div style={{ overflow:'auto', flex:1 }}>
            {filteredTrips.map(t => {
              const d = t.driver
              const isActive = t.status === 'in_progress'
              return (
                <div key={t.id}
                  onClick={() => setSel(t)}
                  style={{ padding:'12px 14px', borderBottom:'1px solid var(--gray-50)', cursor:'pointer', background:sel?.id===t.id?'var(--primary-light)':'white', borderLeft:isActive?'3px solid #10B981':'3px solid transparent' }}
                  onMouseEnter={e => { if(sel?.id!==t.id)(e.currentTarget as any).style.background='var(--gray-50)' }}
                  onMouseLeave={e => { if(sel?.id!==t.id)(e.currentTarget as any).style.background='white' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                    <div style={{ width:8, height:8, borderRadius:4, background:isActive?'#10B981':'var(--primary)', flexShrink:0, animation:isActive?'pulse 1.5s infinite':'none' }}/>
                    <span style={{ fontSize:12, fontWeight:700, color:isActive?'#10B981':'var(--primary)' }}>{isActive?'EN COURS':'Planifié'}</span>
                  </div>
                  <p style={{ fontSize:12, fontWeight:600, margin:'0 0 2px' }}>{d?.first_name} {d?.last_name}</p>
                  <p style={{ fontSize:11, color:'var(--gray-400)', margin:'0 0 4px' }}>{d?.phone}</p>
                  <p style={{ fontSize:11, color:'var(--gray-600)', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                    {t.origin_address?.substring(0,22)}... → {t.destination_address?.substring(0,22)}...
                  </p>
                  <p style={{ fontSize:10, color:'var(--gray-400)', margin:'4px 0 0' }}>
                    {new Date(t.departure_time).toLocaleString('fr',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})} · {t.booked_seats ?? 0}/{t.available_seats} places
                  </p>
                </div>
              )
            })}
            {filteredTrips.length === 0 && (
              <div style={{ padding:40, textAlign:'center', color:'var(--gray-400)' }}>
                <MapPin size={28} color="var(--gray-300)" style={{ margin:'0 auto 10px', display:'block' }}/>
                Aucun trajet actif
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Selected trip detail */}
      {sel && (
        <div className="card" style={{ marginTop:20, padding:20 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
            <h3 style={{ fontWeight:700, fontSize:14, margin:0 }}>Détail du trajet sélectionné</h3>
            <button onClick={() => setSel(null)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)', fontSize:18 }}>✕</button>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16 }}>
            {[
              ['Conducteur', `${sel.driver?.first_name} ${sel.driver?.last_name}`],
              ['Téléphone', sel.driver?.phone ?? '—'],
              ['Places', `${sel.booked_seats ?? 0}/${sel.available_seats}`],
              ['Prix/place', `${sel.price_per_seat?.toLocaleString()} FCFA`],
              ['Départ', sel.origin_address?.substring(0,30) + '...'],
              ['Arrivée', sel.destination_address?.substring(0,30) + '...'],
              ['Heure', new Date(sel.departure_time).toLocaleString('fr',{hour:'2-digit',minute:'2-digit'})],
              ['Statut', sel.status === 'in_progress' ? '🟢 En cours' : '🔵 Planifié'],
            ].map(([l, v]) => (
              <div key={l} style={{ background:'var(--gray-50)', borderRadius:8, padding:12 }}>
                <p style={{ fontSize:11, color:'var(--gray-400)', margin:'0 0 4px', textTransform:'uppercase', letterSpacing:.4 }}>{l}</p>
                <p style={{ fontSize:13, fontWeight:600, margin:0, color:'var(--gray-800)' }}>{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}`}</style>
    </div>
  )
}
