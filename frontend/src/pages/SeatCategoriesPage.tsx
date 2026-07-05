import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tags, Plus, Edit, Trash2, X, Loader2, AlertCircle } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";
import Pagination from "../components/Pagination";
import { usePageTitle } from "../hooks/usePageTitle";

interface SeatCategory {
  id: number;
  name: string;
  description: string;
  base_rate: number;
  rate_multiplier: number;
}

export default function SeatCategoriesPage() {
  usePageTitle("Categories");
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [baseRate, setBaseRate] = useState(500);
  const [rateMultiplier, setRateMultiplier] = useState(1.0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [editing, setEditing] = useState<SeatCategory | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const ITEMS_PER_PAGE = 10;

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
      setEditing(null);
      resetForm();
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to create category");
    },
  });

  const update = useMutation({
    mutationFn: () =>
      apiClient.patch(`/seat-categories/${editing?.id}`, {
        name,
        description,
        base_rate: baseRate,
        rate_multiplier: rateMultiplier,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["seat-categories"] });
      setShowForm(false);
      setEditing(null);
      resetForm();
      setApiError(null);
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to update category");
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/seat-categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["seat-categories"] });
      setDeleting(null);
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to delete category");
      setDeleting(null);
    },
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setBaseRate(500);
    setRateMultiplier(1.0);
    setErrors({});
  };

  const openEdit = (cat: SeatCategory) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description);
    setBaseRate(cat.base_rate);
    setRateMultiplier(cat.rate_multiplier);
    setShowForm(true);
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <Tags className="inline mr-2 text-emerald-400" size={24} />
              Seat Categories
            </h1>
            <p className="text-slate-400 text-sm mt-1">Manage seating areas, rates, and multipliers</p>
          </div>
          <button
            onClick={() => { setEditing(null); resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white font-medium transition"
          >
            <Plus size={18} /> Add Category
          </button>
        </div>

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass-card p-6 w-full max-w-lg">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">{editing ? "Edit Category" : "New Seat Category"}</h2>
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
                <button onClick={() => { setShowForm(false); setEditing(null); }} className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 transition">Cancel</button>
                <button onClick={() => (editing ? update.mutate() : handleCreate())} disabled={create.isPending || update.isPending} className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white disabled:opacity-50 flex items-center justify-center gap-2">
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
              <h3 className="text-lg font-bold text-white mb-2">Delete Category</h3>
              <p className="text-slate-400 text-sm mb-6">Are you sure you want to delete this category? This cannot be undone.</p>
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
          {categories.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE).map((c) => (
            <div key={c.id} className="glass-card p-5 relative group hover:scale-[1.01] transition-all duration-200">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/20 flex items-center justify-center">
                  <Tags size={20} className="text-emerald-400" />
                </div>
                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition">
                  <button onClick={() => openEdit(c)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 transition">
                    <Edit size={14} className="text-slate-400" />
                  </button>
                  <button onClick={() => setDeleting(c.id)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-rose-500/10 transition">
                    <Trash2 size={14} className="text-rose-400" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-white">{c.name}</h3>
              <p className="text-sm text-slate-400 mb-3">{c.description || "No description"}</p>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">{c.base_rate}c/min</span>
                <span className="text-emerald-400 font-mono">x{c.rate_multiplier}</span>
              </div>
            </div>
          ))}
          {categories.length === 0 && (
            <div className="glass-card p-8 text-center text-slate-500 col-span-full">No categories yet.</div>
          )}
        </div>
        <Pagination
          currentPage={page}
          totalItems={categories.length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>
    </Layout>
  );
}
