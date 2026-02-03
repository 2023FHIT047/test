
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import { 
  Package, 
  Truck, 
  Plus, 
  MapPin, 
  Building2, 
  Loader2, 
  LayoutDashboard, 
  History, 
  Send, 
  ShieldAlert, 
  Zap, 
  CheckCircle2, 
  ArrowUpRight, 
  // Added ArrowRight to imports to fix "Cannot find name 'ArrowRight'"
  ArrowRight,
  TrendingUp, 
  BrainCircuit, 
  X,
  RefreshCw,
  Wrench,
  ShieldCheck,
  Fingerprint,
  Building,
  Edit2,
  Trash2,
  Save,
  AlertTriangle,
  Lock,
  Activity,
  Signal,
  CheckCircle,
  ShieldX,
  Target,
  Minus,
  Info
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { supabase } from '../integrations/supabase/client';
import { Resource, ResourceCenter, Incident, FieldReport } from '../types';
// Added getSeverityColor to imports to fix "Cannot find name 'getSeverityColor'"
import { formatDateTime, cn, getSeverityColor } from '../lib/utils';

interface DispatchLog {
  id: string;
  resourceName: string;
  incidentTitle: string;
  quantity: number;
  timestamp: string;
}

const ResourceManagerDashboard: React.FC = () => {
  const { profile, updateProfile } = useAuth();
  const { t } = useLanguage();
  const [center, setCenter] = useState<ResourceCenter | null>(null);
  const [resources, setResources] = useState<Resource[]>([]);
  const [supportedIncidents, setSupportedIncidents] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefetching, setIsRefetching] = useState(false);
  
  const [showDispatchModal, setShowDispatchModal] = useState<Resource | null>(null);
  const [dispatchTarget, setDispatchTarget] = useState<Incident | null>(null);
  const [dispatchQuantity, setDispatchQuantity] = useState<number>(0);
  
  const [showResourceForm, setShowResourceForm] = useState<{show: boolean, editing: Resource | null}>({ show: false, editing: null });
  const [dispatchHistory, setDispatchHistory] = useState<DispatchLog[]>([]);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    type: 'General',
    quantity: 0,
    unit: 'Units',
    status: 'available' as const
  });

  const fetchDashboardData = async (silent = false) => {
    if (!profile || !profile.assigned_center_id) {
      setIsLoading(false);
      return;
    }
    
    if (!silent) setIsLoading(true);
    else setIsRefetching(true);

    try {
      const { data: centerData } = await (supabase.from('resource_centers') as any)
        .select('*')
        .eq('id', profile.assigned_center_id)
        .single();
      
      setCenter(centerData);

      const { data: resData } = await (supabase.from('resources') as any)
        .select('*')
        .eq('center_id', profile.assigned_center_id);
      setResources(resData || []);

      const { data: incData } = await (supabase.from('incidents') as any)
        .select('*')
        .eq('city', profile.city)
        .neq('status', 'resolved')
        .contains('assigned_centers', [profile.assigned_center_id]);
      
      setSupportedIncidents(incData || []);
    } catch (err) {
      console.error("Fetch Error:", err);
    } finally {
      setIsLoading(false);
      setIsRefetching(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const channel = supabase.channel('logistics_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'resources' }, () => fetchDashboardData(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => fetchDashboardData(true))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile]);

  const getRecommendedQuantity = (severity: string, total: number) => {
    switch(severity) {
      case 'critical': return Math.floor(total * 0.4) || 1;
      case 'high': return Math.floor(total * 0.25) || 1;
      case 'medium': return Math.floor(total * 0.15) || 1;
      case 'low': return Math.floor(total * 0.05) || 1;
      default: return Math.floor(total * 0.1) || 1;
    }
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!center || isProcessingAction) return;
    setIsProcessingAction(true);

    try {
      const payload = {
        ...formData,
        center_id: center.id,
        city: center.city,
        latitude: center.latitude,
        longitude: center.longitude
      };

      if (showResourceForm.editing) {
        await (supabase.from('resources') as any).update(payload).eq('id', showResourceForm.editing.id);
      } else {
        await (supabase.from('resources') as any).insert([payload]);
      }

      setShowResourceForm({ show: false, editing: null });
      fetchDashboardData(true);
    } catch (err) {
      console.error("Save Error:", err);
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleDispatch = async () => {
    if (isProcessingAction || !showDispatchModal || !dispatchTarget || dispatchQuantity <= 0) return;
    
    if (dispatchQuantity > showDispatchModal.quantity) {
      alert(t("Requested quantity exceeds stock.", "अनुरोधित मात्रा स्टॉक से अधिक है।"));
      return;
    }

    setIsProcessingAction(true);
    try {
      const newQuantity = showDispatchModal.quantity - dispatchQuantity;
      await (supabase.from('resources') as any).update({ quantity: newQuantity }).eq('id', showDispatchModal.id);

      const dispatchReport: FieldReport = {
        id: Math.random().toString(36).substr(2, 9),
        volunteer_id: profile?.id || 'sys',
        volunteer_name: `Hub ${center?.name}`,
        text: `LOGISTICS_DISPATCH: ${dispatchQuantity} ${showDispatchModal.unit} [${showDispatchModal.name}] deployed for ${dispatchTarget.severity.toUpperCase()} mission.`,
        timestamp: new Date().toISOString()
      };

      const existingReports = dispatchTarget.field_reports || [];
      await (supabase.from('incidents') as any)
        .update({ field_reports: [...existingReports, dispatchReport] })
        .eq('id', dispatchTarget.id);

      setDispatchHistory([{
        id: Math.random().toString(36).substr(2, 9),
        resourceName: showDispatchModal.name,
        incidentTitle: dispatchTarget.title,
        quantity: dispatchQuantity,
        timestamp: new Date().toISOString()
      }, ...dispatchHistory]);
      
      setShowDispatchModal(null);
      setDispatchTarget(null);
      setDispatchQuantity(0);
      fetchDashboardData(true);
    } catch (err) {
      console.error("Dispatch Error:", err);
    } finally {
      setIsProcessingAction(false);
    }
  };

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <Header />
      
      <div className="bg-slate-950 text-white py-12 px-8 border-b-8 border-blue-600 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none rotate-12"><Building size={240} /></div>
        <div className="max-w-screen-2xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8 relative z-10">
           <div className="flex items-center gap-8">
              <div className="p-6 bg-blue-600 rounded-[2.5rem] shadow-xl"><Building2 size={40} /></div>
              <div>
                <h1 className="text-4xl font-black uppercase tracking-tighter leading-none mb-2">{center?.name || t('Logistics Node', 'लॉजिस्टिक्स नोड')}</h1>
                <p className="text-blue-400 text-[10px] font-black uppercase tracking-[0.4em] flex items-center gap-2">
                   <MapPin size={12} /> {center?.city} • {t('Strategic Hub Active', 'रणनीतिक हब सक्रिय')}
                </p>
              </div>
           </div>
           <div className="text-right hidden md:block">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{t('Assigned Tasks', 'निर्धारित कार्य')}</p>
              <p className={cn("text-3xl font-black uppercase", supportedIncidents.length >= 4 ? "text-red-500" : "text-white")}>
                {supportedIncidents.length} / 4 {t('Missions', 'मिशन')}
              </p>
           </div>
        </div>
      </div>

      <main className="max-w-screen-2xl mx-auto px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-8 space-y-12">
          {/* Inventory Deck */}
          <section>
            <div className="flex justify-between items-end mb-8">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-3">
                  <LayoutDashboard size={20} className="text-blue-600" /> {t('Inventory Deck', 'इन्वेंट्री डेक')}
                </h3>
              </div>
              <button 
                onClick={() => {
                  setFormData({ name: '', type: 'General', quantity: 0, unit: 'Units', status: 'available' });
                  setShowResourceForm({ show: true, editing: null });
                }}
                className="px-8 py-4 bg-[#002147] text-white rounded-2xl flex items-center gap-3 text-[10px] font-black uppercase tracking-widest hover:bg-slate-900 transition-all shadow-xl border-b-4 border-yellow-500"
              >
                <Plus size={16} /> {t('Provision Asset', 'संपत्ति प्रदान करें')}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {resources.map((item) => (
                <div key={item.id} className="bg-white p-8 rounded-[3rem] border border-slate-200 shadow-sm hover:shadow-md transition-all group relative overflow-hidden">
                  <div className="flex justify-between items-start mb-6">
                    <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-blue-600 border-b-2 border-blue-200 shadow-inner group-hover:bg-blue-600 group-hover:text-white transition-all"><Package size={24} /></div>
                    <div className="flex gap-2">
                       <button onClick={() => { setShowDispatchModal(item); setDispatchTarget(null); setDispatchQuantity(0); }} className="p-3 bg-slate-950 text-white rounded-xl hover:bg-emerald-600 transition-all shadow-lg"><Send size={18} /></button>
                       <button onClick={() => setShowResourceForm({ show: true, editing: item })} className="p-3 bg-slate-100 text-slate-400 rounded-xl hover:bg-blue-600 hover:text-white transition-all"><Edit2 size={18} /></button>
                    </div>
                  </div>
                  <h4 className="text-xl font-black text-slate-900 uppercase tracking-tight mb-4">{item.name}</h4>
                  <div className="flex justify-between items-end">
                     <p className="text-4xl font-black text-slate-900 leading-none">{item.quantity} <span className="text-[11px] text-slate-400 font-bold uppercase tracking-widest ml-1">{t(item.unit, item.unit)}</span></p>
                     <span className="text-[9px] font-black uppercase bg-slate-100 px-3 py-1 rounded-full border border-slate-200">{t(item.type, item.type)}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Strategic Objectives */}
          <section>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-3 mb-8">
              <Zap size={20} className="text-orange-500" /> {t('Strategic Objectives', 'रणनीतिक उद्देश्य')} ({supportedIncidents.length}/4)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {supportedIncidents.map(inc => (
                <div key={inc.id} className="bg-white p-8 rounded-[3rem] border-2 border-slate-100 shadow-sm hover:border-blue-500 transition-all relative group">
                   <div className="flex justify-between items-center mb-6">
                      <span className={cn("px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-sm", getSeverityColor(inc.severity))}>{t(inc.severity, inc.severity)}</span>
                      <Target size={20} className="text-blue-200 group-hover:text-blue-500 transition-colors" />
                   </div>
                   <h4 className="text-2xl font-black text-slate-900 uppercase tracking-tighter mb-4">{inc.title}</h4>
                   <p className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-2 mb-8"><MapPin size={14} className="text-red-600" /> {inc.address || inc.city}</p>
                   <Link to="/map" className="w-full py-4 bg-slate-100 text-slate-900 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-slate-900 hover:text-white transition-all group">
                     {t('Geographic Intercept', 'भौगोलिक इंटरसेप्ट')} <ArrowUpRight size={16} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                   </Link>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="lg:col-span-4 space-y-10">
           <div className="bg-slate-950 p-10 rounded-[3.5rem] shadow-2xl border-b-8 border-blue-600 text-white relative overflow-hidden">
              <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none rotate-12"><BrainCircuit size={140} /></div>
              <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-blue-500 mb-8 flex items-center gap-3">
                <ShieldCheck size={20} /> {t('Hub Intelligence', 'हब इंटेलिजेंस')}
              </h4>
              <p className="text-sm font-bold leading-relaxed italic text-slate-300 opacity-90 mb-10">
                {t('"Strategic hubs are restricted to 4 concurrent missions to prevent supply chain breakage and ensure rapid tactical deployment."', '"रणनीतिक हब 4 मिशनों तक सीमित हैं ताकि आपूर्ति श्रृंखला बनी रहे और त्वरित तैनाती सुनिश्चित हो सके।"')}
              </p>
              <div className="p-6 bg-white/5 border border-white/10 rounded-3xl">
                 <p className="text-[9px] font-black text-blue-400 uppercase tracking-widest mb-3">{t('Deployment Ready', 'तैनाती तैयार')}</p>
                 <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.6)]"></div>
                    <span className="text-xs font-black uppercase tracking-widest">Signal: Nominal</span>
                 </div>
              </div>
           </div>

           <div className="bg-white p-10 rounded-[3.5rem] border border-slate-200 shadow-sm flex flex-col h-[500px]">
              <h4 className="text-[11px] font-black uppercase tracking-[0.4em] text-slate-400 mb-8 flex items-center gap-3">
                <History size={20} className="text-blue-600" /> {t('Sortie History', 'सॉर्टि इतिहास')}
              </h4>
              <div className="flex-grow overflow-y-auto space-y-6 no-scrollbar">
                 {dispatchHistory.map(log => (
                   <div key={log.id} className="border-l-4 border-blue-600 pl-4 py-2">
                      <p className="text-xs font-black text-slate-900 uppercase">{t('Deployed', 'तैनात')} {log.quantity} {log.resourceName}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase mt-1">To: {log.incidentTitle}</p>
                      <p className="text-[8px] text-slate-300 font-black mt-1 uppercase tracking-tighter">{formatDateTime(log.timestamp)}</p>
                   </div>
                 ))}
                 {dispatchHistory.length === 0 && (
                   <div className="h-full flex flex-col items-center justify-center opacity-20 grayscale">
                      <Truck size={48} className="mb-4" />
                      <p className="text-[10px] font-black uppercase">{t('No Dispatches Today', 'आज कोई तैनाती नहीं')}</p>
                   </div>
                 )}
              </div>
           </div>
        </aside>
      </main>

      {/* MODAL: PRECISION DISPATCH */}
      {showDispatchModal && (
        <div className="fixed inset-0 z-[2000] bg-slate-950/95 backdrop-blur-2xl flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-4xl rounded-[4rem] shadow-2xl overflow-hidden flex flex-col lg:flex-row max-h-[90vh] animate-in zoom-in duration-300 border border-white/20">
            <div className="lg:w-1/3 bg-slate-950 p-12 text-white flex flex-col justify-between relative overflow-hidden border-r border-white/5">
              <div className="absolute top-0 right-0 p-10 opacity-5 rotate-12"><Send size={160} /></div>
              <div className="relative z-10">
                 <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                   <Signal size={14} className="animate-pulse" /> {t('Precision Dispatch', 'सटीक प्रेषण')}
                 </p>
                 <h2 className="text-4xl font-black uppercase tracking-tighter leading-none mb-8">{t('Deploy Asset', 'संपत्ति तैनात करें')}</h2>
                 <div className="bg-white/5 p-6 rounded-3xl border border-white/10 space-y-4">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center shadow-lg"><Package size={24} /></div>
                       <div>
                          <p className="text-[9px] font-black text-slate-500 uppercase">{t('Active Item', 'सक्रिय वस्तु')}</p>
                          <p className="text-lg font-black tracking-tight">{showDispatchModal.name}</p>
                       </div>
                    </div>
                    <div className="pt-4 border-t border-white/10 flex justify-between items-center">
                       <span className="text-[9px] font-black text-slate-500 uppercase">{t('Operational Stock', 'परिचालन स्टॉक')}</span>
                       <span className="text-xl font-black text-emerald-400">{showDispatchModal.quantity} {showDispatchModal.unit}</span>
                    </div>
                 </div>
              </div>
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest opacity-60 leading-relaxed italic relative z-10">
                "Mission dispatches must be manually confirmed and severity-indexed for national audit protocols."
              </p>
            </div>
            
            <div className="lg:w-2/3 p-12 overflow-y-auto no-scrollbar space-y-10">
               <div className="flex justify-between items-center">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-[0.3em] flex items-center gap-3">
                    <Target size={20} className="text-blue-600" /> {t('Strategic Targeting', 'रणनीतिक लक्ष्यीकरण')}
                  </h3>
                  <button onClick={() => setShowDispatchModal(null)} className="p-3 bg-slate-100 text-slate-400 rounded-full hover:bg-red-600 hover:text-white transition-all"><X size={24} /></button>
               </div>

               <div className="grid grid-cols-1 gap-3 max-h-[300px] overflow-y-auto no-scrollbar p-1">
                  {supportedIncidents.map(inc => (
                    <button 
                      key={inc.id}
                      onClick={() => { setDispatchTarget(inc); setDispatchQuantity(getRecommendedQuantity(inc.severity, showDispatchModal.quantity)); }}
                      className={cn(
                        "w-full p-6 border-2 rounded-[2.5rem] flex justify-between items-center transition-all text-left relative group",
                        dispatchTarget?.id === inc.id ? "border-emerald-600 bg-emerald-50" : "border-slate-50 bg-slate-50/50 hover:border-blue-500"
                      )}
                    >
                       <div>
                          <p className="text-sm font-black text-slate-900 uppercase mb-1">{inc.title}</p>
                          <div className="flex items-center gap-3">
                             <span className={cn("px-2 py-0.5 rounded text-[8px] font-black uppercase", inc.severity === 'critical' ? 'bg-red-600 text-white' : 'bg-blue-600 text-white')}>{t(inc.severity, inc.severity)}</span>
                             <span className="text-[10px] text-slate-400 font-bold uppercase"><MapPin size={10} className="inline mr-1" /> {inc.city}</span>
                          </div>
                       </div>
                       {dispatchTarget?.id === inc.id ? <CheckCircle2 size={28} className="text-emerald-600" /> : <ArrowRight size={20} className="text-slate-300 group-hover:text-blue-500" />}
                    </button>
                  ))}
               </div>

               {dispatchTarget && (
                 <div className="space-y-8 animate-in slide-in-from-bottom-6">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                       <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest">{t('Precision Payload Control', 'सटीक पेलोड नियंत्रण')}</h4>
                       <div className="flex items-center gap-2 bg-blue-50 px-3 py-1 rounded-xl border border-blue-100">
                          <Info size={12} className="text-blue-600" />
                          <span className="text-[9px] font-black text-blue-600 uppercase">{t('Severity Rec', 'अनुशंसित')}: {getRecommendedQuantity(dispatchTarget.severity, showDispatchModal.quantity)}</span>
                       </div>
                    </div>

                    <div className="flex items-center gap-10 bg-slate-900 p-8 rounded-[3rem] shadow-2xl relative overflow-hidden border-b-8 border-blue-600">
                       <button onClick={() => setDispatchQuantity(Math.max(1, dispatchQuantity - 1))} className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center text-white hover:bg-white/20 transition-all shadow-lg"><Minus size={24} /></button>
                       <div className="text-center flex-grow">
                          <input type="number" value={dispatchQuantity} onChange={(e) => setDispatchQuantity(parseInt(e.target.value) || 0)} className="w-full bg-transparent text-6xl font-black text-white text-center outline-none tracking-tighter" />
                          <p className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.4em] mt-2">{t(showDispatchModal.unit, showDispatchModal.unit)}</p>
                       </div>
                       <button onClick={() => setDispatchQuantity(Math.min(showDispatchModal.quantity, dispatchQuantity + 1))} className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center text-white hover:bg-white/20 transition-all shadow-lg"><Plus size={24} /></button>
                    </div>

                    <button 
                      onClick={handleDispatch}
                      disabled={isProcessingAction || dispatchQuantity <= 0}
                      className="w-full py-6 bg-emerald-600 text-white font-black uppercase tracking-[0.4em] text-sm rounded-3xl shadow-2xl hover:bg-emerald-500 transition-all flex items-center justify-center gap-4 disabled:opacity-30 border-b-8 border-emerald-800 active:scale-95"
                    >
                      {isProcessingAction ? <Loader2 className="animate-spin" /> : <><CheckCircle2 size={24} /> {t('Transmit Mission Sortie', 'मिशन सॉर्टि भेजें')}</>}
                    </button>
                 </div>
               )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResourceManagerDashboard;
