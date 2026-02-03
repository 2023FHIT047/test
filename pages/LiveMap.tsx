
import React, { useState, useEffect, useMemo } from 'react';
import Header from '../components/layout/Header';
import { MapContainer, TileLayer, Marker, Popup, useMap, LayersControl } from 'react-leaflet';
import L from 'leaflet';
import { useAuth } from '../contexts/AuthContext';
import { MapPin, Search, Loader2, Megaphone, ShieldCheck, Clock, ArrowLeft, LayoutDashboard, CheckCircle2 } from 'lucide-react';
import { supabase, INDIA_BOUNDS, INDIA_CENTER } from '../integrations/supabase/client';
import { formatDateTime } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

const { BaseLayer, Overlay } = LayersControl;

const ChangeView = ({ center, zoom }: { center: [number, number], zoom: number }) => {
  const map = useMap();
  useEffect(() => { 
    map.flyTo(center, zoom, { duration: 1.5 }); 
  }, [center, zoom, map]);
  return null;
};

const MapInvalidator = () => {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, [map]);
  return null;
};

const LiveMap: React.FC = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [activeIncident, setActiveIncident] = useState<any>(null);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  
  const [mapCenter, setMapCenter] = useState<[number, number]>(INDIA_CENTER);
  const [mapZoom, setMapZoom] = useState(5);

  const mapIcons = useMemo(() => {
    const createIcon = (color: string) => new L.Icon({
      iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
      shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });
    return {
      critical: createIcon('red'),
      high: createIcon('orange'),
      medium: createIcon('yellow'),
      low: createIcon('blue'),
      resolved: createIcon('grey'),
      resource: createIcon('green'),
    };
  }, []);

  const fetchIncidents = async () => {
    const { data } = await (supabase.from('incidents').select('*') as any).order('created_at', { ascending: false });
    // Fetch all for complete situational awareness including history
    setIncidents(data || []);
  };

  useEffect(() => {
    fetchIncidents();
    // Subscribe to real-time changes
    const channel = supabase.channel('map_realtime_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => {
        fetchIncidents();
      })
      .subscribe();
    
    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&countrycodes=in&limit=1`);
      const data = await res.json();
      if (data && data.length > 0) {
        setMapCenter([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
        setMapZoom(14);
      }
    } catch (error) { console.error(error); } finally { setIsSearching(false); }
  };

  const handleBack = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="h-screen flex flex-col bg-white overflow-hidden">
      <Header />
      <div className="flex-grow flex relative">
        <button 
          onClick={handleBack}
          className="absolute top-4 left-4 z-[1001] flex items-center gap-2 px-4 py-2 bg-white/90 backdrop-blur-md border border-slate-200 rounded-xl shadow-xl text-slate-900 font-bold text-xs hover:bg-red-50 hover:text-red-600 transition-all active:scale-95 lg:hidden"
        >
          <ArrowLeft size={16} /> Exit
        </button>

        <div className="w-80 border-r border-slate-200 h-full overflow-y-auto hidden lg:flex flex-col bg-white shadow-xl z-10">
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <MapPin className="text-red-600" size={20} /> 
              {profile?.city || 'India Sector'}
            </h2>
            <button 
              onClick={handleBack}
              title="Return to Dashboard"
              className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
            >
              <ArrowLeft size={18} />
            </button>
          </div>
          <div className="p-4">
            <form onSubmit={handleSearch} className="relative">
              {isSearching ? <Loader2 className="absolute left-3 top-1/2 -translate-y-1/2 text-red-600 animate-spin" size={18} /> : <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />}
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search Indian area..." className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-sm font-medium text-black" />
            </form>
          </div>
          <div className="flex-grow overflow-y-auto px-4 pb-4 space-y-3">
            {incidents.length > 0 ? (
              incidents.map((incident) => (
                <div 
                  key={incident.id} 
                  onClick={() => { setActiveIncident(incident); setMapCenter([incident.latitude, incident.longitude]); setMapZoom(15); }} 
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${incident.status === 'resolved' ? 'opacity-60 bg-slate-50 grayscale-[0.5]' : ''} ${activeIncident?.id === incident.id ? 'border-red-500 bg-red-50 shadow-md transform scale-[1.02]' : 'border-slate-100 hover:border-slate-300 bg-white'}`}
                >
                  <div className="flex justify-between items-center mb-2">
                    {incident.status === 'resolved' ? (
                      <span className="bg-blue-600 text-white px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest flex items-center gap-1"><CheckCircle2 size={10} /> Resolved</span>
                    ) : (
                      <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${incident.severity === 'critical' ? 'bg-red-600 text-white' : 'bg-orange-500 text-white'}`}>{incident.severity}</span>
                    )}
                    <span className="text-[8px] font-black uppercase text-slate-400">{incident.city}</span>
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm mb-1">{incident.title}</h3>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold"><Clock size={10} /> {formatDateTime(incident.created_at)}</div>
                </div>
              ))
            ) : (
              <div className="py-20 text-center px-4">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4"><Megaphone className="text-slate-300" size={24} /></div>
                <h3 className="font-bold text-slate-900 mb-1">No Active Threats</h3>
                <p className="text-xs text-slate-500">The current sector is clear of reported emergencies.</p>
              </div>
            )}
          </div>
          <div className="p-4 border-t border-slate-100">
            <button 
              onClick={handleBack}
              className="w-full flex items-center justify-center gap-2 py-3 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-black transition-all shadow-lg"
            >
              <LayoutDashboard size={14} /> Back to Command Hub
            </button>
          </div>
        </div>
        <div className="flex-grow relative z-0">
          <MapContainer 
            center={mapCenter} 
            zoom={mapZoom} 
            maxBounds={INDIA_BOUNDS}
            maxBoundsViscosity={1.0}
            minZoom={5}
            style={{ height: '100%', width: '100%', background: '#0f172a' }} 
            zoomControl={false}
          >
            <MapInvalidator />
            <ChangeView center={mapCenter} zoom={mapZoom} />
            <LayersControl position="topright">
              <BaseLayer checked name="Streets"><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /></BaseLayer>
              <BaseLayer name="Satellite"><TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" /></BaseLayer>
              <Overlay checked name="Incidents">
                <div className="incidents-layer">
                  {incidents.filter(i => typeof i.latitude === 'number' && typeof i.longitude === 'number').map((incident) => (
                    <Marker key={incident.id} position={[incident.latitude, incident.longitude]} icon={incident.status === 'resolved' ? mapIcons.resolved : ((mapIcons as any)[incident.severity] || mapIcons.low)}>
                      <Popup>
                        <div className="min-w-[150px]">
                          <div className="flex items-center justify-between mb-2">
                            {incident.status === 'resolved' ? (
                              <span className="text-[10px] font-black uppercase text-blue-600 flex items-center gap-1"><CheckCircle2 size={12} /> Resolved</span>
                            ) : (
                              <span className="text-[10px] font-black uppercase text-red-600">{incident.severity}</span>
                            )}
                            {/* Corrected comparison: use status !== 'resolved' instead of !status === 'resolved' */}
                            {incident.verified && incident.status !== 'resolved' && <span className="flex items-center gap-1 text-[8px] font-bold text-green-600"><ShieldCheck size={10} /> AI Verified</span>}
                          </div>
                          <h4 className={`font-bold text-slate-900 leading-tight mb-1 ${incident.status === 'resolved' ? 'line-through opacity-50' : ''}`}>{incident.title}</h4>
                          <p className="text-xs text-slate-600 mb-2">{incident.description}</p>
                          <div className="text-[10px] text-slate-400 italic">{incident.city} • {formatDateTime(incident.created_at)}</div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </div>
              </Overlay>
            </LayersControl>
          </MapContainer>
          <div className="absolute top-4 right-16 z-[400] hidden lg:block">
            <div className="bg-white/90 backdrop-blur-md px-4 py-2 rounded-xl shadow-lg border border-slate-200 flex items-center gap-3">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">National Sector Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveMap;
