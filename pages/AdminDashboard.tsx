
import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import { 
  Database, 
  Terminal, 
  Zap, 
  ShieldCheck,
  Server,
  UserPlus,
  Loader2,
  FileText,
  Phone,
  Clock,
  ArrowRight,
  ClipboardCheck,
  RefreshCw,
  Code,
  Skull
} from 'lucide-react';
import { seedProjectData, promoteToAdmin, provisionTestUsers, deployTestReview } from '../lib/seedData';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../integrations/supabase/client';
import { formatDateTime } from '../lib/utils';
import { Incident } from '../types';
import { useNavigate } from 'react-router-dom';

const AdminDashboard: React.FC = () => {
  const { profile, user } = useAuth();
  const navigate = useNavigate();
  const [isSeeding, setIsSeeding] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);

  // Tactical State
  const [debriefQueue, setDebriefQueue] = useState<Incident[]>([]);
  const [isLoadingTactical, setIsLoadingTactical] = useState(true);

  // Debrief Form State
  const [reporterName, setReporterName] = useState('');
  const [reporterRole, setReporterRole] = useState('CITIZEN');
  const [debriefContent, setDebriefContent] = useState('');
  const [operationalEfficiency, setOperationalEfficiency] = useState(5);
  const [isArchiving, setIsArchiving] = useState(false);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);

  useEffect(() => {
    fetchTacticalData();
  }, []);

  const fetchTacticalData = async () => {
    setIsLoadingTactical(true);
    try {
      // Fetch Debrief Queue
      const { data: dData } = await (supabase.from('incidents').select('*') as any)
        .eq('status', 'resolved')
        .eq('feedback_status', 'pending');
      
      setDebriefQueue(dData || []);
    } catch (err) {
      console.error("Tactical Data Sync Error:", err);
    } finally {
      setIsLoadingTactical(false);
    }
  };

  const handleSeed = async () => {
    setIsSeeding(true);
    await seedProjectData();
    setIsSeeding(false);
    fetchTacticalData();
  };

  const handleProvision = async () => {
    setIsProvisioning(true);
    await provisionTestUsers();
    setIsProvisioning(false);
    fetchTacticalData();
  };

  const handleSelfPromotion = async () => {
    if (!user) return;
    await promoteToAdmin(user.id, user.email || '');
  };

  const startDebriefProcess = (incident: Incident) => {
    setReporterName(incident.reporter_name || 'Anonymous Responder');
    setReporterRole('CITIZEN');
    setDebriefContent('');
    setSelectedIncidentId(incident.id);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const handleDebriefArchival = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reporterName || !debriefContent) return;
    setIsArchiving(true);
    
    const success = await deployTestReview({
      full_name: reporterName,
      role: reporterRole.toUpperCase(),
      content: debriefContent,
      rating: operationalEfficiency,
      is_verified: true,
      incident_id: selectedIncidentId
    });

    if (success) {
      if (selectedIncidentId) {
        await (supabase.from('incidents') as any)
          .update({ feedback_status: 'completed' })
          .eq('id', selectedIncidentId);
        fetchTacticalData();
      }
      alert("DEBRIEF ARCHIVED: Mission report has been logged to the internal database.");
      setReporterName('');
      setDebriefContent('');
      setSelectedIncidentId(null);
    } else {
      alert("SYSTEM ERROR: Archival failed.");
    }
    setIsArchiving(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <Header />
      <main className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-12 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-red-600 text-white text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">Strategic Administrator</span>
              <span className="bg-slate-800 text-slate-400 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded flex items-center gap-1">
                <Server size={10} /> Sector: {profile?.city || 'HQ'}
              </span>
            </div>
            <h1 className="text-4xl font-black text-white tracking-tight uppercase tracking-tighter">Mission Infrastructure Hub</h1>
            <p className="text-slate-500 font-medium">Internal command synchronization and field Intel archival.</p>
          </div>
          
          <div className="flex flex-wrap gap-4">
             <button onClick={() => navigate('/admin/reset')} className="px-8 py-4 bg-red-950 border border-red-900/30 hover:bg-red-600 text-white font-black rounded-2xl shadow-xl flex items-center gap-3 text-xs uppercase tracking-widest group transition-all">
               <Skull size={18} className="group-hover:rotate-12 transition-transform" />
               Nuclear System Reset
             </button>
             <button onClick={() => navigate('/admin/console')} className="px-8 py-4 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white font-black rounded-2xl shadow-xl flex items-center gap-3 text-xs uppercase tracking-widest">
               <Code size={18} className="text-blue-500" />
               Strategic SQL Console
             </button>
             <button onClick={() => navigate('/admin/sync')} className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl shadow-xl flex items-center gap-3 text-xs uppercase tracking-widest">
               <RefreshCw size={18} />
               Infrastructure Sync
             </button>
             <button onClick={handleProvision} disabled={isProvisioning} className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl shadow-xl flex items-center gap-3 text-xs uppercase tracking-widest disabled:opacity-50">
               {isProvisioning ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={18} />}
               Provision Profiles
             </button>
             <button onClick={handleSeed} disabled={isSeeding} className="px-8 py-4 bg-red-600 hover:bg-red-700 text-white font-black rounded-2xl shadow-xl flex items-center gap-3 text-xs uppercase tracking-widest disabled:opacity-50">
               {isSeeding ? <Zap size={18} className="animate-spin" /> : <Database size={18} />}
               Seed Tactical Data
             </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
          {/* Debrief Call Queue */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
             <div className="absolute top-0 right-0 p-8 opacity-5 rotate-12"><Phone size={120} /></div>
             <h3 className="text-xl font-black text-white uppercase tracking-widest mb-6 flex items-center gap-3">
               <Phone size={20} className="text-blue-500" /> Mission Debrief Queue
             </h3>
             
             {isLoadingTactical ? (
               <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-blue-500" /></div>
             ) : debriefQueue.length > 0 ? (
               <div className="space-y-4 relative z-10">
                 {debriefQueue.map(inc => (
                   <div key={inc.id} className="bg-slate-800/50 p-6 rounded-3xl border border-slate-700 flex flex-col md:flex-row justify-between md:items-center gap-6 group hover:border-blue-500 transition-all">
                     <div>
                       <div className="flex items-center gap-3 mb-2">
                         <span className="px-2 py-0.5 bg-blue-900/50 text-blue-400 text-[8px] font-black uppercase tracking-widest rounded">Secured Sector</span>
                         <span className="text-[10px] text-slate-500 font-bold uppercase flex items-center gap-1"><Clock size={12} /> {formatDateTime(inc.created_at)}</span>
                       </div>
                       <h4 className="font-black text-white text-lg">{inc.title}</h4>
                     </div>
                     <button 
                      onClick={() => startDebriefProcess(inc)}
                      className="px-6 py-4 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl flex items-center justify-center gap-2 transition-all group-hover:scale-105"
                     >
                       Begin Debrief <ArrowRight size={14} />
                     </button>
                   </div>
                 ))}
               </div>
             ) : (
               <div className="py-20 text-center bg-slate-950/50 border-2 border-dashed border-slate-800 rounded-3xl">
                 <p className="text-sm font-black text-slate-600 uppercase tracking-widest">All Mission Nodes Resolved</p>
               </div>
             )}
          </div>

          <div className="space-y-8">
            <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl border-b-4 border-yellow-500 text-slate-900">
               <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 bg-red-600/10 text-red-600 rounded-2xl"><ShieldCheck size={24} /></div>
                  <h3 className="font-black text-sm uppercase tracking-widest">Auth Control</h3>
               </div>
               <button onClick={handleSelfPromotion} className="w-full py-4 bg-slate-900 text-white font-black uppercase tracking-widest text-[11px] rounded-xl hover:bg-red-600 transition-all">
                 Promote to Admin
               </button>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-[2.5rem] shadow-2xl">
               <h3 className="text-xs font-black uppercase tracking-widest text-blue-400 mb-6 flex items-center gap-2"><ClipboardCheck size={14} /> Protocol</h3>
               <p className="text-xs text-slate-500 font-medium leading-relaxed">
                 1. Establish contact with the reporter for the secured sector.<br/>
                 2. Verify efficiency of response and resource delivery.<br/>
                 3. Archive the transcript for internal quality control.
               </p>
            </div>
          </div>
        </div>

        {/* Debrief Form */}
        <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] p-10 shadow-2xl border-b-4 border-blue-500">
          <div className="flex justify-between items-start mb-8">
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-widest mb-2 flex items-center gap-3">
                <FileText size={20} className="text-blue-500" /> Log Mission Debrief
              </h3>
              <p className="text-slate-500 text-xs font-medium">
                {selectedIncidentId ? `Archiving report for Incident: ${selectedIncidentId}` : 'Initiate a debrief from the queue above.'}
              </p>
            </div>
            {selectedIncidentId && (
              <button onClick={() => {setSelectedIncidentId(null); setReporterName(''); setDebriefContent('');}} className="text-[10px] font-black text-red-500 uppercase">Clear Terminal</button>
            )}
          </div>

          <form onSubmit={handleDebriefArchival} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Reporter Identification</label>
                <input required type="text" value={reporterName} onChange={(e) => setReporterName(e.target.value)} placeholder="Full Name" className="w-full px-5 py-3 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Force Category</label>
                <select value={reporterRole} onChange={(e) => setReporterRole(e.target.value)} className="w-full px-5 py-3 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:ring-2 focus:ring-blue-500 outline-none appearance-none">
                  <option value="CITIZEN">CITIZEN</option>
                  <option value="RESPONDER">RESPONDER</option>
                  <option value="COORDINATOR">COORDINATOR</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Mission Summary / Field Notes</label>
              <textarea required rows={4} value={debriefContent} onChange={(e) => setDebriefContent(e.target.value)} placeholder="Enter the summary of the resolution and any follow-up requirements..." className="w-full px-5 py-3 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:ring-2 focus:ring-blue-500 outline-none resize-none" />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} type="button" onClick={() => setOperationalEfficiency(star)} className="p-2 transition-all">
                    <ShieldCheck size={18} fill={operationalEfficiency >= star ? "currentColor" : "none"} stroke="currentColor" className={operationalEfficiency >= star ? "text-blue-500" : "text-slate-700"} />
                  </button>
                ))}
              </div>
              <button disabled={isArchiving || !reporterName || !debriefContent} type="submit" className="px-10 py-4 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-widest text-[10px] rounded-xl flex items-center gap-3 transition-all disabled:opacity-30">
                {isArchiving ? <Loader2 size={16} className="animate-spin" /> : <><ClipboardCheck size={16} /> Finalize & Archive Debrief</>}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;
