import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DollarSign, Plus } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";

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
}

export default function PricingOverridesPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [seatId, setSeatId] = useState("");
  const [newRate, setNewRate] = useState(500);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);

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
      next.startTime = "End time must be after start time";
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
      setSeatId("");
      setNewRate(500);
      setStartTime("");
      setEndTime("");
      setDescription("");
    },
  });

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
            <p className="text-slate-400 text-sm mt-1">
              Set temporary rate adjustments for specific seats
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-rose-500 hover:bg-rose-400 rounded-xl text-white font-medium transition"
          >
            <Plus size={18} /> Add Override
          </button>
        </div>

        {showForm && (
          <div className="glass-card p-6 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">
              New Pricing Override
            </h2>
            {apiError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
                {apiError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-2">
              <div>
                <input
                  type="number"
                  value={seatId}
                  onChange={(e) => { setSeatId(e.target.value); setErrors(p => { const n = { ...p }; delete n.seatId; return n; }); }}
                  placeholder="Seat ID"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.seatId ? 'border-rose-500' : 'border-white/10'} text-white`}
                />
                {errors.seatId && <p className="text-rose-400 text-xs mt-1">{errors.seatId}</p>}
              </div>
              <div>
                <input
                  type="number"
                  value={newRate}
                  onChange={(e) => { setNewRate(Number(e.target.value)); setErrors(p => { const n = { ...p }; delete n.newRate; return n; }); }}
                  placeholder="New rate (cents/min)"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.newRate ? 'border-rose-500' : 'border-white/10'} text-white`}
                />
                {errors.newRate && <p className="text-rose-400 text-xs mt-1">{errors.newRate}</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-2">
              <div>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => { setStartTime(e.target.value); setErrors(p => { const n = { ...p }; delete n.startTime; return n; }); }}
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.startTime ? 'border-rose-500' : 'border-white/10'} text-white`}
                />
                {errors.startTime && <p className="text-rose-400 text-xs mt-1">{errors.startTime}</p>}
              </div>
              <input
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white"
              />
            </div>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description"
              className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white mb-4"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowForm(false)}
                className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={create.isPending}
                className="flex-1 py-3 bg-rose-500 hover:bg-rose-400 rounded-xl text-white disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {overrides.map((o) => (
            <div
              key={o.id}
              className={`glass-card p-5 ${
                isActive(o) ? "border-l-4 border-amber-500" : ""}
              `}
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-white">
                  Seat #{o.seat_id}
                </h3>
                {isActive(o) ? (
                  <span className="status-badge status-badge-paused text-xs">
                    Active
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">Inactive</span>
                )}
              </div>
              <p className="text-sm text-slate-400 mb-2">
                {o.description || "No description"}
              </p>
              <div className="text-sm text-slate-400">
                Rate: {o.new_rate_per_minute}c/min
              </div>
              <div className="text-xs text-slate-500 mt-1">
                From: {new Date(o.start_time).toLocaleString()}
              </div>
            </div>
          ))}
          {overrides.length === 0 && (
            <div className="glass-card p-8 text-center text-slate-500 col-span-full">
              No pricing overrides yet.
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
