
import React, { useState, useEffect, useMemo } from 'react';
import Header from '../components/layout/Header';
import { 
  AlertCircle, 
  MapPin, 
  CheckCircle, 
  Clock, 
  Megaphone, 
  ShieldCheck, 
  History, 
  BookOpen, 
  Activity, 
  ChevronRight, 
  Map as MapIcon, 
  PhoneCall, 
  Search, 
  Navigation, 
  Loader2, 
  Eye,
  Filter,
  ArrowUpDown,
  X,
  CheckCircle2
} from 'lucide-react';
import { getSeverityColor, getStatusColor, cn, formatDateTime } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMap, Popup } from 'react-leaflet';
import L from 'leaflet';
import { supabase, INDIA_BOUNDS, INDIA_CENTER } from '../integrations/supabase/client';
import { Incident } from '../types';

type TabType = 'feed' | 'my-reports' | 'resources' | 'safety';

const createIcon = (color: string) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const mapIcons = {
  critical: createIcon('red'),
  high: createIcon('orange'),
  medium: createIcon('yellow'),
  low: createIcon('blue'),
  resolved: createIcon('grey'),
  user: createIcon('violet')
};

const MapController = ({ center, zoom }: { center: [number, number], zoom: number }) => {
  const map = useMap();
  useEffect(() => { map.flyTo(center, zoom, { duration: 1.5 }); }, [center, zoom, map]);
  return null;
};

