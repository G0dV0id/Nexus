import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "../api/client";
import type { Customer } from "../types/customer";

export default function CustomersPage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const { data: customers } = useQuery({
    queryKey: ["customers", search],
    queryFn: () => apiClient.get("/customers", { params: { search } }).then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: () => apiClient.post("/customers", { name, phone }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["customers"] }); setName(""); setPhone(""); },
  });

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6">
      <button onClick={() => nav("/dashboard")} className="mb-4 text-cyan-400 hover:underline">← Dashboard</button>
      <h1 className="text-2xl font-bold mb-4">Customers</h1>
      <div className="bg-slate-800 p-4 rounded-lg mb-4">
        <h2 className="font-bold mb-2">New Customer</h2>
        <div className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="p-2 rounded bg-slate-700 flex-1" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="p-2 rounded bg-slate-700 flex-1" />
          <button onClick={() => create.mutate()} className="px-4 py-2 bg-cyan-600 rounded font-medium">Add</button>
        </div>
      </div>
      <div className="mb-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="p-2 rounded bg-slate-700 w-full" />
      </div>
      <div className="space-y-2">
        {customers?.map((c: Customer) => (
          <div key={c.id} className="bg-slate-800 p-4 rounded-lg flex justify-between items-center">
            <div>
              <div className="font-bold">{c.name}</div>
              <div className="text-sm text-slate-400">{c.phone}</div>
            </div>
            <div className="text-sm text-slate-400">{(c.total_hours / 3600).toFixed(1)} hrs</div>
          </div>
        ))}
      </div>
    </div>
  );
}
