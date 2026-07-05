import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, Search, Plus, Phone, Ban } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";

interface Customer {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  total_playtime_hrs: number;
  total_spend: number;
  total_visits: number;
  membership_tier: string;
  banned: boolean;
  is_walk_in: boolean;
}

function validatePhone(phone: string): boolean {
  return /^[\d\s\-+()]+$/.test(phone) && phone.replace(/\D/g, "").length >= 7;
}

export default function CustomersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["customers", search],
    queryFn: () => apiClient.get("/customers", { params: { search } }).then((r) => r.data),
  });

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Name is required";
    else if (name.trim().length < 2) next.name = "Name must be at least 2 characters";

    if (phone && !validatePhone(phone)) {
      next.phone = "Enter a valid phone number (digits, +, -, spaces, parentheses)";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const create = useMutation({
    mutationFn: () => apiClient.post("/customers", { name: name.trim(), phone: phone.trim() || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      setName("");
      setPhone("");
      setShowForm(false);
      setErrors({});
    },
    onError: (err: any) => {
      alert(err?.response?.data?.detail || "Failed to create customer");
    },
  });

  const handleSubmit = () => {
    if (validate()) {
      create.mutate();
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier?.toLowerCase()) {
      case "platinum": return "bg-slate-300 text-slate-900";
      case "gold": return "bg-amber-400 text-amber-900";
      case "silver": return "bg-slate-400 text-slate-900";
      case "vip": return "bg-purple-400 text-purple-900";
      default: return "bg-amber-700 text-amber-100";
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <Users className="inline mr-2 text-cyan-400" size={24} />
              Customers
            </h1>
            <p className="text-slate-400 text-sm mt-1">Manage customer profiles and membership</p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 rounded-xl text-white font-medium transition"
          >
            <Plus size={18} /> New Customer
          </button>
        </div>

        {/* Search */}
        <div className="glass-card p-4 mb-6">
          <div className="flex items-center gap-3">
            <Search className="text-slate-400" size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or phone..."
              className="flex-1 bg-transparent text-white placeholder-slate-500 focus:outline-none"
            />
          </div>
        </div>

        {/* New Customer Form */}
        {showForm && (
          <div className="glass-card p-6 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">New Customer</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name *"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.name ? "border-rose-500" : "border-white/10"} text-white placeholder-slate-500`}
                />
                {errors.name && <p className="text-rose-400 text-xs mt-1">{errors.name}</p>}
              </div>
              <div>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.phone ? "border-rose-500" : "border-white/10"} text-white placeholder-slate-500`}
                />
                {errors.phone && <p className="text-rose-400 text-xs mt-1">{errors.phone}</p>}
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => { setShowForm(false); setName(""); setPhone(""); setErrors({}); }} className="px-6 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 transition">Cancel</button>
              <button onClick={handleSubmit} disabled={create.isPending} className="px-6 py-3 bg-cyan-500 hover:bg-cyan-400 rounded-xl text-white font-medium transition disabled:opacity-50">Add Customer</button>
            </div>
          </div>
        )}

        {/* Customer List */}
        <div className="space-y-3">
          {customers.map((c) => (
            <div key={c.id} className="glass-card p-5 flex items-center justify-between hover:bg-white/[0.03] transition">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500/20 to-amber-500/20 border border-cyan-500/20 flex items-center justify-center">
                  <span className="text-sm font-bold text-cyan-400">{c.name.charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <div className="font-bold text-white">{c.name}</div>
                  <div className="text-sm text-slate-400 flex items-center gap-2 mt-0.5">
                    {c.phone && <span className="flex items-center gap-1"><Phone size={12} />{c.phone}</span>}
                    {c.is_walk_in && <span className="px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-300 text-xs">Walk-in</span>}
                    {c.banned && <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 text-xs flex items-center gap-1"><Ban size={10} /> Banned</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right text-sm">
                  <div className="text-slate-400">{c.total_playtime_hrs.toFixed(1)} hrs played</div>
                  <div className="text-slate-500">{c.total_visits} visits</div>
                </div>
                <span className={`px-2 py-1 rounded-lg text-xs font-medium ${getTierColor(c.membership_tier)}`}>
                  {c.membership_tier}
                </span>
              </div>
            </div>
          ))}
          {customers.length === 0 && (
            <div className="glass-card p-8 text-center text-slate-500">
              <Users className="mx-auto mb-3 text-slate-600" size={32} />
              <p>No customers found.</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