const CommunityDashboard: React.FC = () => {
  const { profile, user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('feed');
  const [reports, setReports] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [mapCenter, setMapCenter] = useState<[number, number]>(INDIA_CENTER);
  const [mapZoom, setMapZoom] = useState(4);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const fetchReports = async () => {
    setIsLoading(true);
    const { data } = await (supabase.from('incidents').select('*') as any).order('created_at', { ascending: false });
    setReports(data || []);
    setIsLoading(false);
  };

  useEffect(() => {
    fetchReports();
    // Real-time listener for status changes
    const channel = supabase.channel('community_realtime_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => {
        fetchReports();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const activeCityReports = useMemo(() => {
    // Show all city reports so users can see active threats and historical resolutions
    return reports.filter(r => r.city === profile?.city);
  }, [reports, profile?.city]);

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
    } catch (err) { console.error(err); } finally { setIsSearching(false); }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Header />
      <main className="max-w-screen-2xl mx-auto px-4 sm:px-12 py-10">
        
        <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-1 bg-yellow-500"></div>
              <span className="text-[10px] font-black uppercase tracking-[0.4em] text-[#002147]">Resident Operational Deck</span>
            </div>
            <h1 className="text-4xl font-black text-[#002147] tracking-tight uppercase">Welcome, {profile?.full_name?.split(' ')[0]}</h1>
            <p className="text-slate-500 mt-2 font-medium">Monitoring active crisis vectors in the {profile?.city} sector.</p>
          </div>
          <Link to="/report" className="px-8 py-4 bg-[#002147] text-white font-black uppercase tracking-widest text-[11px] rounded shadow-xl hover:bg-slate-900 transition-all flex items-center gap-3 border-b-4 border-yellow-500">
            <Megaphone size={16} /> Transmit Incident Report
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          <div className="bg-white p-8 border-l-4 border-red-600 shadow-sm flex items-center justify-between group hover:shadow-md transition-shadow">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Regional Alerts</p>
              <p className="text-4xl font-black text-[#002147]">{activeCityReports.filter(r => r.status !== 'resolved').length}</p>
            </div>
            <AlertCircle className="text-red-600 opacity-20 group-hover:opacity-100 transition-opacity" size={40} />
          </div>
          <div className="bg-white p-8 border-l-4 border-yellow-500 shadow-sm flex items-center justify-between group hover:shadow-md transition-shadow">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">My Reports</p>
              <p className="text-4xl font-black text-[#002147]">{reports.filter(r => r.reporter_id === user?.id).length}</p>
            </div>
            <History className="text-yellow-500 opacity-20 group-hover:opacity-100 transition-opacity" size={40} />
          </div>
          <div className="bg-white p-8 border-l-4 border-[#002147] shadow-sm flex items-center justify-between group hover:shadow-md transition-shadow">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Sector History</p>
              <p className="text-2xl font-black text-[#002147] uppercase">{activeCityReports.filter(r => r.status === 'resolved').length} Resolved</p>
            </div>
            <ShieldCheck className="text-[#002147] opacity-20 group-hover:opacity-100 transition-opacity" size={40} />
          </div>
        </div>

        <div className="flex border-b border-slate-200 mb-10 overflow-x-auto no-scrollbar gap-10">
          {[
            { id: 'feed', label: 'Local Incident Feed', icon: <Megaphone size={18} /> },
            { id: 'my-reports', label: 'My Deployments', icon: <History size={18} /> },
            { id: 'resources', label: 'Support Centers', icon: <ShieldCheck size={18} /> },
            { id: 'safety', label: 'Safety Library', icon: <BookOpen size={18} /> },
          ].map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id as TabType)} className={cn("flex items-center gap-3 py-4 text-[11px] font-black uppercase tracking-widest border-b-4 transition-all", activeTab === t.id ? "border-yellow-500 text-[#002147]" : "border-transparent text-slate-400 hover:text-slate-600")}>{t.icon}{t.label}</button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2 space-y-8 animate-in fade-in duration-500">
            {activeTab === 'feed' && (
              isLoading ? <div className="p-20 text-center"><Loader2 className="animate-spin mx-auto text-[#002147]" /></div> : (
                activeCityReports.length > 0 ? (
                  activeCityReports.map((report) => (
                    <div key={report.id} className={cn("bg-white p-8 border border-slate-200 shadow-sm hover:border-[#002147] transition-all relative group rounded-2xl", report.status === 'resolved' ? 'opacity-70 grayscale-[0.3]' : '')}>
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex items-center gap-4">
                          {report.status === 'resolved' ? (
                            <span className="bg-blue-600 text-white px-4 py-1.5 rounded text-[10px] font-black uppercase tracking-widest flex items-center gap-1"><CheckCircle2 size={12} /> Resolved</span>
                          ) : (
                            <span className={cn("px-4 py-1.5 rounded text-[10px] font-black uppercase tracking-widest", getSeverityColor(report.severity))}>{report.severity}</span>
                          )}
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1"><Clock size={12} /> {formatDateTime(report.created_at)}</span>
                        </div>
                        <div className={cn("px-4 py-1.5 border text-[10px] font-black uppercase tracking-widest", getStatusColor(report.status))}>
                          {report.status}
                        </div>
                      </div>
                      <h3 className={cn("font-black text-slate-900 text-2xl mb-4 group-hover:text-red-600 transition-colors uppercase tracking-tight", report.status === 'resolved' ? 'line-through opacity-50' : '')}>{report.title}</h3>
                      <p className="text-slate-600 text-lg mb-6 leading-relaxed italic">"{report.description}"</p>
                      <div className="flex items-center gap-3 text-slate-500 text-xs font-bold uppercase tracking-wider"><MapPin size={16} className="text-red-600" /> {report.address || 'Geo-Location Sector'}</div>
                    </div>
                  ))
                ) : (
                  <div className="bg-white p-20 text-center border-2 border-dashed border-slate-200">
                    <CheckCircle className="text-green-500 mx-auto mb-6" size={48} />
                    <h3 className="text-2xl font-black text-[#002147] mb-2 uppercase tracking-tight">Sector Secured</h3>
                    <p className="text-slate-500 font-medium">No active incidents reported in {profile?.city} at this time.</p>
                  </div>
                )
              )
            )}
            {activeTab === 'my-reports' && (
               <div className="space-y-6">
                  {reports.filter(r => r.reporter_id === user?.id).length > 0 ? (
                    reports.filter(r => r.reporter_id === user?.id).map(report => (
                      <div key={report.id} className="bg-white p-6 border border-slate-200 rounded-xl flex justify-between items-center shadow-sm">
                         <div>
                            <h4 className="font-black text-slate-900 uppercase">{report.title}</h4>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">{formatDateTime(report.created_at)}</p>
                         </div>
                         <div className={cn("px-4 py-1.5 rounded text-[10px] font-black uppercase", getStatusColor(report.status))}>
                            {report.status}
                         </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-20 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                       <Megaphone size={32} className="mx-auto text-slate-300 mb-4" />
                       <p className="text-xs font-black uppercase text-slate-400">You have no reported incidents</p>
                    </div>
                  )}
               </div>
            )}
          </div>

          <div className="space-y-10">
            <div className="bg-white p-8 border border-slate-200 shadow-lg rounded-[2rem]">
               <h3 className="font-black text-[#002147] text-lg mb-6 flex items-center gap-3 uppercase tracking-widest">
                 <MapIcon size={20} className="text-red-600" /> Sector Map
               </h3>
               <div className="aspect-square bg-slate-100 border border-slate-200 overflow-hidden relative rounded-2xl">
                 <MapContainer 
                  center={mapCenter} 
                  zoom={mapZoom} 
                  maxBounds={INDIA_BOUNDS}
                  maxBoundsViscosity={1.0}
                  minZoom={3}
                  style={{ height: '100%', width: '100%' }} 
                  zoomControl={false}
                 >
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    <MapController center={mapCenter} zoom={mapZoom} />
                    {activeCityReports.map(report => (
                       <Marker 
                        key={report.id} 
                        position={[report.latitude, report.longitude]} 
                        icon={report.status === 'resolved' ? mapIcons.resolved : ((mapIcons as any)[report.severity] || mapIcons.low)}
                       >
                         <Popup>
                            <div className="text-xs font-bold">
                               <p className="font-black text-[#002147] uppercase mb-1">{report.title}</p>
                               <p className={cn("text-[9px] uppercase", report.status === 'resolved' ? 'text-blue-600' : 'text-red-600')}>
                                  {report.status === 'resolved' ? 'MISSION RESOLVED' : report.severity.toUpperCase()}
                               </p>
                            </div>
                         </Popup>
                       </Marker>
                    ))}
                 </MapContainer>
               </div>
               <Link to="/map" className="w-full mt-6 py-4 bg-[#002147] text-white font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-3 shadow-xl hover:bg-slate-900 transition-all rounded-xl">
                 Expand Tactical Map <ChevronRight size={16} />
               </Link>
            </div>

            <div className="bg-[#002147] p-8 shadow-2xl text-white border-b-4 border-yellow-500 rounded-[2rem]">
              <div className="flex items-center gap-3 mb-8">
                <PhoneCall size={24} className="text-yellow-500" />
                <h3 className="font-black text-sm uppercase tracking-[0.2em]">Regional Helplines</h3>
              </div>
              <div className="space-y-6">
                 {[
                   { label: 'Control Room', num: '1070' },
                   { label: 'NDRF Support', num: '1078' },
                   { label: 'Fire & Hazmat', num: '101' },
                   { label: 'Emergency Med', num: '102' }
                 ].map(h => (
                   <div key={h.num} className="flex justify-between items-center border-b border-white/10 pb-4">
                     <span className="text-[10px] font-black uppercase tracking-widest text-white/50">{h.label}</span>
                     <span className="text-xl font-black text-yellow-500">{h.num}</span>
                   </div>
                 ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default CommunityDashboard;
