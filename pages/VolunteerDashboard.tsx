
import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import { 
  MapPin, 
  Heart, 
  Clock, 
  Navigation, 
  CheckCircle, 
  Loader2, 
  AlertTriangle, 
  ChevronRight, 
  Activity, 
  ShieldAlert, 
  Users, 
  Send, 
  X, 
  Zap, 
  ExternalLink,
  MessageSquare,
  Building2,
  ShieldCheck,
  Target,
  RefreshCw,
  ClipboardList,
  CheckCircle2,
  Signal,
  Lock
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../integrations/supabase/client';
import { Incident, Volunteer, FieldReport } from '../types';
import { cn, getSeverityColor, formatDateTime } from '../lib/utils';

const VolunteerDashboard: React.FC = () => {
  const { profile, user, updateProfile } = useAuth();
  const [isAvailable, setIsAvailable] = useState(profile?.is_online ?? true);
  const [missions, setMissions] = useState<Incident[]>([]);
  const [volunteerRecord, setVolunteerRecord] = useState<Volunteer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sosActive, setSosActive] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [transmissionSuccess, setTransmissionSuccess] = useState(false);
  
  const [selectedMission, setSelectedMission] = useState<Incident | null>(null);
  const [sitRepText, setSitRepText] = useState('');
  const [fieldStatus, setFieldStatus] = useState('on_site');

  const fetchVolunteerData = async (silent = false) => {
    if (!user?.id || !profile) return;
    
    // If not approved, we don't fetch operational data
    if (!profile.is_approved) {
      setIsLoading(false);
      return;
    }

    if (!silent) setIsLoading(true);
    else setIsRefetching(true);

    try {
      let { data: vData } = await (supabase.from('volunteers') as any)
        .select('*')
        .eq('profile_id', user.id)
        .maybeSingle();
      
      if (!vData && profile.role === 'volunteer') {
        const newRecord = {
          profile_id: user.id,
          full_name: profile.full_name || 'Responder',
          city: profile.city || 'Mumbai',
          status: 'active',
          skills: [(profile as any).specialization || 'General Response'],
          availability: profile.is_online
        };
        const { data: createdData } = await (supabase.from('volunteers') as any).insert([newRecord]).select().single();
        vData = createdData;
      }

      setVolunteerRecord(vData);
      setIsAvailable(vData?.availability ?? profile.is_online);
      setSosActive(vData?.status === 'distress');

      const { data: iData, error: iError } = await (supabase.from('incidents') as any)
        .select('*')
        .eq('city', profile.city)
        .neq('status', 'resolved')
        .contains('assigned_volunteers', [user.id]);
      
      if (iError) throw iError;
      setMissions(iData || []);
    } catch (err) { 
      console.error("Field Intel Error:", err); 
    } finally { 
      setIsLoading(false); 
      setIsRefetching(false);
    }
  };

  useEffect(() => { 
    fetchVolunteerData(); 
    const channel = supabase.channel('volunteer_mission_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => {
        fetchVolunteerData(true);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, profile]);

  const handlePushSitRep = async () => {
    if (!selectedMission || !sitRepText.trim()) return;
    setIsTransmitting(true);
    try {
      const newReport: FieldReport = {
        id: Math.random().toString(36).substr(2, 9),
        volunteer_id: user.id,
        volunteer_name: profile?.full_name || 'Field Unit',
        text: `${fieldStatus.replace('_', ' ').toUpperCase()}: ${sitRepText}`,
        timestamp: new Date().toISOString()
      };

      const { data: latestIncident, error: fetchError } = await (supabase.from('incidents') as any)
        .select('field_reports')
        .eq('id', selectedMission.id)
        .single();

      if (fetchError) throw fetchError;

      const existingReports = latestIncident?.field_reports || [];
      const updatedReports = Array.isArray(existingReports) ? [...existingReports, newReport] : [newReport];

      const { error: updateError } = await (supabase.from('incidents') as any)
        .update({ field_reports: updatedReports })
        .eq('id', selectedMission.id);

      if (updateError) throw updateError;
      
      setTransmissionSuccess(true);
      
      setTimeout(() => {
        setTransmissionSuccess(false);
        setSitRepText('');
        setSelectedMission(null);
        fetchVolunteerData(true);
      }, 2500);

    } catch (err) {
      console.error("Transmission Error:", err);
      alert("SIGNAL FAILURE: Could not sync with Sector Command.");
    } finally {
      setIsTransmitting(false);
    }
  };

  const toggleAvailability = async () => {
    const nextVal = !isAvailable;
    setIsAvailable(nextVal);
    
    if (volunteerRecord) {
      // Update volunteers table
      await (supabase.from('volunteers') as any)
        .update({ availability: nextVal })
        .eq('profile_id', user?.id);
      
      // Sync with global profile is_online status
      await (supabase.from('profiles') as any)
        .update({ is_online: nextVal })
        .eq('id', user?.id);
      
      await updateProfile({ is_online: nextVal });
    }
  };

  const triggerSOS = async () => {
    if (!user?.id) return;
    const nextSos = !sosActive;
    setSosActive(nextSos);
    await (supabase.from('volunteers') as any)
      .update({ status: nextSos ? 'distress' : 'active' })
      .eq('profile_id', user.id);
    if (nextSos) alert("SOS BEACON ACTIVATED.");
  };

  if (isLoading) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8fafc]">
      <Loader2 className="animate-spin text-[#002147] mb-4" size={48} />
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Syncing Tactical Deck...</p>
    </div>
  );

  // Verification Lock Screen
  if (profile && !profile.is_approved) {
    return (
      <div className="min-h-screen flex flex-col bg-[#f1f5f9]">
        <Header />
        <main className="flex-grow flex items-center justify-center p-6">
          <div className="max-w-2xl w-full bg-white rounded-[3rem] shadow-2xl border border-slate-200 overflow-hidden text-center p-12 relative">
             <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none rotate-12">
               <Lock size={200} />
             </div>
             
             <div className="w-24 h-24 bg-red-50 text-red-600 rounded-[2rem] flex items-center justify-center mx-auto mb-10 border border-red-100 shadow-xl shadow-red-100/50 relative z-10">
                <ShieldAlert size={48} />
             </div>

             <div className="relative z-10">
                <h2 className="text-4xl font-black text-[#002147] uppercase tracking-tighter mb-4">Verification Required</h2>
                <div className="w-16 h-1 bg-yellow-500 mx-auto mb-8"></div>
                <p className="text-slate-500 text-lg font-medium leading-relaxed mb-10">
                  Respected {profile.full_name}, your enrollment as an institutional {profile.role} is currently being reviewed by the National Command Deck. 
                  <br /><br />
                  Operational access is restricted until your credentials and sector authorization are verified by an administrator.
                </p>

                <div className="bg-slate-50 border border-slate-200 p-8 rounded-3xl text-left mb-10">
                   <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-6 flex items-center gap-2">
                     <Activity size={16} /> Enrollment Status
                   </h4>
                   <div className="space-y-4">
                      <div className="flex items-center gap-4">
                         <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-white"><CheckCircle size={14} /></div>
                         <p className="text-xs font-bold text-slate-900 uppercase">Profile Created</p>
                      </div>
                      <div className="flex items-center gap-4">
                         <div className="w-6 h-6 rounded-full bg-yellow-500 flex items-center justify-center text-white animate-pulse"><Signal size={14} /></div>
                         <p className="text-xs font-bold text-slate-900 uppercase">Sector Validation In Progress</p>
                      </div>
                      <div className="flex items-center gap-4 opacity-30">
                         <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-slate-400"><Lock size={14} /></div>
                         <p className="text-xs font-bold text-slate-400 uppercase">Strategic Dashboard Deployment</p>
                      </div>
                   </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                   <button 
                    onClick={() => window.location.reload()}
                    className="flex-1 py-5 bg-[#002147] text-white font-black uppercase tracking-widest text-[11px] rounded-2xl shadow-xl hover:bg-slate-900 transition-all flex items-center justify-center gap-3 border-b-4 border-yellow-500"
                   >
                     <RefreshCw size={16} /> Re-Sync Connection
                   </button>
                </div>
             </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={cn("min-h-screen transition-colors duration-500", sosActive ? "bg-red-50" : "bg-[#f8fafc]")}>
      <Header />
      <main className="max-w-screen-2xl mx-auto px-4 sm:px-12 py-12">
        {/* ... Existing Operational Dashboard Content ... */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6 border-b border-slate-200 pb-10">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-1 bg-red-600"></div>
              <span className="text-[10px] font-black uppercase tracking-0.4em text-[#002147]">Field Operations Unit</span>
            </div>
            <h1 className="text-4xl font-black text-[#002147] tracking-tight uppercase">Operational Duty: {profile?.full_name}</h1>
            <p className="text-slate-500 mt-2 font-medium">Command Sector: {profile?.city} • Assignments: {missions.length}</p>
          </div>
          
          <div className="flex items-center gap-4 w-full md:w-auto">
            <button 
              onClick={() => fetchVolunteerData(true)}
              className="p-5 bg-white border border-slate-200 text-slate-400 rounded-xl hover:text-blue-600 transition-all shadow-sm"
              title="Refresh Data"
            >
              <RefreshCw size={20} className={cn(isRefetching && "animate-spin")} />
            </button>
            <button 
              onClick={triggerSOS}
              className={cn("flex-1 md:flex-none px-10 py-5 font-black uppercase tracking-widest text-[11px] transition-all shadow-xl flex items-center justify-center gap-3 rounded-xl",
                sosActive ? 'bg-red-600 text-white animate-pulse' : 'bg-white border-2 border-red-600 text-red-600 hover:bg-red-50')}
            >
              <ShieldAlert size={18} /> {sosActive ? 'Abort SOS' : 'Send Distress Signal'}
            </button>
            <button 
              onClick={toggleAvailability}
              className={cn("flex-1 md:flex-none px-10 py-5 font-black uppercase tracking-widest text-[11px] transition-all shadow-xl rounded-xl border-b-4",
                isAvailable ? 'bg-[#002147] text-white border-yellow-500' : 'bg-slate-200 text-slate-500 border-slate-300')}
            >
              {isAvailable ? 'Node: Online' : 'Node: Stealth'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2 space-y-8">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-black text-[#002147] uppercase tracking-widest flex items-center gap-3">
                <Navigation size={20} className="text-red-600" /> My Active Objectives
              </h2>
              <div className="flex items-center gap-2">
                 <Signal size={14} className="text-green-500" />
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Linked to Sector HQ</span>
              </div>
            </div>
            
            {missions.length > 0 ? (
              <div className="space-y-6">
                {missions.map((mission) => (
                  <div key={mission.id} className="bg-white p-10 border border-slate-200 shadow-sm relative group hover:border-[#002147] transition-all rounded-[2.5rem] overflow-hidden">
                    <div className={cn("absolute left-0 top-0 bottom-0 w-2", getSeverityColor(mission.severity).split(' ')[0])}></div>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
                      <div className="flex-grow">
                        <div className="flex items-center gap-4 mb-4">
                          <span className={cn("px-4 py-1.5 rounded text-[10px] font-black uppercase tracking-widest", getSeverityColor(mission.severity))}>{mission.severity}</span>
                          <span className="flex items-center gap-1 bg-blue-50 text-blue-600 px-2 py-1 rounded text-[9px] font-black uppercase border border-blue-100"><ShieldCheck size={12} /> Unit Deployed</span>
                        </div>
                        <h3 className="text-3xl font-black text-[#002147] mb-4 tracking-tight uppercase leading-none">{mission.title}</h3>
                        <p className="text-slate-600 text-lg leading-relaxed italic mb-6">"{mission.description}"</p>
                      </div>
                      
                      <div className="flex flex-col gap-3 w-full md:w-auto">
                        <button 
                          onClick={() => setSelectedMission(mission)}
                          className="px-10 py-5 bg-[#002147] text-white text-[11px] font-black uppercase tracking-widest rounded-xl shadow-2xl hover:bg-slate-900 transition-all flex items-center justify-center gap-3 border-b-4 border-yellow-500"
                        >
                          Push SitRep <Zap size={16} />
                        </button>
                        <a 
                          href={`https://www.google.com/maps/dir/?api=1&destination=${mission.latitude},${mission.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-6 py-3 bg-white border border-slate-200 text-slate-600 text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                        >
                          <Navigation size={14} /> GPS Track
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white p-24 text-center border-2 border-dashed border-slate-200 rounded-[3rem]">
                <CheckCircle className="text-slate-200 mx-auto mb-6" size={40} />
                <h3 className="text-2xl font-black text-[#002147] mb-2 uppercase tracking-tight">Status: Standing By</h3>
                <p className="text-slate-500 font-medium">No missions currently assigned to your Unit ID.</p>
              </div>
            )}
          </div>

          <div className="space-y-12">
            <div className="bg-[#002147] p-10 rounded-[3rem] shadow-2xl text-white border-b-4 border-yellow-500 relative overflow-hidden">
               <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none rotate-12"><Signal size={140} fill="white" /></div>
               <div className="relative z-10 text-center">
                 <div className="w-20 h-20 bg-white/10 text-yellow-500 rounded flex items-center justify-center mx-auto mb-6 border border-white/20">
                   <Target size={40} />
                 </div>
                 <p className="text-7xl font-black tracking-tighter mb-2">{missions.length}</p>
                 <p className="text-[11px] font-black uppercase tracking-0.4em text-white/50">Active Missions</p>
               </div>
            </div>

            <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm relative overflow-hidden">
               <h4 className="text-[11px] font-black uppercase tracking-0.4em text-[#002147] mb-8 flex items-center gap-3">
                 <AlertTriangle size={18} className="text-red-600" /> Operational Protocol
               </h4>
               <p className="text-xs text-slate-500 leading-relaxed font-bold italic">
                 "SitReps are vital for real-time logistics management. Ensure ground intel is updated every 15 minutes during active operations."
               </p>
            </div>
          </div>
        </div>

        {selectedMission && (
          <div className="fixed inset-0 z-[2000] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4">
             <div className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in duration-300">
                <div className="p-8 bg-slate-900 text-white flex justify-between items-center">
                   <div>
                      <p className="text-[10px] font-black text-yellow-500 uppercase tracking-widest mb-1">SitRep Transmission Terminal</p>
                      <h2 className="text-2xl font-black uppercase tracking-tight">{selectedMission.title}</h2>
                   </div>
                   <button onClick={() => setSelectedMission(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X size={24} /></button>
                </div>

                <div className="p-10 space-y-8">
                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ground Status</label>
                        <select 
                          value={fieldStatus}
                          onChange={(e) => setFieldStatus(e.target.value)}
                          className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black uppercase outline-none focus:ring-2 focus:ring-[#002147]"
                        >
                          <option value="en_route">En Route</option>
                          <option value="on_site">On Site / Commencing</option>
                          <option value="stabilizing">Stabilizing Situation</option>
                          <option value="ready_for_resolution">Ready for Resolution</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                         <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Incident Tracking</label>
                         <div className="p-4 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-500 flex items-center gap-2">
                            <Target size={14} /> {selectedMission.id.slice(0, 8)}
                         </div>
                      </div>
                   </div>

                   <div className="space-y-4">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Intel Feed (Situation Report)</label>
                      <textarea 
                        rows={5} 
                        value={sitRepText}
                        onChange={(e) => setSitRepText(e.target.value)}
                        placeholder="Current site conditions, personnel on scene, immediate needs..." 
                        className="w-full p-5 bg-white border border-slate-200 rounded-2xl text-sm font-medium outline-none focus:ring-2 focus:ring-[#002147] resize-none"
                      />
                   </div>

                   <div className="flex gap-4">
                      <button onClick={() => setSelectedMission(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black text-[11px] uppercase tracking-widest rounded-2xl hover:bg-slate-200 transition-all">Abort</button>
                      <button 
                        onClick={handlePushSitRep}
                        disabled={isTransmitting || !sitRepText.trim()}
                        className="flex-[2] py-4 bg-[#002147] text-white font-black text-[11px] uppercase tracking-widest rounded-2xl hover:bg-slate-900 shadow-xl shadow-red-200 transition-all flex items-center justify-center gap-2 border-b-4 border-yellow-500"
                      >
                        {isTransmitting ? <Loader2 size={16} className="animate-spin" /> : <><Send size={14} /> Broadcast SitRep</>}
                      </button>
                   </div>
                </div>
             </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default VolunteerDashboard;
