import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Armchair, Play, Pause, Power, Clock, ChevronLeft, RefreshCw,
} from "lucide-react";
import apiClient from "../api/client";
import { useDashboardSocket } from "../ws/useDashboardSocket";
import CheckoutModal from "../components/CheckoutModal";
import Layout from "../components/Layout";
import type { Seat } from "../types/seat";
import type { Session } from "../types/session";
import { usePageTitle } from "../hooks/usePageTitle";

function fmt(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h}h ${m}m ${sec}s`;
}

function computeElapsed(session: Session): number {
  if (!session?.start_time) return 0;
  const start = new Date(session.start_time).getTime();
  const now = Date.now();
  if (!start) return 0;
  const raw = Math.floor((now - start) / 1000);
  return Math.max(0, raw - (session.paused_seconds_total || 0));
}

interface Customer { id: number; name: string; }

export default function SeatDetailPage() {
  usePageTitle("Seat Detail");
  const seatId = Number(useParams().id);
  const nav = useNavigate();
  const qc = useQueryClient();
  const { timers } = useDashboardSocket();
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkout, setCheckout] = useState<{ d: number; c: number; sid: number } | null>(null);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: seats } = useQuery<Seat[]>({ queryKey: ["seats"], queryFn: () => apiClient.get("/seats").then(r => r.data) });
  const seat = seats?.find(s => s.id === seatId);

  const { data: sessions } = useQuery<Session[]>({
    queryKey: ["sess", seatId],
    queryFn: () => apiClient.get("/sessions", { params: { seat_id: seatId } }).then(r => r.data),
    refetchInterval: seat?.status === "free" ? false : 3000,
  });
  const session = sessions?.find(s => s.status !== "completed");
  const el = session ? (timers[session.seat_id] ?? computeElapsed(session)) : 0;

  const { data: customers } = useQuery<Customer[]>({
    queryKey: ["customers"],
    queryFn: () => apiClient.get("/customers").then(r => r.data),
    enabled: showCustomerPicker,
  });

  const start = useMutation({
    mutationFn: (cid: number) => apiClient.post("/sessions", { seat_id: seatId, customer_id: cid }),
    onSuccess: () => { closePicker(); qc.invalidateQueries({ queryKey: ["seats"] }); qc.invalidateQueries({ queryKey: ["sess", seatId] }); },
    onError: (err: any) => setError(err?.response?.data?.detail || "Failed to start session"),
  });

  const pause = useMutation({ mutationFn: () => apiClient.post(`/sessions/${session?.id}/pause`), onSuccess: () => refresh() });
  const resume = useMutation({ mutationFn: () => apiClient.post(`/sessions/${session?.id}/resume`), onSuccess: () => refresh() });
  const end = useMutation({
    mutationFn: () => apiClient.post(`/sessions/${session?.id}/checkout`),
    onSuccess: (res) => { setCheckout({ d: res.data.duration, c: res.data.cost, sid: session!.id }); setShowCheckout(true); refresh(); },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["seats"] }); qc.invalidateQueries({ queryKey: ["sess", seatId] }); };

  const closePicker = () => { setShowCustomerPicker(false); setSelectedCustomerId(""); setError(null); };
  const handleStart = () => { if (!selectedCustomerId) { setError("Please select a customer"); return; } start.mutate(Number(selectedCustomerId)); };

  if (!seat) return (
    <Layout>
      <div className="p-8 max-w-4xl mx-auto">
        <div className="glass-card p-8 animate-pulse">
          <div className="h-8 w-48 bg-white/5 rounded mb-4" />
          <div className="h-10 w-32 bg-white/5 rounded-full mb-8" />
          <div className="h-32 bg-white/5 rounded-xl mb-6" />
          <div className="h-24 bg-white/5 rounded-xl" />
        </div>
      </div>
    </Layout>
  );

  const statusConfig: Record<string, { label: string; badgeClass: string; dotClass: string }> = {
    free: { label: "Free", badgeClass: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20", dotClass: "bg-emerald-500" },
    occupied: { label: "Occupied", badgeClass: "bg-rose-500/10 text-rose-400 border border-rose-500/20", dotClass: "bg-rose-500" },
    paused: { label: "Paused", badgeClass: "bg-amber-500/10 text-amber-400 border border-amber-500/20", dotClass: "bg-amber-500" },
  };
  const stat = statusConfig[seat.status] || statusConfig.free;

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto">
        <button onClick={() => nav("/dashboard")} className="flex items-center gap-2 text-slate-400 hover:text-white transition mb-6 text-sm"><ChevronLeft size={18} /> Back to Dashboard</button>
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3"><Armchair className="text-amber-400" size={28} />{seat.name}</h1>
            <span className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${stat.badgeClass}`}><span className={`w-2 h-2 rounded-full ${stat.dotClass}`} />{stat.label}</span>
          </div>
        </div>

        {session && (
          <div className="glass-card p-8 mb-8 text-center">
            <Clock className="mx-auto mb-3 text-cyan-400" size={32} />
            <div className="text-5xl font-mono font-bold text-white tracking-wider">{fmt(el)}</div>
            <p className="text-slate-400 text-sm mt-2">Session in progress</p>
          </div>
        )}

        <div className="glass-card p-6 mb-6">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Session Controls</h3>
            <div className="flex flex-wrap gap-3">
              {seat.status === "free" && (
                <button onClick={() => setShowCustomerPicker(true)} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 rounded-xl text-white font-medium transition"><Play size={18} />Start Session</button>
              )}
              {seat.status === "occupied" && (
                <><button onClick={() => pause.mutate()} disabled={pause.isPending} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 rounded-xl text-white font-medium transition disabled:opacity-50"><Pause size={18} />Pause</button>
                <button onClick={() => end.mutate()} disabled={end.isPending} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-500 to-rose-600 rounded-xl text-white font-medium transition disabled:opacity-50"><Power size={18} />End Session</button></>
              )}
              {seat.status === "paused" && (
                <><button onClick={() => resume.mutate()} disabled={resume.isPending} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-xl text-white font-medium transition disabled:opacity-50"><RefreshCw size={18} />Resume</button>
                <button onClick={() => end.mutate()} disabled={end.isPending} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-rose-500 to-rose-600 rounded-xl text-white font-medium transition disabled:opacity-50"><Power size={18} />End Session</button></>
              )}
            </div>
            {error && <p className="text-rose-400 text-sm mt-3">{error}</p>}
        </div>

        {checkout && <CheckoutModal open={showCheckout} duration={checkout.d} cost={checkout.c} sessionId={checkout.sid} onClose={() => { setShowCheckout(false); nav('/dashboard'); }} />}
      </div>
      {showCustomerPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="glass-card p-6 w-full max-w-md">
            <h2 className="text-lg font-bold text-white mb-4">Select Customer</h2>
            <select value={selectedCustomerId} onChange={e => setSelectedCustomerId(e.target.value)} className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white mb-4">
              <option value="" className="bg-[#13182B]">-- Choose a customer --</option>
              {customers?.map(c => <option key={c.id} value={c.id} className="bg-[#13182B]">{c.name} (ID: {c.id})</option>)}
            </select>
            {error && <p className="text-rose-400 text-sm mb-3">{error}</p>}
            <div className="flex gap-3">
              <button onClick={closePicker} className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300">Cancel</button>
              <button onClick={handleStart} disabled={start.isPending} className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white disabled:opacity-50">Start</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
