
import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import { 
  Database, 
  Terminal, 
  Zap, 
  ShieldCheck, 
  Loader2, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw,
  Server,
  Code,
  ArrowRight,
  Cpu,
  Trash2,
  Skull,
  UserX
} from 'lucide-react';
import { supabase } from '../integrations/supabase/client';
import { useAuth } from '../contexts/AuthContext';
import { cn } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

const AdminDatabaseSync: React.FC = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'idle' | 'checking' | 'syncing' | 'success' | 'error'>('idle');
  const [logs, setLogs] = useState<string[]>([]);
  const [health, setHealth] = useState<{columnExists: boolean | null, userCount: number | null}>({ 
    columnExists: null,
    userCount: null
  });
  const [showConfirmWipe, setShowConfirmWipe] = useState(false);

  const addLog = (msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 50));
  };

  const checkInfrastructureHealth = async () => {
    setStatus('checking');
    addLog("Initiating Infrastructure Health Check...");
    try {
      // Check column
      const { error: colError } = await supabase.from('profiles').select('is_approved').limit(1);
      const exists = !(colError && (colError.code === '42703' || colError.message.includes('is_approved')));
      
      // Check user count (public profiles)
      const { count, error: countError } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
      
      setHealth({ 
        columnExists: exists,
        userCount: count || 0
      });

      if (!exists) addLog("CRITICAL: Column 'is_approved' missing from 'profiles' table.");
      addLog(`STATUS: Detected ${count || 0} active profiles in registry.`);
      
    } catch (err: any) {
      addLog(`ERROR: Health check failed - ${err.message}`);
    } finally {
      setStatus('idle');
    }
  };

  useEffect(() => {
    checkInfrastructureHealth();
  }, []);

  const runGlobalSync = async () => {
    setStatus('syncing');
    setLogs([]);
    addLog("Starting Global Infrastructure Synchronization...");

    const migrationScript = `
      -- Ensure column exists
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT false;
      
      -- Update existing roles logic
      UPDATE public.profiles SET is_approved = true WHERE role = 'community' AND is_approved IS NULL;
      UPDATE public.profiles SET is_approved = false WHERE role != 'community' AND is_approved IS NULL;

      -- Ensure RLS is permissive for Admin functions
      ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
      DROP POLICY IF EXISTS "Global Unrestricted Access" ON public.profiles;
      CREATE POLICY "Global Unrestricted Access" ON public.profiles FOR ALL TO public USING (true) WITH CHECK (true);
      
      -- Grant necessary permissions
      GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
      GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
    `;

    try {
      addLog("Transmitting SQL Migration Command to Master Node...");
      const { error } = await supabase.rpc('exec_sql', { cmd: migrationScript });
      
      if (error) throw error;

      addLog("SUCCESS: Database schema synchronized with current build.");
      setStatus('success');
      setHealth(prev => ({ ...prev, columnExists: true }));
    } catch (err: any) {
      addLog(`SYNC FAILED: ${err.message}`);
      setStatus('error');
    }
  };

  const handleNuclearWipe = async () => {
    setStatus('syncing');
    addLog("WARNING: INITIALIZING NUCLEAR DATA PURGE...");
    addLog("PHASE 1: DISCONNECTING ACTIVE MISSIONS AND HUB LOGS...");
    
    const wipeScript = `
      -- 1. Purge Operational Data
      DELETE FROM public.volunteers;
      DELETE FROM public.resources;
      DELETE FROM public.resource_centers;
      DELETE FROM public.incidents;
      DELETE FROM public.reviews;
      
      -- 2. Purge Public Profiles
      DELETE FROM public.profiles;
      
      -- 3. Purge Authentication Registry
      DELETE FROM auth.users;
    `;

    try {
      addLog("PHASE 2: EXPLOITING CROSS-SCHEMA PRIVILEGES...");
      const { error } = await supabase.rpc('exec_sql', { cmd: wipeScript });
      
      if (error) throw error;

      addLog("SUCCESS: TOTAL DATA WIPEOUT ACHIEVED.");
      addLog("SYSTEM_STATUS: NO USERS REMAINING.");
      addLog("SELF-DESTRUCT: CLOSING ADMINISTRATIVE SESSION...");
      
      setStatus('success');

      setTimeout(async () => {
        await signOut();
        navigate('/');
      }, 4000);

    } catch (err: any) {
      addLog(`NUCLEAR WIPE FAILED: ${err.message}`);
      setStatus('error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <Header />
      <main className="max-w-6xl mx-auto px-4 py-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-12">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">System Maintenance</span>
              <span className="bg-slate-800 text-slate-400 text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded">ID: INFRA-SYNC-NODE-01</span>
            </div>
            <h1 className="text-4xl font-black text-white tracking-tight uppercase tracking-tighter">Infrastructure Sync</h1>
            <p className="text-slate-500 font-medium">Keep your database schema in lockstep with the application logic.</p>
          </div>
          
          <button 
            onClick={checkInfrastructureHealth}
            disabled={status === 'checking' || status === 'syncing'}
            className="p-4 bg-slate-900 border border-slate-800 text-slate-400 rounded-2xl hover:bg-slate-800 transition-all flex items-center gap-2"
          >
            <RefreshCw size={18} className={cn(status === 'checking' && "animate-spin")} />
            Check Health
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Health Monitor */}
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-[2.5rem] shadow-2xl">
              <h3 className="text-xs font-black uppercase tracking-widest text-blue-400 mb-6 flex items-center gap-2">
                <Cpu size={16} /> Registry Health
              </h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-slate-950 rounded-2xl border border-slate-800">
                  <div>
                    <p className="text-[10px] font-black uppercase text-slate-500">Profiles Table</p>
                    <p className="text-xs font-bold text-white uppercase mt-1 tracking-widest">is_approved Column</p>
                  </div>
                  {health.columnExists === null ? (
                    <div className="w-2 h-2 bg-slate-700 rounded-full animate-pulse"></div>
                  ) : health.columnExists ? (
                    <div className="w-2 h-2 bg-green-500 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
                  ) : (
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
                  )}
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-950 rounded-2xl border border-slate-800">
                  <div>
                    <p className="text-[10px] font-black uppercase text-slate-500">Global Registry</p>
                    <p className="text-xs font-bold text-white uppercase mt-1 tracking-widest">Active User Count</p>
                  </div>
                  <span className="text-xs font-black text-blue-400">{health.userCount ?? '...'}</span>
                </div>
              </div>

              {!health.columnExists && health.columnExists !== null && (
                <div className="mt-8 p-4 bg-red-900/20 border border-red-900/50 rounded-2xl flex items-start gap-3">
                  <AlertTriangle className="text-red-500 shrink-0" size={16} />
                  <p className="text-[10px] font-bold text-red-200 uppercase leading-relaxed">
                    CRITICAL: Database column mismatch detected. User verification will fail until sync is complete.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <button 
                onClick={runGlobalSync}
                disabled={status === 'syncing'}
                className={cn(
                  "w-full py-6 rounded-[2rem] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3 shadow-2xl transition-all border-b-4",
                  status === 'syncing' ? "bg-slate-800 text-slate-500 border-slate-900" : "bg-blue-600 text-white border-blue-800 hover:bg-blue-500"
                )}
              >
                {status === 'syncing' ? <Loader2 className="animate-spin" size={20} /> : <Zap size={20} />}
                Sync Infrastructure
              </button>

              <button 
                onClick={() => setShowConfirmWipe(true)}
                disabled={status === 'syncing'}
                className="w-full py-6 rounded-[2rem] bg-red-900/20 border border-red-900/50 text-red-500 font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-3 hover:bg-red-600 hover:text-white transition-all group"
              >
                <UserX size={16} className="group-hover:animate-bounce" /> Wipe All Users & Data
              </button>
            </div>
          </div>

          {/* Terminal Logs */}
          <div className="lg:col-span-2">
            <div className="bg-slate-950 border-2 border-slate-800 rounded-[2.5rem] h-[550px] flex flex-col shadow-2xl overflow-hidden">
              <div className="bg-slate-900 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Terminal size={14} className="text-green-500" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Sync Terminal Output</span>
                </div>
                <div className="flex gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-red-500/30"></div>
                  <div className="w-2 h-2 rounded-full bg-yellow-500/30"></div>
                  <div className="w-2 h-2 rounded-full bg-green-500/30"></div>
                </div>
              </div>
              
              <div className="flex-grow p-8 font-mono text-[10px] overflow-y-auto space-y-2 no-scrollbar">
                {logs.length > 0 ? logs.map((log, i) => (
                  <div key={i} className={cn(
                    "flex gap-3",
                    log.includes("ERROR") || log.includes("FAILED") || log.includes("WARNING") ? "text-red-400" : 
                    log.includes("SUCCESS") || log.includes("PURGE") ? "text-green-400" : "text-slate-400"
                  )}>
                    <span className="opacity-30 shrink-0">{i === 0 ? '>' : ' '}</span>
                    <span className="break-all">{log}</span>
                  </div>
                )) : (
                  <p className="text-slate-700 italic">Terminal awaiting command...</p>
                )}
                {status === 'syncing' && (
                  <div className="flex gap-2 text-blue-400 animate-pulse">
                    <span></span>
                    <span className="animate-pulse">_</span>
                  </div>
                )}
              </div>

              {status === 'success' && (
                <div className="p-6 bg-green-600/10 border-t border-green-600/20 flex items-center justify-between">
                  <p className="text-[10px] font-black text-green-500 uppercase">Task Complete</p>
                  <button onClick={() => window.history.back()} className="text-[10px] font-black uppercase text-white flex items-center gap-2">
                    Return to Hub <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Wipe Confirmation Overlay */}
      {showConfirmWipe && (
        <div className="fixed inset-0 z-[2000] bg-black/90 backdrop-blur-xl flex items-center justify-center p-6">
          <div className="bg-slate-900 border border-red-500/50 w-full max-w-lg rounded-[3rem] p-10 text-center animate-in zoom-in duration-300">
             <div className="w-20 h-20 bg-red-600 text-white rounded-[1.5rem] flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-red-600/20 animate-pulse">
                <Skull size={40} />
             </div>
             <h2 className="text-3xl font-black text-white uppercase tracking-tighter mb-4">Nuclear Wipe Protocol</h2>
             <p className="text-slate-400 font-medium mb-10 leading-relaxed">
               This will delete <span className="text-red-400 font-bold">EVERY</span> user from your Supabase Auth registry. This action is final and cannot be undone. You will be logged out immediately.
             </p>
             <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setShowConfirmWipe(false)}
                  className="py-5 bg-slate-800 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-slate-700 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => { setShowConfirmWipe(false); handleNuclearWipe(); }}
                  className="py-5 bg-red-600 text-white font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-red-500 transition-all shadow-xl shadow-red-600/20"
                >
                  Execute Wipe
                </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDatabaseSync;
