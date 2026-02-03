
import React, { useState, useEffect, useMemo } from 'react';
import Header from '../components/layout/Header';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { 
  Shield, 
  MapPin, 
  Users, 
  AlertTriangle, 
  CheckCircle, 
  Loader2,
  Building2,
  UserCheck,
  Zap,
  X,
  Plus,
  ArrowRight,
  Radio,
  Target,
  Package,
  Heart,
  Activity,
  ChevronRight,
  Navigation,
  Compass,
  Stethoscope,
  Utensils,
  Home,
  ShieldCheck,
  ShieldAlert,
  MinusCircle,
  User,
  Signal,
  Clock,
  CheckCircle2,
  PowerOff,
  UserPlus,
  Unlink,
  Info,
  Locate,
  Radar,
  Satellite
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../integrations/supabase/client';
import { getSeverityColor, formatDateTime, cn } from '../lib/utils';
import { Incident, Volunteer, ResourceCenter, Resource, Profile } from '../types';

type CoordinatorTab = 'incidents' | 'volunteers' | 'resources';

// Custom CSS for Pulsing Responder Marker
const markerStyles = `
  .responder-marker-container {
    position: relative;
    width: 24px;
    height: 24px;
  }
  .responder-pulse {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 32px;
    height: 32px;
    background: rgba(37, 99, 235, 0.4);
    border-radius: 50%;
    animation: marker-pulse-anim 2s infinite;
  }
  @keyframes marker-pulse-anim {
    0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0.8; }
    100% { transform: translate(-50%, -50%) scale(2); opacity: 0; }
  }
  .responder-core {
    position: relative;
    width: 12px;
    height: 12px;
    background: #2563eb;
    border: 2px solid white;
    border-radius: 50%;
    box-shadow: 0 0 10px rgba(37, 99, 235, 0.5);
    margin: 6px;
  }
`;

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; 
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  return R * c;
};

