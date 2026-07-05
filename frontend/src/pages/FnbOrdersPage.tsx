import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ShoppingBag, Plus, Check, Trash2, Loader2, AlertCircle } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";
import Pagination from "../components/Pagination";
import { usePageTitle } from "../hooks/usePageTitle";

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

interface Customer {
  id: number;
  name: string;
}

interface FieldErrors {
  customerId?: string;
  items?: string;
}

function OrderItemForm({
  item,
  onChange,
  onRemove,
  canRemove,
}: {
  item: FnbOrderItem;
  onChange: (item: FnbOrderItem) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <div className="flex gap-2 items-start">
      <div className="flex-1">
        <input
          value={item.name}
          onChange={(e) => onChange({ ...item, name: e.target.value })}
          placeholder="Item name *"
          className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500"
        />
      </div>
      <div className="w-20">
        <input
          type="number"
          min={1}
          value={item.quantity}
          onChange={(e) => onChange({ ...item, quantity: Number(e.target.value) })}
          placeholder="Qty"
          className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white text-center"
        />
      </div>
      <div className="w-32">
        <input
          type="number"
          min={0}
          step="0.01"
          value={item.unit_price}
          onChange={(e) => onChange({ ...item, unit_price: Number(e.target.value) })}
          placeholder="Price"
          className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white text-center"
        />
      </div>
      <button
        onClick={onRemove}
        disabled={!canRemove}
        className="mt-1.5 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-rose-500/10 transition disabled:opacity-30 text-rose-400"
        title={canRemove ? "Remove item" : "Cannot remove last item"}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

export default function FnbOrdersPage() {
  usePageTitle("F&B Orders");
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [items, setItems] = useState<FnbOrderItem[]>([{ name: "", quantity: 1, unit_price: 0 }]);
  const [customerId, setCustomerId] = useState("");
  const [seatId, setSeatId] = useState("");
  const [payMode, setPayMode] = useState("cash");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [page, setPage] = useState(0);
  const ITEMS_PER_PAGE = 10;

  const { data: orders = [] } = useQuery<Order[]>({
    queryKey: ["fnb-orders"],
    queryFn: () => apiClient.get("/fnb-orders").then((r) => r.data),
  });

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["customers"],
    queryFn: () => apiClient.get("/customers").then((r) => r.data),
  });

  const total = items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!customerId || Number.isNaN(Number(customerId)) || Number(customerId) <= 0) {
      next.customerId = "Please select a customer";
    }
    const validItems = items.filter((i) => i.name.trim() && i.quantity > 0);
    if (validItems.length === 0) {
      next.items = "Add at least one item with a name and quantity";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const reset = () => {
    setItems([{ name: "", quantity: 1, unit_price: 0 }]);
    setCustomerId("");
    setSeatId("");
    setPayMode("cash");
    setErrors({});
    setApiError(null);
  };

  const create = useMutation({
    mutationFn: () =>
      apiClient.post("/fnb-orders", {
        customer_id: Number(customerId),
        seat_id: seatId ? Number(seatId) : null,
        items: items
          .filter((i) => i.name.trim() && i.quantity > 0)
          .map((i) => ({ name: i.name.trim(), quantity: i.quantity, unit_price: i.unit_price })),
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
      setApiError(err?.response?.data?.detail || "Failed to create order");
    },
  });

  const handleSubmit = () => {
    setApiError(null);
    if (!validate()) return;
    create.mutate();
  };

  const updateItem = (idx: number, newItem: FnbOrderItem) => {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = newItem;
      return next;
    });
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const addItem = () => {
    setItems((prev) => [...prev, { name: "", quantity: 1, unit_price: 0 }]);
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
          <button
            onClick={() => { setShowForm(true); reset(); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-fuchsia-500 hover:bg-fuchsia-400 rounded-xl text-white font-medium transition"
          >
            <Plus size={18} /> New Order
          </button>
        </div>

        {success && (
          <div className="mb-6 flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-emerald-400">
            <Check size={18} /> Order created successfully
          </div>
        )}

        {apiError && (
          <div className="mb-6 flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-rose-400 text-sm">
            <AlertCircle size={16} /> {apiError}
          </div>
        )}

        {showForm && (
          <div className="glass-card p-6 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">New F&amp;B Order</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Customer *</label>
                <select
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setErrors((p) => { const n = { ...p }; delete n.customerId; return n; });
                  }}
                  className={`w-full p-3 rounded-xl bg-white/[0.05] border ${errors.customerId ? 'border-rose-500' : 'border-white/10'} text-white`}
                >
                  <option value="" className="bg-[#13182B]">-- Select customer --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#13182B]">{c.name}</option>
                  ))}
                </select>
                {errors.customerId && <p className="text-rose-400 text-xs mt-1">{errors.customerId}</p>}
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Seat (optional)</label>
                <input
                  type="number"
                  value={seatId}
                  onChange={(e) => setSeatId(e.target.value)}
                  placeholder="Seat ID (optional)"
                  className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white"
                />
              </div>
            </div>

            {/* Items */}
            <div className="mb-4">
              <label className="block text-sm text-slate-400 mb-2">Items</label>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <OrderItemForm
                    key={idx}
                    item={item}
                    onChange={(newItem) => updateItem(idx, newItem)}
                    onRemove={() => removeItem(idx)}
                    canRemove={items.length > 1}
                  />
                ))}
              </div>
              {errors.items && <p className="text-rose-400 text-xs mt-2">{errors.items}</p>}
              <button
                onClick={addItem}
                className="mt-2 text-sm text-fuchsia-400 hover:text-fuchsia-300 transition flex items-center gap-1"
              >
                <Plus size={14} /> Add another item
              </button>
            </div>

            <div className="flex items-center gap-4 mb-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Payment</label>
                <select
                  value={payMode}
                  onChange={(e) => setPayMode(e.target.value)}
                  className="p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white"
                >
                  <option value="cash" className="bg-[#13182B]">Cash</option>
                  <option value="card" className="bg-[#13182B]">Card</option>
                  <option value="membership" className="bg-[#13182B]">Membership</option>
                </select>
              </div>
              <div className="flex-1 text-right">
                <label className="block text-sm text-slate-400 mb-1">Total</label>
                <div className="text-2xl font-bold text-emerald-400">${total.toFixed(2)}</div>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => { setShowForm(false); reset(); }} className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 transition">Cancel</button>
              <button onClick={handleSubmit} disabled={create.isPending} className="flex-1 py-3 bg-fuchsia-500 hover:bg-fuchsia-400 rounded-xl text-white disabled:opacity-50 flex items-center justify-center gap-2">
                {create.isPending ? <Loader2 size={18} className="animate-spin" /> : null}
                Place Order
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE).map((o) => (
            <div key={o.id} className="glass-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-bold text-white">Order #{o.id}</h3>
                <span className={`status-badge text-xs ${o.status === "completed" ? "status-badge-free" : o.status === "pending" ? "status-badge-paused" : "status-badge-occupied"}`}>{o.status}</span>
              </div>
              <div className="text-sm text-slate-400 mb-2">Customer: #{o.customer_id} {o.seat_id ? <span>- Seat #{o.seat_id}</span> : null}</div>
              <div className="text-sm text-slate-400 mb-3">Payment: {o.payment_mode}</div>
              <div className="text-2xl font-bold text-emerald-400">${o.total.toFixed(2)}</div>
              {o.items && o.items.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/5 space-y-1">
                  {o.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm text-slate-300">
                      <span>{item.name} x{item.quantity}</span>
                      <span className="text-slate-400">${(item.unit_price * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {orders.length === 0 && <div className="glass-card p-8 text-center text-slate-500 col-span-full">No orders yet.</div>}
        </div>
        <Pagination
          currentPage={page}
          totalItems={orders.length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>
    </Layout>
  );
}
