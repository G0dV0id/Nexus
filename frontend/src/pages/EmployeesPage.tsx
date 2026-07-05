import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, X, Briefcase, AlertCircle, Loader2 } from "lucide-react";
import apiClient from "../api/client";
import Layout from "../components/Layout";
import Pagination from "../components/Pagination";
import { usePageTitle } from "../hooks/usePageTitle";

interface Employee {
  id: number;
  name: string;
  employee_id: string;
  role: string;
  hourly_rate: number;
  phone?: string;
  active: boolean;
}

export default function EmployeesPage() {
  usePageTitle("Employees");
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const [form, setForm] = useState({
    name: "",
    employee_id: "",
    pin: "",
    role: "cashier",
    hourly_rate: 15,
    phone: "",
  });
  const [apiError, setApiError] = useState<string | null>(null);
  const [changePin, setChangePin] = useState(false);
  const [page, setPage] = useState(0);
  const ITEMS_PER_PAGE = 10;

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["employees"],
    queryFn: () => apiClient.get("/employees").then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: () =>
      apiClient.post("/employees", {
        name: form.name,
        employee_id: form.employee_id,
        pin: form.pin,
        role: form.role,
        hourly_rate: form.hourly_rate * 100,
        phone: form.phone,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      setShowForm(false);
      setApiError(null);
      resetForm();
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to create employee");
    },
  });

  const update = useMutation({
    mutationFn: () => {
      const payload: any = {
        name: form.name,
        role: form.role,
        hourly_rate: form.hourly_rate * 100,
        phone: form.phone,
      };
      if (changePin && form.pin) {
        payload.pin = form.pin;
      }
      return apiClient.patch(`/employees/${editing?.id}`, payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      setEditing(null);
      setShowForm(false);
      setApiError(null);
      resetForm();
    },
    onError: (err: any) => {
      setApiError(err?.response?.data?.detail || "Failed to update employee");
    },
  });

  const remove = useMutation({
    mutationFn: (id: number) => apiClient.delete(`/employees/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      setDeleting(null);
    },
    onError: (err: any) => {
      setDeleting(null);
      setApiError(err?.response?.data?.detail || "Failed to delete employee");
    },
  });

  function resetForm() {
    setForm({
      name: "",
      employee_id: "",
      pin: "",
      role: "cashier",
      hourly_rate: 15,
      phone: "",
    });
    setChangePin(false);
  }

  function openEdit(emp: Employee) {
    setEditing(emp);
    setForm({
      name: emp.name,
      employee_id: emp.employee_id,
      pin: "",
      role: emp.role,
      hourly_rate: emp.hourly_rate / 100,
      phone: emp.phone || "",
    });
    setChangePin(false);
    setShowForm(true);
  }

  return (
    <Layout>
      <div className="p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              <Briefcase className="inline mr-2 text-amber-400" size={24} />
              Employees
            </h1>
            <p className="text-slate-400 text-sm mt-1">Manage staff, roles, and access</p>
          </div>
          <button
            onClick={() => {
              setEditing(null);
              resetForm();
              setApiError(null);
              setShowForm(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 rounded-xl text-white font-medium transition-all duration-200 shadow-lg shadow-amber-500/20"
          >
            <Plus size={18} /> Add Employee
          </button>
        </div>

        {/* Inline API error */}
        {apiError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-2">
            <AlertCircle size={16} /> {apiError}
          </div>
        )}

        {/* Form Modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass-card p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto scrollbar-thin">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-white">
                  {editing ? "Edit Employee" : "New Employee"}
                </h2>
                <button
                  onClick={() => { setShowForm(false); setEditing(null); }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 transition"
                >
                  <X size={18} className="text-slate-400" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Name</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 transition"
                    placeholder="Full name"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Employee ID</label>
                    <input
                      value={form.employee_id}
                      onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                      className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 transition"
                      placeholder="e.g. EMP001"
                    />
                  </div>
                  {(!editing || changePin) && (
                    <div>
                      <label className="block text-sm text-slate-400 mb-1">PIN</label>
                      <input
                        type="password"
                        value={form.pin}
                        onChange={(e) => setForm({ ...form, pin: e.target.value })}
                        className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 transition"
                        placeholder="4-6 digits"
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Role</label>
                    <select
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 transition"
                    >
                      <option value="cashier" className="bg-[#13182B]">Cashier</option>
                      <option value="manager" className="bg-[#13182B]">Manager</option>
                      <option value="admin" className="bg-[#13182B]">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm text-slate-400 mb-1">Hourly Rate ($)</label>
                    <input
                      type="number"
                      value={form.hourly_rate || 0}
                      onChange={(e) => setForm({ ...form, hourly_rate: Number(e.target.value) })}
                      className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 transition"
                      placeholder="15.00"
                      step="0.01"
                    />
                  </div>
                </div>
                {editing && (
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="changePin"
                      checked={changePin}
                      onChange={(e) => { setChangePin(e.target.checked); if (!e.target.checked) setForm({...form, pin: ''}); }}
                      className="w-4 h-4 rounded bg-white/[0.05] border border-white/10 accent-amber-500"
                    />
                    <label htmlFor="changePin" className="text-sm text-slate-400 cursor-pointer select-none">Change PIN</label>
                  </div>
                )}
                <div>
                  <label className="block text-sm text-slate-400 mb-1">Phone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 transition"
                    placeholder="Phone number"
                  />
                </div>
                <button
                  onClick={() => (editing ? update.mutate() : create.mutate())}
                  disabled={create.isPending || update.isPending}
                  className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 rounded-xl text-white font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {create.isPending || update.isPending ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : null}
                  {editing ? "Update Employee" : "Create Employee"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation */}
        {deleting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="glass-card p-6 w-full max-w-sm">
              <h3 className="text-lg font-bold text-white mb-2">Delete Employee</h3>
              <p className="text-slate-400 text-sm mb-6">
                Are you sure you want to delete <strong>{deleting.name}</strong>? This cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleting(null)}
                  className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 transition"
                >
                  Cancel
                </button>
                <button
                  onClick={() => remove.mutate(deleting.id)}
                  disabled={remove.isPending}
                  className="flex-1 py-3 bg-rose-500 hover:bg-rose-400 rounded-xl text-white font-medium transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {remove.isPending ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Employee Grid */}
        <div className="z-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE).map((emp) => (
            <div key={emp.id} className="glass-card p-5 relative group hover:scale-[1.01] transition-all duration-200">
              <div className="flex items-start justify-between mb-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-cyan-500/20 border border-amber-500/15 flex items-center justify-center">
                  <Briefcase size={20} className="text-amber-400" />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openEdit(emp)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/5 transition opacity-0 group-hover:opacity-100"
                  >
                    <Edit size={14} className="text-slate-400" />
                  </button>
                  <button
                    onClick={() => setDeleting(emp)}
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-rose-500/10 transition opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={14} className="text-rose-400" />
                  </button>
                </div>
              </div>
              <h3 className="text-lg font-bold text-white">{emp.name}</h3>
              <p className="text-sm text-slate-400">{emp.employee_id}</p>
              <div className="flex items-center gap-2 mt-3">
                <span className={`status-badge text-xs ${
                  emp.role === "admin"
                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                    : emp.role === "manager"
                    ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                    : "bg-slate-500/10 text-slate-400 border border-slate-500/20"
                }`}>
                  {emp.role}
                </span>
                <span className="text-xs text-slate-500">${(emp.hourly_rate / 100).toFixed(2)}/hr</span>
              </div>
            </div>
          ))}
        </div>
        <Pagination
          currentPage={page}
          totalItems={employees.length}
          itemsPerPage={ITEMS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>
    </Layout>
  );
}
