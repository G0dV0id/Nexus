import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag, Plus, Check } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";

interface FnbOrderItem {
  name: string;
  quantity: number;
  unit_price: number;
}

interface Order {
  id: number;
  customer_id: number;
  seat_id?: number | null;
  items: FnbOrderItem[];
  total: number;
  status: string;
  payment_mode: string;
}

interface FieldErrors {
  name?: string;
  price?: string;
  customerId?: string;
  qty?: string;
}

export default function FnbOrdersPage() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [qty, setQty] = useState<number>(1);
  const [price, setPrice] = useState<number>(0);
  const [customerId, setCustomerId] = useState("");
  const [seatId, setSeatId] = useState("");
  const [payMode, setPayMode] = useState("cash");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [success, setSuccess] = useState(false);

  const { data: orders = [] } = useQuery<Order[]>({
    queryKey: ["fnb-orders"],
    queryFn: () => apiClient.get("/fnb-orders").then((r) => r.data),
  });

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!name.trim()) {
      next.name = "Item name is required";
    } else if (name.trim().length < 2) {
      next.name = "Item name must be at least 2 characters";
    }

    if (!customerId.trim()) {
      next.customerId = "Customer ID is required";
    } else if (Number.isNaN(Number(customerId)) || Number(customerId) <= 0) {
      next.customerId = "Enter a valid customer ID";
    }

    if (qty <= 0) next.qty = "Quantity must be at least 1";
    if (price < 0) next.price = "Price cannot be negative";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const reset = () => {
    setName("");
    setQty(1);
    setPrice(0);
    setCustomerId("");
    setSeatId("");
    setPayMode("cash");
    setErrors({});
  };

  const create = useMutation({
    mutationFn: () =>
      apiClient.post("/fnb-orders", {
        customer_id: Number(customerId),
        seat_id: seatId ? Number(seatId) : null,
        items: [{ name: name.trim(), quantity: qty, unit_price: price }],
        payment_mode: payMode,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fnb-orders"] });
      setShowForm(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      reset();
    },
    onError: (err: any) => {
      alert(err?.response?.data?.detail || "Failed to create order");
    },
  });

  const handleSubmit = () => {
    if (validate()) {
      create.mutate();
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <ShoppingBag className="inline mr-2 text-fuchsia-400" size={24} />
              F&amp;B Orders
            </h1>
            <p className="text-slate-400 text-sm mt-1">Manage food and beverage orders</p>
          </div>
          <button onClick={() => setShowForm(true)} className="flex items-center gap-2 px-4 py-2.5 bg-fuchsia-500 hover:bg-fuchsia-400 rounded-xl text-white font-medium transition">
            <Plus size={18} /> New Order
          </button>
        </div>

        {success && (
          <div className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-emerald-400">
            <Check size={18} /> Order created successfully
          </div>
        )}

        {showForm && (
          <div className="glass-card p-6 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">New F&amp;B Order</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <input
                  type="number"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  placeholder="Customer ID *"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.customerId ? "border-rose-500" : "border-white/10"} text-white`}
                />
                {errors.customerId && <p className="text-rose-400 text-xs mt-1">{errors.customerId}</p>}
              </div>
              <div>
                <input
                  type="number"
                  value={seatId}
                  onChange={(e) => setSeatId(e.target.value)}
                  placeholder="Seat ID (optional)"
                  className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white"
                />
              </div>
            </div>
            <div className="flex gap-2 mb-4">
              <div className="flex-1">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Item name *"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.name ? "border-rose-500" : "border-white/10"} text-white`}
                />
                {errors.name && <p className="text-rose-400 text-xs mt-1">{errors.name}</p>}
              </div>
              <div className="w-20">
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  placeholder="Qty"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.qty ? "border-rose-500" : "border-white/10"} text-white text-center`}
                />
                {errors.qty && <p className="text-rose-400 text-xs mt-1">{errors.qty}</p>}
              </div>
              <div className="w-28">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  placeholder="Price"
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.price ? "border-rose-500" : "border-white/10"} text-white text-center`}
                />
                {errors.price && <p className="text-rose-400 text-xs mt-1">{errors.price}</p>}
              </div>
            </div>
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value)}
              className="mb-4 p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white"
            >
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="membership">Membership</option>
            </select>
            <div className="text-xl font-bold text-emerald-400 mb-4">${(qty * price).toFixed(2)}</div>
            <div className="flex gap-3">
              <button onClick={() => { setShowForm(false); reset(); }} className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300">Cancel</button>
              <button onClick={handleSubmit} disabled={create.isPending} className="flex-1 py-3 bg-fuchsia-500 hover:bg-fuchsia-400 rounded-xl text-white disabled:opacity-50">Place Order</button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((o) => (
            <div key={o.id} className="glass-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-white">Order #{o.id}</h3>
                <span className={`status-badge text-xs ${o.status === "completed" ? "status-badge-free" : o.status === "pending" ? "status-badge-paused" : "status-badge-occupied"}`}>{o.status}</span>
              </div>
              <div className="text-sm text-slate-400 mb-2">Customer: #{o.customer_id} {o.seat_id ? <span>- Seat #{o.seat_id}</span> : null}</div>
              <div className="text-sm text-slate-400 mb-3">Payment: {o.payment_mode}</div>
              <div className="text-2xl font-bold text-emerald-400">${o.total.toFixed(2)}</div>
            </div>
          ))}
          {orders.length === 0 && <div className="glass-card p-8 text-center text-slate-500 col-span-full">No orders yet.</div>}
        </div>
      </div>
    </Layout>
  );
}
