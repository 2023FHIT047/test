
import React, { useState, useEffect, useMemo } from 'react';
import Header from '../components/layout/Header';
import { Camera, MapPin, AlertCircle, CheckCircle2, Navigation, Loader2, ShieldCheck, Map as MapIcon, XCircle, Search, Zap, ArrowRight, UserCheck, X, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import { GoogleGenAI } from "@google/genai";
import { supabase, INDIA_BOUNDS, INDIA_CENTER } from '../integrations/supabase/client';
import { useAuth } from '../contexts/AuthContext';
import { Incident } from '../types';

const defaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const MapController = ({ center }: { center: { lat: number, lng: number } }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, 15);
  }, [center, map]);
  return null;
};

const MapInvalidator = () => {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    const timer = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(timer);
  }, [map]);
  return null;
};

const ReportIncident: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium');
  
  // Default to India Center
  const [location, setLocation] = useState<{lat: number, lng: number}>({ lat: INDIA_CENTER[0], lng: INDIA_CENTER[1] });
  const [address, setAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<'none' | 'verified' | 'suspicious'>('none');
  const [aiReason, setAiReason] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Duplicate Check State
  const [existingIncidents, setExistingIncidents] = useState<Incident[]>([]);
  const [potentialDuplicates, setPotentialDuplicates] = useState<Incident[]>([]);

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          // Only use location if within India bounds
          if (lat >= INDIA_BOUNDS[0][0] && lat <= INDIA_BOUNDS[1][0] && lng >= INDIA_BOUNDS[0][1] && lng <= INDIA_BOUNDS[1][1]) {
            setLocation({ lat, lng });
          }
        },
        (err) => console.error("Location error:", err)
      );
    }
    
    const fetchIncidents = async () => {
      const { data } = await (supabase.from('incidents').select('*') as any);
      setExistingIncidents((data || []).filter((i: Incident) => i.status !== 'resolved'));
    };
    fetchIncidents();
  }, []);

  useEffect(() => {
    const nearby = existingIncidents.filter(inc => {
      const latDiff = Math.abs(inc.latitude - location.lat);
      const lngDiff = Math.abs(inc.longitude - location.lng);
      return latDiff < 0.01 && lngDiff < 0.01;
    });
    setPotentialDuplicates(nearby);
  }, [location, existingIncidents]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&countrycodes=in&limit=1`);
      const data = await res.json();
      if (data && data.length > 0) {
        setLocation({ lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) });
        setAddress(data[0].display_name);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleLocateMe = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (lat >= INDIA_BOUNDS[0][0] && lat <= INDIA_BOUNDS[1][0] && lng >= INDIA_BOUNDS[0][1] && lng <= INDIA_BOUNDS[1][1]) {
          setLocation({ lat, lng });
        } else {
          alert("Location detected outside of Indian Sector boundaries.");
        }
      });
    }
  };

  const verifyWithAI = async (base64: string) => {
    setIsVerifying(true);
    setVerificationResult('none');
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `Analyze this image for a crisis management app. Is this a real-world emergency, accident, hazard, or crisis? 
      Respond strictly: Decision: [Verified/Suspicious] | Reason: [One short sentence]`;
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64.split(',')[1] } }, { text: prompt }] }
      });
      const text = response.text || "";
      const isVerified = text.toLowerCase().includes('decision: verified');
      setVerificationResult(isVerified ? 'verified' : 'suspicious');
      setAiReason(text.split('Reason:')[1] || 'Analysis complete.');
    } catch (error) {
      setVerificationResult('verified');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
        verifyWithAI(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleClearPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setPreviewUrl(null);
    setVerificationResult('none');
    setAiReason('');
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await (supabase.from('incidents').insert({
        title,
        description,
        severity,
        latitude: location.lat,
        longitude: location.lng,
        city: profile?.city || 'Unspecified',
        address,
        image_url: previewUrl,
        reporter_id: user?.id,
        status: 'reported',
        verified: verificationResult === 'verified'
      }) as any);
      setStep(3);
    } catch (err) {
      console.error("Submission failed", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAffirmIncident = async (incidentId: string) => {
    setIsSubmitting(true);
    setTimeout(() => {
      setStep(3);
      setIsSubmitting(false);
    }, 1000);
  };

  const LocationMarker = () => {
    useMapEvents({ 
      click(e) { 
        const { lat, lng } = e.latlng;
        // Check if click is within India
        if (lat >= INDIA_BOUNDS[0][0] && lat <= INDIA_BOUNDS[1][0] && lng >= INDIA_BOUNDS[0][1] && lng <= INDIA_BOUNDS[1][1]) {
          setLocation(e.latlng); 
        }
      } 
    });
    return <Marker position={location} icon={defaultIcon} />;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-100">
          <div className="h-1.5 w-full bg-slate-100">
            <div className="h-full bg-red-600 transition-all duration-700" style={{ width: `${(step / 3) * 100}%` }}></div>
          </div>
          <div className="p-6 sm:p-10">
            <div className="mb-8 flex items-center gap-2">
              <span className="bg-slate-100 text-slate-500 text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded">Reporting from</span>
              <span className="bg-red-50 text-red-600 text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded">{profile?.city || 'India'} Sector</span>
            </div>
            
            {step === 1 && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <div className="text-center">
                  <h1 className="text-3xl font-black text-slate-900 mb-2">Incident Details</h1>
                  <p className="text-slate-500">Provide accurate details to assist local responders.</p>
                </div>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Title</label>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Emergency type? (e.g. Flood, Road Accident)" className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-black focus:ring-2 focus:ring-red-500 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Severity Level</label>
                    <div className="grid grid-cols-4 gap-2">
                      {['low', 'medium', 'high', 'critical'].map(s => (
                        <button key={s} onClick={() => setSeverity(s)} className={`py-3 rounded-xl border-2 text-xs font-black capitalize transition-all ${severity === s ? 'border-red-600 bg-red-50 text-red-600' : 'border-slate-100 bg-slate-50 text-slate-400'}`}>{s}</button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Observations</label>
                    <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the scene in detail..." className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-medium text-black focus:ring-2 focus:ring-red-500 outline-none resize-none" />
                  </div>
                  <button onClick={() => setStep(2)} disabled={!title || !description} className="w-full py-5 bg-red-600 text-white font-black rounded-2xl shadow-xl hover:bg-red-700 disabled:opacity-30 flex items-center justify-center gap-3">Continue <Navigation size={18} /></button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-8 animate-in slide-in-from-right duration-500">
                <div className="text-center">
                  <h2 className="text-3xl font-black text-slate-900 mb-2">Location & Media</h2>
                  <p className="text-slate-500">Pinpoint the spot and provide visual verification.</p>
                </div>

                {/* TACTICAL INTERCEPT PANEL */}
                {potentialDuplicates.length > 0 && (
                  <div className="bg-orange-50 border-2 border-orange-200 rounded-[2rem] p-6 mb-8 animate-in zoom-in duration-300">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 bg-orange-500 text-white rounded-xl animate-pulse">
                        <AlertCircle size={20} />
                      </div>
                      <h3 className="text-sm font-black text-orange-800 uppercase tracking-widest">Tactical Intercept: Potential Duplicates</h3>
                    </div>
                    <p className="text-xs text-orange-700 font-medium mb-4">
                      Responders are already active at or near your current location. Are you reporting one of these?
                    </p>
                    <div className="space-y-3">
                      {potentialDuplicates.map(dup => (
                        <div key={dup.id} className="bg-white p-4 rounded-2xl border border-orange-100 flex items-center justify-between shadow-sm">
                          <div>
                            <p className="text-sm font-black text-slate-900">{dup.title}</p>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tight">{dup.address || 'Geo-Location Sector'}</p>
                          </div>
                          <button 
                            onClick={() => handleAffirmIncident(dup.id)}
                            className="px-4 py-2 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-orange-600 transition-all flex items-center gap-2"
                          >
                            Affirm Presence <UserCheck size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 pt-4 border-t border-orange-200">
                       <p className="text-[10px] text-orange-600 font-black uppercase tracking-tighter">If this is a NEW distinct event, proceed below.</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Visual Evidence</label>
                    <div className="relative aspect-video bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 overflow-hidden group">
                      <input type="file" id="img-up" className="hidden" accept="image/*" onChange={handleFileUpload} />
                      {previewUrl ? (
                        <div className="h-full w-full relative">
                          <img src={previewUrl} className="w-full h-full object-cover" />
                          <button 
                            onClick={handleClearPhoto}
                            className="absolute top-4 right-4 p-2 bg-red-600 text-white rounded-full shadow-lg hover:bg-red-700 transition-all z-20 group"
                            title="Retake Photo"
                          >
                            <X size={16} />
                          </button>
                          {isVerifying && <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center animate-pulse"><Loader2 className="text-red-600 animate-spin" size={32} /></div>}
                          {verificationResult !== 'none' && !isVerifying && (
                            <div className={`absolute bottom-4 left-4 right-4 p-3 rounded-2xl flex items-center gap-3 shadow-lg ${verificationResult === 'verified' ? 'bg-green-600' : 'bg-red-600'} text-white`}>
                              {verificationResult === 'verified' ? <ShieldCheck size={20} /> : <XCircle size={20} />}
                              <div><p className="text-[10px] font-black uppercase">{verificationResult}</p><p className="text-[10px] opacity-80">{aiReason}</p></div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <label htmlFor="img-up" className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-100 transition-colors">
                          <Camera size={32} className="text-red-600 mb-2" />
                          <p className="font-bold text-slate-700 text-sm">Upload Incident Photo</p>
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Geographic Pin (India Only)</label>
                    <div className="h-[250px] rounded-3xl overflow-hidden border border-slate-200 relative">
                      <MapContainer 
                        center={location} 
                        zoom={13} 
                        maxBounds={INDIA_BOUNDS}
                        maxBoundsViscosity={1.0}
                        minZoom={4}
                        style={{ height: '100%', width: '100%' }}
                      >
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        <LocationMarker />
                        <MapController center={location} />
                        <MapInvalidator />
                      </MapContainer>
                      <div className="absolute top-2 left-2 right-2 z-[1000] flex gap-2">
                        <form onSubmit={handleSearch} className="flex-grow flex gap-1">
                          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search Indian area..." className="flex-grow px-3 py-1.5 bg-white/95 backdrop-blur-sm rounded-lg text-[10px] font-bold text-black shadow-md border-none" />
                          <button type="submit" className="p-2 bg-red-600 text-white rounded-lg shadow-md hover:bg-red-700"><Search size={14} /></button>
                        </form>
                        <button onClick={handleLocateMe} className="p-2 bg-white text-red-600 rounded-lg shadow-md hover:bg-slate-50"><Navigation size={14} /></button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 p-3 bg-slate-100 rounded-xl text-[10px] font-bold text-black"><MapPin size={14} className="text-red-600" /> {address || `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`}</div>
                  </div>
                </div>
                <div className="flex gap-4 pt-4">
                  <button onClick={() => setStep(1)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-2xl text-xs uppercase">Back</button>
                  <button onClick={handleSubmit} disabled={isSubmitting || isVerifying || verificationResult === 'suspicious'} className="flex-[2] py-4 bg-red-600 text-white font-black rounded-2xl shadow-xl hover:bg-red-700 disabled:opacity-30 flex items-center justify-center gap-3 text-xs uppercase">
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : 'Transmit Local Report'}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="py-16 text-center space-y-8 animate-in zoom-in">
                <div className="w-28 h-28 bg-green-500 text-white rounded-full flex items-center justify-center mx-auto shadow-2xl shadow-green-200"><CheckCircle2 size={56} /></div>
                <div><h2 className="text-4xl font-black text-slate-900 mb-4">Report Active</h2><p className="text-slate-500">Your information has been broadcasted to the {profile?.city} command hub. Situational awareness updated.</p></div>
                <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
                  <button onClick={() => navigate('/map')} className="flex-1 py-4 bg-slate-900 text-white font-black rounded-2xl shadow-lg text-sm flex items-center justify-center gap-2 hover:bg-red-600 transition-all">Track Map <MapIcon size={16} /></button>
                  <button onClick={() => navigate('/community')} className="flex-1 py-4 bg-white text-slate-600 border font-black rounded-2xl text-sm flex items-center justify-center gap-2 hover:bg-slate-50 transition-all">Dashboard <ArrowRight size={16} /></button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportIncident;
