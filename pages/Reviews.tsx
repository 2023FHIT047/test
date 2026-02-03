import React, { useState } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/landing/Footer';
import { MessageSquareQuote, Star, User, ShieldCheck, Send, Loader2, Quote, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { GoogleGenAI } from "@google/genai";
import { cn } from '../lib/utils';
import { supabase } from '../integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface Review {
  id: string;
  full_name: string;
  role: string;
  content: string;
  rating: number;
  created_at: string;
  is_verified: boolean;
}

const Reviews: React.FC = () => {
  const { t } = useLanguage();
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Fetch Reviews from Supabase
  const { data: reviews = [], isLoading, isRefetching } = useQuery({
    queryKey: ['reviews'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Review[];
    }
  });

  // Post Review Mutation
  const mutation = useMutation({
    mutationFn: async (newReview: any) => {
      const { data, error } = await supabase.from('reviews').insert([newReview]);
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      setReviewText('');
      setAiAnalysis(null);
    }
  });

  const handleAnalyzeReview = async () => {
    if (reviewText.length < 10) return;
    setIsAnalyzing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Analyze this platform feedback and provide a 1-sentence institutional response as the National Command Deck. Review: "${reviewText}"`,
      });
      setAiAnalysis(response.text || null);
    } catch (e) {
      console.error(e);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim() || mutation.isPending) return;
    
    mutation.mutate({
      user_id: user?.id || null,
      full_name: profile?.full_name || 'Anonymous Responder',
      role: profile?.role ? profile.role.toUpperCase() : 'CITIZEN',
      content: reviewText,
      rating: rating,
      is_verified: !!user
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fcfcfc]">
      <Header />
      
      <main className="flex-grow">
        {/* Institutional Hero */}
        <section className="bg-[#002147] py-20 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10 pointer-events-none">
            <Quote size={400} className="absolute -right-20 -top-20 text-white" />
          </div>
          <div className="max-w-screen-2xl mx-auto px-4 sm:px-12 relative z-10">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-3 bg-white/10 backdrop-blur-md px-6 py-2 rounded-full border border-white/20 mb-6">
                <MessageSquareQuote size={16} className="text-yellow-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white">Public Testimony Hub</span>
              </div>
              <h2 className="text-4xl sm:text-6xl font-black text-white leading-tight uppercase tracking-tight">
                National Response <br />
                <span className="text-yellow-500">Voice & Feedback</span>
              </h2>
              <p className="text-lg text-slate-300 font-medium mt-6 leading-relaxed">
                Transparency and accountability are the foundations of disaster resilience. Explore stories from the field and share your experience with our national network.
              </p>
            </div>
          </div>
        </section>

        <div className="max-w-screen-2xl mx-auto px-4 sm:px-12 py-16 grid grid-cols-1 lg:grid-cols-12 gap-16">
          
          {/* Review Feed */}
          <div className="lg:col-span-7 space-y-10">
            <div className="flex items-center justify-between border-b border-slate-200 pb-6">
              <h3 className="text-2xl font-black text-[#002147] uppercase tracking-tight flex items-center gap-3">
                Recent Testimonials
                {(isLoading || isRefetching) && <RefreshCw size={18} className="animate-spin text-slate-400" />}
              </h3>
              <div className="flex items-center gap-2">
                <div className="flex text-yellow-500">
                  {[1,2,3,4,5].map(i => <Star key={i} size={14} fill="currentColor" />)}
                </div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">4.8 Global Rating</span>
              </div>
            </div>

            <div className="space-y-8">
              {isLoading ? (
                <div className="py-20 text-center">
                  <Loader2 size={40} className="animate-spin mx-auto text-slate-300" />
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest mt-4">Syncing Testimonials...</p>
                </div>
              ) : reviews.length > 0 ? (
                reviews.map((review) => (
                  <div key={review.id} className="bg-white p-8 border border-slate-200 shadow-sm relative group hover:border-[#002147] transition-all animate-in fade-in slide-in-from-bottom-2">
                    <div className="flex justify-between items-start mb-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-[#002147] border border-slate-200">
                          <User size={24} />
                        </div>
                        <div>
                          <h4 className="font-black text-slate-900 leading-tight">{review.full_name}</h4>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            {review.role} • {new Date(review.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      {review.is_verified && (
                        <div className="flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 rounded-full border border-green-100">
                          <ShieldCheck size={12} />
                          <span className="text-[8px] font-black uppercase tracking-widest leading-none">Verified Identity</span>
                        </div>
                      )}
                    </div>

                    <div className="flex text-yellow-500 mb-4">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} stroke="currentColor" />
                      ))}
                    </div>

                    <p className="text-slate-600 text-lg leading-relaxed italic font-medium">
                      "{review.content}"
                    </p>
                  </div>
                ))
              ) : (
                <div className="py-20 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl">
                   <p className="text-sm font-black text-slate-400 uppercase tracking-widest">No Feedback Transmitted Yet</p>
                </div>
              )}
            </div>
          </div>

          {/* Submission Form */}
          <div className="lg:col-span-5">
            <div className="sticky top-24">
              <div className="bg-[#002147] p-10 shadow-2xl relative overflow-hidden border-b-8 border-yellow-500">
                <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none rotate-12">
                  <MessageSquareQuote size={120} className="text-white" />
                </div>
                
                <h3 className="text-xl font-black text-white uppercase tracking-widest mb-2 flex items-center gap-3">
                  <Send size={20} className="text-yellow-500" /> Transmit Feedback
                </h3>
                <p className="text-blue-300 text-xs font-medium mb-10 leading-relaxed">
                  Your insights help us refine tactical operations and improve civilian safety protocols.
                </p>

                {mutation.isSuccess ? (
                  <div className="bg-emerald-600/20 border border-emerald-500/50 p-6 rounded-xl flex items-center gap-4 animate-in zoom-in">
                    <CheckCircle2 size={32} className="text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-sm font-black text-white uppercase tracking-widest">Feedback Recorded</p>
                      <p className="text-xs text-blue-100 mt-1">Thank you for contributing to the national knowledge hub.</p>
                      <button 
                        onClick={() => mutation.reset()} 
                        className="mt-4 text-[9px] font-black uppercase text-yellow-500 hover:text-white"
                      >
                        Submit Another
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-blue-300 uppercase tracking-widest">Satisfaction Level</label>
                      <div className="flex gap-3">
                        {[1, 2, 3, 4, 5].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setRating(num)}
                            className={cn(
                              "w-10 h-10 rounded-lg flex items-center justify-center transition-all border",
                              rating === num 
                                ? "bg-yellow-500 border-yellow-500 text-[#002147] shadow-lg shadow-yellow-500/20 scale-110" 
                                : "bg-white/5 border-white/10 text-white hover:bg-white/10"
                            )}
                          >
                            <Star size={18} fill={rating === num ? "currentColor" : "none"} />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-end mb-1">
                        <label className="text-[10px] font-black text-blue-300 uppercase tracking-widest">Your Experience</label>
                        {reviewText.length > 10 && (
                          <button 
                            type="button" 
                            onClick={handleAnalyzeReview}
                            disabled={isAnalyzing}
                            className="text-[9px] font-black uppercase text-yellow-500 hover:text-white transition-colors disabled:opacity-30"
                          >
                            {isAnalyzing ? 'Analyzing...' : 'AI Analyze Review'}
                          </button>
                        )}
                      </div>
                      <textarea
                        required
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        placeholder="Describe your interaction with the CrisisLink network..."
                        rows={5}
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-5 text-sm text-white placeholder:text-white/20 focus:ring-2 focus:ring-yellow-500 outline-none resize-none transition-all"
                      />
                    </div>

                    {aiAnalysis && (
                      <div className="p-4 bg-white/5 border-l-4 border-yellow-500 rounded-r-xl animate-in slide-in-from-top-2">
                         <p className="text-[8px] font-black uppercase text-yellow-500 mb-1 tracking-widest">Command Response Analysis</p>
                         <p className="text-[11px] text-blue-100 font-medium italic">"{aiAnalysis}"</p>
                      </div>
                    )}

                    <div className="bg-red-600/10 p-4 border border-red-600/20 rounded-xl flex items-start gap-3">
                       <AlertCircle size={14} className="text-red-500 shrink-0 mt-0.5" />
                       <p className="text-[9px] font-black uppercase text-red-500 tracking-tight leading-relaxed">
                         Reviews are monitored for authenticity. Fabricated reports may result in institutional blacklisting.
                       </p>
                    </div>

                    <button
                      disabled={mutation.isPending || !reviewText.trim()}
                      type="submit"
                      className="w-full py-5 bg-yellow-500 text-[#002147] font-black uppercase tracking-[0.3em] text-xs rounded shadow-2xl hover:bg-yellow-400 transition-all disabled:opacity-30 flex items-center justify-center gap-3"
                    >
                      {mutation.isPending ? <Loader2 size={18} className="animate-spin" /> : <>Transmit Review <Send size={16} /></>}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Reviews;