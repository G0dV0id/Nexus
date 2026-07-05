import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DollarSign, Plus, Edit, Trash2, X, Loader2, AlertCircle } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";
import Pagination from "../components/Pagination";
import { usePageTitle } from "../hooks/usePageTitle";

interface PricingOverride {
  id: number;
  seat_id: number;
  new_rate_per_minute: number;
  start_time: string;
  end_time?: string;
  description: string;
}

interface FieldErrors {
  seatId?: string;
  newRate?: string;
  startTime?: string;
  endTime?: string;
}

export default function PricingOverridesPage() {
  usePageTitle("Pricing");
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [seatId, setSeatId] = useState("");
  const [newRate, setNewRate] = useState(500);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PricingOverride | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const ITEMS_PER_PAGE = 10;

  const { data: overrides = [] } = useQuery<PricingOverride[]>({
    queryKey: ["pricing-overrides"],
    queryFn: () => apiClient.get("/pricing-overrides").then((r) => r.data),
  });

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!seatId.trim()) {
      next.seatId = "Seat ID is required";
    } else if (Number.isNaN(Number(seatId)) || Number(seatId) <= 0) {
      next.seatId = "Enter a valid seat ID";
    }
    if (newRate < 0) next.newRate = "Rate must be non-negative";
    if (!startTime) next.startTime = "Start time is required";
    else if (endTime && new Date(endTime) <= new Date(startTime)) {
      next.endTime = "End time must be after start time";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCreate = () => {
    setApiError(null);
    if (!validate()) return;
    create.mutate();
  };

  const create = useMutation({
    mutationFn: () =>
      apiClient.post("/pricing-overrides", {
        seat_id: Number(seatId),
        new_rate_per_minute: newRate,
        start_time: new Date(startTime).toISOString(),
        end_time: endTime ? new Date(endTime).toISOString() : null,
        description,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pricing-overrides"] });
      setShowForm(false);
      setEditing(null);
      resetForm();
      setApiError(null);
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to create pricing override");
    },
  });

  const update = useMutation({
    mutationFn: () =>
      apiClient.patch(`/pricing-overrides/${editing?.id}`, {
        seat_id: Number(seatId),
        new_rate_per_minute: newRate,
        start_time: new Date(startTime).toISOString(),
        end_time: endTime ? new Date(endTime).toISOString() : null,
        description,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pricing-overrides"] });
      setShowForm(false);
      setEditing(null);
      resetForm();
      setApiError(null);
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to update pricing override");
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/pricing-overrides/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pricing-overrides"] });
      setDeleting(null);
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to delete pricing override");
      setDeleting(null);
    },
  });

  const resetForm = () => {
    setSeatId("");
    setNewRate(500);
    setStartTime("");
    setEndTime("");
    setDescription("");
    setErrors({});
    setApiError(null);
  };

  const openEdit = (o: PricingOverride) => {
    setEditing(o);
    setSeatId(String(o.seat_id));
    setNewRate(o.new_rate_per_minute);
    setStartTime(new Date(o.start_time).toISOString().slice(0, 16));
    setEndTime(o.end_time ? new Date(o.end_time).toISOString().slice(0, 16) : "");
    setDescription(o.description || "");
    setShowForm(true);
  };

  const now = new Date();
  const isActive = (o: PricingOverride) => {
    const s = new Date(o.start_time);
    const e = o.end_time ? new Date(o.end_time) : null;
    return s <= now && (!e || e >= now);
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <DollarSign className="inline mr-2 text-rose-400" size={24} />
              Pricing Overrides
            </h1>
            <p className="text-slate-400 text-sm mt-1">Set temporary rate adjustments for specific seats</p>
          </div>
          <button onClick={() => { setEditing(null); resetForm(); setShowForm(true); }} className="flex items-center gap-2 px-4 py-2.5 bg-rose-500 hover:bg-rose-400 rounded-xl text-white font-medium transition">
            <Plus size={18} /> Add Override
          </button>
        </div>

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass-card p-6 w-full max-w-lg">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">{editing ? "Edit Override" : "New Pricing Override"}</h2>
                <button onClick={() => { setShowForm(false); setEditing(null); }} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 transition">
                  <X size={18} className="text-slate-400" />
                </button>
              </div>
              {apiError && (
                <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-2">
                  <AlertCircle size={16} /> {apiError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 mb-2">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Seat ID</label>
                  <input type="number" value={seatId} onChange={(e) => { setSeatId(e.target.value); setErrors(p => { const n = { ...p }; delete n.seatId; return n; }); }} placeholder="Seat ID" className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.seatId ? 'border-rose-500' : 'border-white/10'} text-white`} />
                  {errors.seatId && <p className="text-rose-400 text-xs mt-1">{errors.seatId}</p>}
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">New rate (cents/min)</label>
                  <input type="number" value={newRate} onChange={(e) => { setNewRate(Number(e.target.value)); setErrors(p => { const n = { ...p }; delete n.newRate; return n; }); }} placeholder="New rate (cents/min)" className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.newRate ? 'border-rose-500' : 'border-white/10'} text-white`} />
                  {errors.newRate && <p className="text-rose-400 text-xs mt-1">{errors.newRate}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-2">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Start time</label>
                  <input type="datetime-local" value={startTime} onChange={(e) => { setStartTime(e.target.value); setErrors(p => { const n = { ...p }; delete n.startTime; return n; }); }} className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.startTime ? 'border-rose-500' : 'border-white/10'} text-white`} />
                  {errors.startTime && <p className="text-rose-400 text-xs mt-1">{errors.startTime}</p>}
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">End time</label>
                  <input type="datetime-local" value={endTime} onChange={(e) => { setEndTime(e.target.value); setErrors(p => { const n = { ...p }; delete n.endTime; return n; }); }} className={`w-full p-3 rounded-xl bg-white/[0.05] ${errors.endTime ? 'border border-rose-500' : 'border border-white/10'} text-white`} />
                  {errors.endTime && <p className="text-rose-400 text-xs mt-1">{errors.endTime}</p>}
                </div>
              </div>
              <div className="mb-4">
                <label className="block text-sm text-slate-400 mb-1">Description</label>
                <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white" />
              </div>
              <div className="flex gap-3">
                <button onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 transition">Cancel</button>
                <button onClick={() => (editing ? update.mutate() : handleCreate())} disabled={create.isPending || update.isPending} className="flex-1 py-3 bg-rose-500 hover:bg-rose-400 rounded-xl text-white disabled:opacity-50 flex items-center justify-center gap-2">
                  {create.isPending || update.isPending ? <Loader2 size={18} className="animate-spin" /> : null}
                  {editing ? "Update" : "Create"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation */}
        {deleting != null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass-card p-6 w-full max-w-sm">
              <h3 className="text-lg font-bold text-white mb-2">Delete Override</h3>
              <p className="text-slate-400 text-sm mb-6">Are you sure you want to delete this pricing override? This cannot be undone.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleting(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 transition">Cancel</button>
                <button onClick={() => remove.mutate(deleting)} disabled={remove.isPending} className="flex-1 py-3 bg-rose-500 hover:bg-rose-400 rounded-xl text-white disabled:opacity-50 flex items-center justify-center gap-2">
                  {remove.isPending ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {overrides.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE).map((o) => (
            <div key={o.id} className={`glass-card p-5 relative group hover:scale-[1.01] transition-all duration-200 ${isActive(o) ? "border-l-4 border-amber-500" : ""}`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-white">Seat #{o.seat_id}</h3>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition">
                  <button onClick={() => openEdit(o)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 transition" title="Edit">
                    <Edit size={14} className="text-slate-400" />
                  </button>
                  <button onClick={() => setDeleting(o.id)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-rose-500/10 transition" title="Delete">
                    <Trash2 size={14} className="text-rose-400" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-slate-400 mb-2">{o.description || "No description"}</p>
              <div className="text-sm text-slate-400">Rate: {o.new_rate_per_minute}c/min</div>
              <div className="text-xs text-slate-500 mt-1">From: {new Date(o.start_time).toLocaleString()}</div>
            </div>
          ))}
          {overrides.length === 0 && (
            <div className="glass-card p-8 text-center text-slate-500 col-span-full">No pricing overrides yet.</div>
          )}
        </div>
        <Pagination
          currentPage={page}
          totalItems={overrides.length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>
    </Layout>
  );
}