const createIncidentIcon = (color: string) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Custom HTML Icon for Live Responder
const createResponderIcon = () => L.divIcon({
  className: 'custom-responder-icon',
  html: `<div class="responder-marker-container"><div class="responder-pulse"></div><div class="responder-core"></div></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const MapController = ({ incident, assets }: { incident: Incident, assets: any[] }) => {
  const map = useMap();
  
  useEffect(() => {
    if (!incident) return;
    
    const points: [number, number][] = [[incident.latitude, incident.longitude]];
    assets.forEach(a => {
      if (a.latitude && a.longitude) {
        points.push([a.latitude, a.longitude]);
      }
    });

    if (points.length > 1) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [50, 50], duration: 1.5 });
    } else {
      map.flyTo([incident.latitude, incident.longitude], 15, { duration: 1.5 });
    }
  }, [incident, assets, map]);
  
  return null;
};

const CoordinatorDashboard: React.FC = () => {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<CoordinatorTab>('incidents');
  const [reports, setReports] = useState<Incident[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [allResponderProfiles, setAllResponderProfiles] = useState<Profile[]>([]);
  const [centers, setCenters] = useState<ResourceCenter[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [resolveSuccess, setResolveSuccess] = useState(false);
  
  const [broadcastText, setBroadcastText] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  const fetchData = async (silent = false) => {
    if (!profile?.city) return;
    if (!silent) setIsLoading(true);
    try {
      const { data: rData } = await (supabase.from('incidents').select('*') as any).eq('city', profile.city);
      const { data: vData } = await (supabase.from('volunteers') as any).select('*').eq('city', profile.city);
      const { data: cData } = await (supabase.from('resource_centers') as any).select('*').eq('city', profile.city);
      
      const { data: profData } = await (supabase.from('profiles') as any)
        .select('*')
        .eq('city', profile.city)
        .in('role', ['volunteer', 'resource_manager']);
      
      setReports(rData || []);
      setVolunteers(vData || []);
      setCenters(cData || []);
      setAllResponderProfiles(profData || []);
      
      if (selectedIncident) {
        const updated = (rData || []).find((r: Incident) => r.id === selectedIncident.id);
        if (updated) setSelectedIncident(updated);
      }
    } catch (err) {
      console.error("Dashboard Fetch Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const channel = supabase.channel('incident_updates_coord_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => fetchData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'volunteers' }, () => fetchData(true))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile?.city]);

  const handleApproveIncident = async () => {
    if (!selectedIncident) return;
    setIsProcessing('approving');
    try {
      const { error } = await (supabase.from('incidents') as any)
        .update({ verified: true, status: 'active' })
        .eq('id', selectedIncident.id);
      if (error) throw error;
      await fetchData(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(null);
    }
  };

  const toggleVolunteerAssignment = async (volunteerId: string) => {
    if (!selectedIncident) return;
    setIsProcessing(`v-${volunteerId}`);
    try {
      const current = selectedIncident.assigned_volunteers || [];
      const updated = current.includes(volunteerId) 
        ? current.filter(id => id !== volunteerId)
        : [...current, volunteerId];

      const { error } = await (supabase.from('incidents') as any)
        .update({ assigned_volunteers: updated })
        .eq('id', selectedIncident.id);
      
      if (error) throw error;
      await fetchData(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(null);
    }
  };

  const toggleCenterAssignment = async (centerId: string) => {
    if (!selectedIncident) return;
    setIsProcessing(`c-${centerId}`);
    try {
      const isAlreadyAssigned = (selectedIncident.assigned_centers || []).includes(centerId);

      if (!isAlreadyAssigned) {
        const activeMissionsForCenter = reports.filter(r => 
          r.status !== 'resolved' && 
          (r.assigned_centers || []).includes(centerId)
        );

        if (activeMissionsForCenter.length >= 4) {
          alert(t("HUB CAPACITY EXCEEDED: This hub is capped at 4 concurrent missions.", 
                  "हब क्षमता पार हो गई: यह हब 4 मिशनों तक सीमित है।"));
          setIsProcessing(null);
          return;
        }
      }

      const current = selectedIncident.assigned_centers || [];
      const updated = isAlreadyAssigned
        ? current.filter(id => id !== centerId)
        : [...current, centerId];

      const { error } = await (supabase.from('incidents') as any)
        .update({ assigned_centers: updated })
        .eq('id', selectedIncident.id);
      
      if (error) throw error;
      await fetchData(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(null);
    }
  };

  const handleBroadcast = () => {
    if (!broadcastText.trim()) return;
    setIsBroadcasting(true);
    setTimeout(() => {
      alert(`${t('EBS SIGNAL SENT', 'EBS सिग्नल भेजा गया')}: "${broadcastText}"`);
      setBroadcastText('');
      setIsBroadcasting(false);
    }, 1500);
  };

  const resolveIncident = async () => {
    if (!selectedIncident || isResolving) return;
    setIsResolving(true);
    try {
      const { error } = await (supabase.from('incidents') as any)
        .update({ 
          status: 'resolved', 
          feedback_status: 'pending',
          assigned_volunteers: [],
          assigned_centers: []
        })
        .eq('id', selectedIncident.id);
      
      if (error) throw error;
      await fetchData(true);
      setResolveSuccess(true);
      setTimeout(() => {
        setResolveSuccess(false);
        setSelectedIncident(null);
      }, 2500);
    } catch (err: any) {
      console.error("Resolution Error:", err);
      alert(t("MISSION FAILURE: Could not archive mission data.", "मिशन विफलता: मिशन डेटा आर्काइव नहीं किया जा सका।"));
    } finally {
      setIsResolving(false);
    }
  };

  const activeReports = reports.filter(r => r.status !== 'resolved');

  const nearbyAssets = useMemo(() => {
    if (!selectedIncident) return { volunteers: [], centers: [] };
    
    const sortedVolunteers = [...volunteers]
      .filter(v => {
        const vProfile = allResponderProfiles.find(p => p.id === v.profile_id);
        const isOnline = vProfile?.is_online ?? true;
        const isAvailable = v.availability;
        const isCurrentlyAssigned = selectedIncident.assigned_volunteers?.includes(v.profile_id);
        return (isOnline && isAvailable) || isCurrentlyAssigned;
      })
      .map(v => {
        const vProfile = allResponderProfiles.find(p => p.id === v.profile_id);
        return {
          ...v,
          blood_group: vProfile?.blood_group,
          experience: vProfile?.experience_years,
          is_online: vProfile?.is_online,
          distance: calculateDistance(selectedIncident.latitude, selectedIncident.longitude, v.latitude || 0, v.longitude || 0)
        };
      })
      .sort((a, b) => a.distance - b.distance);

    const sortedCenters = [...centers]
      .map(c => {
        const missionLoad = reports.filter(r => r.status !== 'resolved' && (r.assigned_centers || []).includes(c.id)).length;
        return {
          ...c,
          missionLoad,
          distance: calculateDistance(selectedIncident.latitude, selectedIncident.longitude, c.latitude, c.longitude)
        };
      })
      .sort((a, b) => a.distance - b.distance);

    return { volunteers: sortedVolunteers, centers: sortedCenters };
  }, [selectedIncident, volunteers, centers, reports, allResponderProfiles]);

  const assignedAssetsOnMap = useMemo(() => {
    if (!selectedIncident) return [];
    return nearbyAssets.volunteers.filter(v => 
      selectedIncident.assigned_volunteers?.includes(v.profile_id) && 
      v.latitude && v.longitude
    );
  }, [selectedIncident, nearbyAssets]);

  const getCenterIcon = (type: string) => {
    switch (type) {
      case 'medical': return <Stethoscope size={20} />;
      case 'food': return <Utensils size={20} />;
      case 'shelter': return <Home size={20} />;
      default: return <Building2 size={20} />;
    }
  };

  const getCenterColor = (type: string) => {
    switch (type) {
      case 'medical': return 'bg-blue-600';
      case 'food': return 'bg-orange-600';
      case 'shelter': return 'bg-emerald-600';
      default: return 'bg-slate-900';
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9]">
      <style>{markerStyles}</style>
      <Header />
      <main className="max-w-7xl mx-auto px-4 py-8">
        <header className="mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">{t('Sector Command Deck', 'सेक्टर कमांड डेक')}</span>
              <span className="bg-red-600 text-white text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded flex items-center gap-1">
                <MapPin size={10} /> {profile?.city || 'HQ'}
              </span>
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase tracking-tighter">{t('Coordinator Dashboard', 'समन्वयक डैशबोर्ड')}</h1>
          </div>
          <div className="flex-grow max-w-xl">
             <div className="bg-white p-4 rounded-[2rem] shadow-xl border border-red-100 flex items-center gap-4 group">
                <div className="p-3 bg-red-600 text-white rounded-2xl"><Radio size={24} className="animate-pulse" /></div>
                <div className="flex-grow">
                   <p className="text-[10px] font-black text-red-600 uppercase tracking-widest mb-1">{t('Emergency Broadcast (EBS)', 'आपातकालीन प्रसारण (ईबीएस)')}</p>
                   <input type="text" value={broadcastText} onChange={(e) => setBroadcastText(e.target.value)} placeholder={t("Transmit Directive...", "निर्देश भेजें...")} className="w-full bg-transparent border-none text-sm font-bold text-slate-900 focus:ring-0" />
                </div>
                <button onClick={handleBroadcast} className="px-6 py-2.5 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-red-600 transition-all">
                  {t('TRANSMIT', 'भेजें')}
                </button>
             </div>
          </div>
        </header>

        <div className="flex border-b border-slate-200 mb-8 overflow-x-auto no-scrollbar gap-10">
          {[
            { id: 'incidents', label: t('Incidents', 'घटनाएँ'), icon: <AlertTriangle size={18} /> },
            { id: 'volunteers', label: t('Personnel', 'कार्मिक'), icon: <Users size={18} /> },
            { id: 'resources', label: t('Strategic Hubs', 'रणनीतिक हब'), icon: <Building2 size={18} /> }
          ].map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as CoordinatorTab)} className={cn("flex items-center gap-2 px-8 py-4 text-sm font-black border-b-2 transition-all uppercase tracking-widest", activeTab === tab.id ? "border-red-600 text-red-600" : "border-transparent text-slate-400 hover:text-slate-600")}>
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        <div className="animate-in fade-in duration-500">
          {isLoading ? (
            <div className="p-20 text-center"><Loader2 className="animate-spin text-red-600 mb-4" size={48} /></div>
          ) : activeTab === 'incidents' ? (
            <div className="bg-white rounded-[3rem] border border-slate-200 shadow-sm overflow-hidden">
              {activeReports.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {activeReports.map(report => (
                    <div key={report.id} className="p-8 flex flex-col md:flex-row justify-between md:items-center hover:bg-slate-50 transition-colors gap-6">
                      <div className="flex gap-6">
                        <div className={cn("w-2 rounded-full", report.severity === 'critical' ? 'bg-red-600 animate-pulse' : 'bg-orange-500')}></div>
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <span className={cn("px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest", getSeverityColor(report.severity))}>{t(report.severity, report.severity)}</span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase">{formatDateTime(report.created_at)}</span>
                            {report.verified && <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-[8px] font-black uppercase flex items-center gap-1"><ShieldCheck size={10} /> {t('Verified', 'सत्यापित')}</span>}
                          </div>
                          <h3 className="font-black text-2xl text-slate-900 tracking-tight uppercase leading-none">{report.title}</h3>
                          <p className="text-sm text-slate-500 mt-3 font-medium line-clamp-2 max-w-xl">{report.description}</p>
                        </div>
                      </div>
                      <button onClick={() => setSelectedIncident(report)} className="px-8 py-4 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-2xl hover:bg-red-600 transition-all flex items-center gap-2">
                        {t('Strategic Control', 'रणनीतिक नियंत्रण')} <ArrowRight size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-20 text-center">
                  <CheckCircle className="text-green-500 mx-auto mb-4" size={48} />
                  <p className="text-slate-800 font-bold uppercase tracking-widest">{t('Sector All-Clear', 'क्षेत्र पूरी तरह साफ')}</p>
                </div>
              )}
            </div>
          ) : activeTab === 'volunteers' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {volunteers.map(v => {
                const vProfile = allResponderProfiles.find(p => p.id === v.profile_id);
                const isOffline = vProfile && !vProfile.is_online;
                return (
                  <div key={v.id} className={cn("bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm transition-all", isOffline && "opacity-40 grayscale")}>
                     <div className="flex justify-between items-start mb-4">
                        <div className={cn("p-3 rounded-2xl", isOffline ? "bg-slate-100 text-slate-400" : "bg-blue-50 text-blue-600")}>
                          {isOffline ? <PowerOff size={20} /> : <User size={20} />}
                        </div>
                        <span className={cn("px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest", v.status === 'active' ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>{t(v.status, v.status)}</span>
                     </div>
                     <h3 className="font-black text-slate-900 text-lg mb-1">{v.full_name}</h3>
                     <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{v.skills.join(' • ')}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {centers.map(center => {
                const activeMissionsCount = reports.filter(r => r.status !== 'resolved' && (r.assigned_centers || []).includes(center.id)).length;
                return (
                  <div key={center.id} className="bg-white p-8 rounded-[3rem] border border-slate-200 shadow-sm transition-all group">
                     <div className="flex justify-between items-start mb-6">
                        <div className={cn("p-4 text-white rounded-2xl", getCenterColor(center.type))}>{getCenterIcon(center.type)}</div>
                        <div className="text-right">
                           <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{t('Load Status', 'लोड स्थिति')}</p>
                           <p className={cn("text-xs font-black uppercase", activeMissionsCount >= 4 ? "text-red-600" : "text-blue-600")}>{activeMissionsCount} / 4 {t('Assignments', 'असाइनमेंट')}</p>
                        </div>
                     </div>
                     <h3 className="font-black text-slate-900 text-xl mb-1 uppercase tracking-tight">{center.name}</h3>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2 mb-6"><MapPin size={12} /> {center.address}</p>
                     <button className="w-full py-3 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-slate-700 transition-all">{t('Inventory Scan', 'इन्वेंट्री स्कैन')}</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedIncident && (
          <div className="fixed inset-0 z-[2000] bg-slate-950/95 backdrop-blur-2xl flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-7xl rounded-[4rem] shadow-2xl overflow-hidden flex flex-col lg:flex-row max-h-[95vh] animate-in zoom-in duration-300 relative border border-white/20">
              
              {resolveSuccess && (
                <div className="absolute inset-0 z-[2100] bg-emerald-600 text-white flex flex-col items-center justify-center p-12 text-center animate-in fade-in duration-500">
                  <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-8 border border-white/30 animate-pulse">
                    <CheckCircle2 size={56} />
                  </div>
                  <h3 className="text-4xl font-black uppercase tracking-tight mb-4 leading-none">{t('Strategic Objective Achieved', 'रणनीतिक उद्देश्य प्राप्त किया')}</h3>
                </div>
              )}

              {/* Sidebar: Incident Brief */}
              <div className="lg:w-1/4 bg-slate-950 p-10 text-white flex flex-col border-r border-white/5 overflow-y-auto">
                <div className="flex justify-between items-center mb-8">
                   <span className={cn("px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-xl", getSeverityColor(selectedIncident.severity))}>{t(selectedIncident.severity, selectedIncident.severity)}</span>
                   <button onClick={() => setSelectedIncident(null)} className="p-3 hover:bg-white/10 rounded-full bg-white/5 transition-all"><X size={20} /></button>
                </div>
                <h2 className="text-3xl font-black mb-4 uppercase tracking-tighter leading-none">{selectedIncident.title}</h2>
                <p className="text-slate-400 text-sm mb-8 leading-relaxed font-medium italic border-l-2 border-white/10 pl-4">"{selectedIncident.description}"</p>
                
                <div className="space-y-4 mb-8">
                   <div className="p-5 bg-white/5 border border-white/10 rounded-2xl">
                      <p className="text-[10px] font-black text-slate-500 uppercase mb-2">{t('Geo-Coordinates', 'भू-निर्देशांक')}</p>
                      <p className="text-xs font-mono text-blue-400 tracking-tighter">{selectedIncident.latitude.toFixed(4)}, {selectedIncident.longitude.toFixed(4)}</p>
                   </div>
                   <div className="p-5 bg-white/5 border border-white/10 rounded-2xl">
                      <p className="text-[10px] font-black text-slate-500 uppercase mb-2">{t('Operational Sector', 'ऑपरेशनल सेक्टर')}</p>
                      <p className="text-xs font-bold text-white uppercase">{selectedIncident.city}</p>
                   </div>
                </div>

                {!selectedIncident.verified && (
                  <button onClick={handleApproveIncident} disabled={isProcessing === 'approving'} className="w-full mb-4 py-5 bg-amber-500 text-slate-900 font-black uppercase tracking-widest text-[10px] rounded-2xl flex items-center justify-center gap-3 hover:bg-amber-400 transition-all shadow-xl shadow-amber-500/20">
                    {isProcessing === 'approving' ? <Loader2 size={16} className="animate-spin" /> : <><ShieldCheck size={20} /> {t('Validate Mission', 'मिशन मान्य करें')}</>}
                  </button>
                )}

                <div className="mt-auto">
                  <button 
                    onClick={resolveIncident} 
                    disabled={isResolving || resolveSuccess}
                    className="w-full py-5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest rounded-2xl flex items-center justify-center gap-3 shadow-xl transition-all border-b-4 border-emerald-800 disabled:opacity-50"
                  >
                    {isResolving ? <Loader2 size={20} className="animate-spin" /> : <><CheckCircle size={20} /> {t('Archive Objective', 'उद्देश्य आर्काइव करें')}</>}
                  </button>
                </div>
              </div>

              {/* Tactical Overview: Enhanced Map + SITREP */}
              <div className="lg:w-1/3 flex flex-col border-r border-slate-200">
                 <div className="h-1/2 bg-slate-100 relative group">
                    <MapContainer 
                      center={[selectedIncident.latitude, selectedIncident.longitude]} 
                      zoom={14} 
                      style={{ height: '100%', width: '100%' }} 
                      zoomControl={false}
                    >
                      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                      <MapController incident={selectedIncident} assets={assignedAssetsOnMap} />
                      
                      {/* Incident Marker */}
                      <Marker position={[selectedIncident.latitude, selectedIncident.longitude]} icon={createIncidentIcon('red')}>
                        <Popup><div className="text-[10px] font-black uppercase">Incident Ground Zero</div></Popup>
                      </Marker>
                      
                      {/* Assigned Volunteers with Live Pulse & Connection Lines */}
                      {assignedAssetsOnMap.map(v => (
                        <React.Fragment key={v.id}>
                          <Marker position={[v.latitude!, v.longitude!]} icon={createResponderIcon()}>
                            <Popup>
                              <div className="min-w-[120px]">
                                <p className="text-[10px] font-black uppercase text-blue-600 mb-1">{v.full_name}</p>
                                <p className="text-[8px] font-bold text-slate-400 uppercase">Dist: {(v as any).distance.toFixed(1)}KM</p>
                              </div>
                            </Popup>
                          </Marker>
                          {/* Tactical Vector Line */}
                          <Polyline 
                            positions={[
                              [selectedIncident.latitude, selectedIncident.longitude],
                              [v.latitude!, v.longitude!]
                            ]} 
                            pathOptions={{ 
                              color: '#2563eb', 
                              weight: 2, 
                              dashArray: '5, 10', 
                              opacity: 0.6 
                            }} 
                          />
                        </React.Fragment>
                      ))}
                    </MapContainer>

                    {/* Telemetry HUD Overlay */}
                    <div className="absolute top-4 left-4 z-[1000] bg-slate-900/80 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/10 shadow-2xl">
                       <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2 mb-2">
                         <Radar size={14} className="animate-spin-slow" /> {t('Tactical Telemetry', 'सामरिक टेलीमेट्री')}
                       </p>
                       <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-2">
                          <div>
                            <p className="text-[8px] font-black text-slate-500 uppercase">{t('Force Count', 'बल संख्या')}</p>
                            <p className="text-sm font-black text-white">{assignedAssetsOnMap.length} {t('Units', 'इकाइयां')}</p>
                          </div>
                          <div className="text-right">
                             <p className="text-[8px] font-black text-slate-500 uppercase">{t('GPS Status', 'GPS स्थिति')}</p>
                             <p className="text-[9px] font-black text-emerald-400 flex items-center justify-end gap-1"><Satellite size={10} /> {t('Locked', 'लॉक')}</p>
                          </div>
                       </div>
                    </div>
                    
                    <div className="absolute bottom-4 right-4 z-[1000] flex flex-col gap-2">
                       <button 
                        onClick={() => window.location.reload()}
                        className="p-3 bg-white border border-slate-200 rounded-xl shadow-xl text-slate-600 hover:bg-slate-50 active:scale-95 transition-all"
                        title="Re-Sync Satellites"
                       >
                         <Locate size={18} />
                       </button>
                    </div>
                 </div>

                 <div className="flex-grow p-8 bg-slate-50 overflow-y-auto no-scrollbar">
                    <h3 className="font-black text-slate-900 uppercase tracking-widest text-xs mb-6 flex items-center gap-3">
                      <Signal size={18} className="text-red-600 animate-pulse" /> {t('Live SITREP Stream', 'SITREP स्ट्रीम')}
                    </h3>
                    <div className="space-y-4">
                       {selectedIncident.field_reports?.length ? [...selectedIncident.field_reports].sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).map((report, idx) => (
                           <div key={report.id || idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transition-all animate-in slide-in-from-top-4">
                             <div className="flex items-center gap-3 mb-3">
                                <div className="w-8 h-8 bg-slate-950 text-white rounded-lg flex items-center justify-center text-[10px] font-black border-b-2 border-blue-500">{report.volunteer_name.slice(0,1)}</div>
                                <div>
                                   <p className="text-[10px] font-black text-slate-900 uppercase">{report.volunteer_name}</p>
                                   <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">{formatDateTime(report.timestamp)}</p>
                                </div>
                             </div>
                             <p className="text-xs text-slate-700 leading-relaxed font-medium bg-slate-50 p-3 rounded-xl border border-slate-100">"{report.text}"</p>
                           </div>
                       )) : (
                         <div className="py-20 text-center border-2 border-dashed border-slate-200 rounded-[3rem] bg-white/50">
                            <Signal size={32} className="mx-auto text-slate-200 mb-4" />
                            <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-[0.4em]">{t('No Field Intel', 'कोई फील्ड इंटेल नहीं')}</h4>
                         </div>
                       )}
                    </div>
                 </div>
              </div>

              {/* Assignment Deck: Force Allocation */}
              <div className="lg:w-[41%] p-10 overflow-y-auto space-y-10 bg-white no-scrollbar">
                 <div className="space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                       <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em] flex items-center gap-3"><Users size={16} className="text-blue-600" /> {t('Force Allocation', 'बल आवंटन')}</h4>
                       <span className="text-[9px] font-black text-slate-400 uppercase">{nearbyAssets.volunteers.length} {t('Ready', 'तैयार')}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                       {nearbyAssets.volunteers.map(v => {
                         const isAssigned = selectedIncident.assigned_volunteers?.includes(v.profile_id);
                         return (
                           <div key={v.id} className={cn(
                             "p-4 border-2 rounded-3xl flex items-center justify-between transition-all group",
                             isAssigned ? "border-blue-600 bg-blue-50/50 shadow-lg" : "border-slate-50 bg-slate-50/50 hover:border-slate-300"
                           )}>
                             <div className="flex items-center gap-4">
                                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center border shadow-inner transition-colors", isAssigned ? "bg-blue-600 text-white border-blue-500" : "bg-white text-slate-400 border-slate-200")}>
                                   {isAssigned ? <UserCheck size={20} /> : <User size={20} />}
                                </div>
                                <div>
                                  <p className="text-xs font-black text-slate-900 uppercase leading-none mb-1">{v.full_name}</p>
                                  <div className="flex items-center gap-3">
                                     <span className="text-[8px] font-bold text-slate-400 uppercase">{(v as any).distance.toFixed(1)}KM</span>
                                     <span className="text-[8px] font-black text-blue-500 uppercase tracking-widest">{v.skills[0]}</span>
                                  </div>
                                </div>
                             </div>
                             <button 
                              onClick={() => toggleVolunteerAssignment(v.profile_id)} 
                              disabled={isProcessing === `v-${v.profile_id}`}
                              className={cn(
                                "w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-md",
                                isAssigned ? "bg-red-600 text-white" : "bg-slate-950 text-white hover:scale-105"
                              )}
                             >
                               {isAssigned ? <Unlink size={16} /> : <UserPlus size={16} />}
                             </button>
                           </div>
                         );
                       })}
                    </div>
                 </div>

                 <div className="space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                       <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em] flex items-center gap-3"><Package size={16} className="text-orange-600" /> {t('Logistics Node Link', 'लॉजिस्टिक्स नोड लिंक')}</h4>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                       {nearbyAssets.centers.map(c => {
                         const isAssigned = (selectedIncident.assigned_centers || []).includes(c.id);
                         const atCapacity = (c as any).missionLoad >= 4;
                         
                         return (
                           <div key={c.id} className={cn(
                             "p-5 border-2 rounded-3xl flex items-center justify-between transition-all relative overflow-hidden",
                             isAssigned ? "border-orange-600 bg-orange-50/50 shadow-lg" : "border-slate-50 bg-slate-50/50 hover:border-slate-300",
                             atCapacity && !isAssigned && "opacity-70 border-red-200 cursor-not-allowed"
                           )}>
                             <div className="flex items-center gap-4">
                                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center border shadow-md transition-colors", isAssigned ? "bg-orange-600 text-white border-orange-500" : "bg-white text-slate-400 border-slate-100")}>
                                   {getCenterIcon(c.type)}
                                </div>
                                <div>
                                  <p className="text-sm font-black text-slate-900 uppercase leading-none mb-1">{c.name}</p>
                                  <div className="flex items-center gap-3">
                                     <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded", atCapacity && !isAssigned ? "bg-red-600 text-white animate-pulse" : "bg-blue-600 text-white")}>
                                        {t('Load', 'भार')}: {(c as any).missionLoad}/4
                                     </span>
                                     <span className="text-[8px] font-bold text-slate-400 uppercase">{(c as any).distance.toFixed(1)}KM</span>
                                  </div>
                                </div>
                             </div>
                             <button 
                              onClick={() => toggleCenterAssignment(c.id)} 
                              disabled={isProcessing === `c-${c.id}` || (!isAssigned && atCapacity)}
                              className={cn(
                                "w-12 h-12 rounded-2xl flex items-center justify-center transition-all shadow-lg border-b-2",
                                isAssigned ? "bg-red-600 text-white border-red-800" : (atCapacity ? "bg-slate-200 text-slate-400 cursor-not-allowed border-slate-300" : "bg-orange-600 text-white border-orange-800 hover:scale-105")
                              )}
                             >
                               {isAssigned ? <Unlink size={18} /> : (atCapacity ? <ShieldAlert size={18} /> : <Plus size={18} />)}
                             </button>
                           </div>
                         );
                       })}
                    </div>
                 </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default CoordinatorDashboard;
