
import React, { useState, useEffect } from 'react';
import { Activity, Globe, Shield, Zap, TrendingUp, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

const SituationalAwareness: React.FC = () => {
  const [pulse, setPulse] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setPulse(p => (p + 1) % 100);
    }, 100);
    return () => clearInterval(interval);
  }, []);

  const sectors = [
    { city: 'Mumbai', level: 'Elevated', color: 'text-orange-500', bar: 75 },
    { city: 'Delhi', level: 'Critical', color: 'text-red-500', bar: 92 },
    { city: 'Bengaluru', level: 'Guarded', color: 'text-emerald-500', bar: 20 },
    { city: 'Chennai', level: 'Elevated', color: 'text-orange-500', bar: 60 },
  ];

  return (
    <div className="h-full flex flex-col bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden group">
      {/* Header Overlay */}
      <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center">
            <Shield size={16} />
          </div>
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em]">Strategic National Command Grid</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping"></span>
          <span className="text-[8px] font-black uppercase text-slate-400 tracking-widest">National Sync: Active</span>
        </div>
      </div>

      <div className="p-8 flex-grow grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Left: Sector Risk Matrix */}
        <div className="space-y-6">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <Globe size={12} /> Regional Threat Matrix
            </p>
          </div>
          
          <div className="space-y-4">
            {sectors.map((s) => (
              <div key={s.city} className="space-y-1.5">
                <div className="flex justify-between items-end">
                  <span className="text-[11px] font-black text-slate-900 uppercase tracking-tighter">{s.city}</span>
                  <span className={cn("text-[9px] font-black uppercase", s.color)}>{s.level}</span>
                </div>
                <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className={cn("h-full rounded-full transition-all duration-1000", s.color.replace('text', 'bg'))}
                    style={{ width: `${s.bar}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Operational Pulse & Metrics */}
        <div className="bg-slate-50 rounded-[2rem] p-6 border border-slate-100 relative overflow-hidden flex flex-col justify-between">
          <div className="relative z-10">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6">Network Health</p>
            
            {/* Visual Pulse Graph Simulation */}
            <div className="flex items-end gap-1 h-12 mb-6">
              {[...Array(12)].map((_, i) => (
                <div 
                  key={i} 
                  className="w-full bg-red-600/20 rounded-t-sm transition-all duration-300"
                  style={{ height: `${Math.random() * 100}%` }}
                ></div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-2xl font-black text-slate-900 tracking-tighter">1,204</p>
                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Responders</p>
              </div>
              <div>
                <p className="text-2xl font-black text-slate-900 tracking-tighter">98.2%</p>
                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Uptime</p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between relative z-10">
             <div className="flex items-center gap-2">
                <TrendingUp size={14} className="text-emerald-500" />
                <span className="text-[9px] font-black text-slate-900 uppercase">Load: Nominal</span>
             </div>
             <Zap size={14} className="text-orange-400 animate-pulse" />
          </div>
          
          {/* Subtle Scanning Background Effect */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none">
             <div className="w-full h-full bg-[linear-gradient(transparent_0%,rgba(0,0,0,1)_50%,transparent_100%)] bg-[length:100%_4px] animate-scan"></div>
          </div>
        </div>
      </div>

      {/* Footer Alert Bar */}
      <div className="px-8 py-3 bg-red-50 flex items-center gap-3 border-t border-red-100">
         <AlertTriangle size={14} className="text-red-600" />
         <p className="text-[9px] font-black text-red-900 uppercase tracking-tighter">National Signal Monitoring: Standing by for regional broadcast override...</p>
      </div>
    </div>
  );
};

export default SituationalAwareness;
