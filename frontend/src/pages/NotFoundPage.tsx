import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import { Home, AlertTriangle } from "lucide-react";

export default function NotFoundPage() {
  usePageTitle("Not Found");
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0B0E17] text-white">
      <div className="text-center">
        <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-6">
          <AlertTriangle className="text-amber-400" size={32} />
        </div>
        <h1 className="text-5xl font-bold text-white mb-4">404</h1>
        <p className="text-slate-400 text-lg mb-8">Page not found</p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 rounded-xl text-white font-medium transition"
        >
          <Home size={18} /> Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
