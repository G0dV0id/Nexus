import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tags, Plus } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";

interface SeatCategory {
  id: number;
  name: string;
  description: string;
  base_rate: number;
  rate_multiplier: number;
}

export default function SeatCategoriesPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [baseRate, setBaseRate] = useState(500);
  const [rateMultiplier, setRateMultiplier] = useState(1.0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const { data: categories = [] } = useQuery<SeatCategory[]>({
    queryKey: ["seat-categories"],
    queryFn: () => apiClient.get("/seat-categories").then((r) => r.data),
  });

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    else if (name.trim().length < 2) next.name = "Name must be at least 2 characters";
    if (baseRate < 0) next.baseRate = "Base rate must be non-negative";
    if (rateMultiplier <= 0) next.rateMultiplier = "Rate multiplier must be greater than 0";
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
      apiClient.post("/seat-categories", {
        name,
        description,
        base_rate: baseRate,
        rate_multiplier: rateMultiplier,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["seat-categories"] });
      setShowForm(false);
      setName("");
      setDescription("");
      setBaseRate(500);
      setRateMultiplier(1.0);
      setErrors({});
      setApiError(null);
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to create category");
    },
  });

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <Tags className="inline mr-2 text-emerald-400" size={24} />
              Seat Categories
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Manage seating areas, rates, and multipliers
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white font-medium transition"
          >
            <Plus size={18} /> Add Category
          </button>
        </div>

        {showForm && (
          <div className="glass-card p-6 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">
              New Seat Category
            </h2>
            {apiError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
                {apiError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-2">
              <div>
                <input
                  value={name}
                  onChange={(e) => { setName(e.target.value); setErrors(p => { const n = { ...p }; delete n.name; return n; }); }}
                  placeholder="Name"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.name ? 'border-rose-500' : 'border-white/10'} text-white`}
                />
                {errors.name && <p className="text-rose-400 text-xs mt-1">{errors.name}</p>}
              </div>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description"
                className="p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <input
                  type="number"
                  value={baseRate}
                  onChange={(e) => { setBaseRate(Number(e.target.value)); setErrors(p => { const n = { ...p }; delete n.baseRate; return n; }); }}
                  placeholder="Base rate (cents/min)"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.baseRate ? 'border-rose-500' : 'border-white/10'} text-white`}
                />
                {errors.baseRate && <p className="text-rose-400 text-xs mt-1">{errors.baseRate}</p>}
              </div>
              <div>
                <input
                  type="number"
                  step="0.01"
                  value={rateMultiplier}
                  onChange={(e) => { setRateMultiplier(Number(e.target.value)); setErrors(p => { const n = { ...p }; delete n.rateMultiplier; return n; }); }}
                  placeholder="Rate multiplier"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.rateMultiplier ? 'border-rose-500' : 'border-white/10'} text-white`}
                />
                {errors.rateMultiplier && <p className="text-rose-400 text-xs mt-1">{errors.rateMultiplier}</p>}
              </div>
            </div>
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
                className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white disabled:opacity-50"
              >
                Create
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((c) => (
            <div key={c.id} className="glass-card p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/20 flex items-center justify-center">
                  <Tags size={20} className="text-emerald-400" />
                </div>
                <h3 className="text-lg font-bold text-white">{c.name}</h3>
              </div>
              <p className="text-sm text-slate-400 mb-3">
                {c.description || "No description"}
              </p>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">{c.base_rate}c/min</span>
                <span className="text-emerald-400 font-mono">x{c.rate_multiplier}</span>
              </div>
            </div>
          ))}
          {categories.length === 0 && (
            <div className="glass-card p-8 text-center text-slate-500 col-span-full">
              No categories yet.
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
