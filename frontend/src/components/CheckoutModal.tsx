import { useState, useRef } from "react";
import { Printer, Check, Download } from "lucide-react";
import apiClient from "../api/client";

interface CheckoutModalProps {
  open: boolean;
  duration: number;
  cost: number;
  sessionId: number;
  onClose: () => void;
}

export default function CheckoutModal({
  open,
  duration,
  cost,
  sessionId,
  onClose,
}: CheckoutModalProps) {
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const downloadRef = useRef<HTMLAnchorElement>(null);

  if (!open) return null;

  const hours = Math.floor(duration / 3600);
  const minutes = Math.floor((duration % 3600) / 60);
  const seconds = duration % 60;
  const costDollars = (cost / 100).toFixed(2);

  const printReceipt = async () => {
    setReceiptError("");
    setReceiptLoading(true);
    try {
      const res = await apiClient.get(`/sessions/${sessionId}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      // Trigger download via hidden anchor
      if (downloadRef.current) {
        downloadRef.current.href = url;
        downloadRef.current.download = `receipt-session-${sessionId}.pdf`;
        downloadRef.current.click();
      }
    } catch {
      setReceiptError("Failed to download receipt");
    } finally {
      setReceiptLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="glass-card p-6 w-full max-w-md">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <Check className="text-emerald-400" size={20} />
          </div>
          <h2 className="text-xl font-bold text-white">Session Complete</h2>
        </div>
        <div className="space-y-3 text-slate-300 mb-6">
          <div className="flex justify-between">
            <span className="text-slate-400">Duration</span>
            <span className="font-mono text-white">
              {hours}h {minutes}m {seconds}s
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Total</span>
            <span className="text-3xl font-bold text-emerald-400">${costDollars}</span>
          </div>
        </div>
        {receiptError && <p className="text-rose-400 text-sm mb-4">{receiptError}</p>}
        <div className="flex gap-3">
          <button
            onClick={printReceipt}
            disabled={receiptLoading}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-400 hover:to-cyan-500 rounded-xl text-white font-medium transition disabled:opacity-50"
          >
            {receiptLoading ? (
              <Download size={18} className="animate-pulse" />
            ) : (
              <Printer size={18} />
            )}
            {receiptLoading ? "Downloading..." : "Print Receipt"}
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 font-medium transition"
          >
            Done
          </button>
        </div>
        {/* Hidden anchor for download */}
        <a ref={downloadRef} className="hidden" />
      </div>
    </div>
  );
}
