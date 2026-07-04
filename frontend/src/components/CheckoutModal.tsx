import { useState } from "react";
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

  if (!open) return null;

  const minutes = Math.floor(duration / 60);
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
      window.open(url, "_blank");
    } catch {
      setReceiptError("Failed to download receipt");
    } finally {
      setReceiptLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-slate-800 rounded-lg p-6 w-full max-w-md border border-slate-700">
        <h2 className="text-xl font-bold text-white mb-4">Session Complete</h2>
        <div className="space-y-2 text-slate-300 mb-6">
          <p>Duration: {minutes}m {seconds}s</p>
          <p className="text-2xl font-bold text-green-400">${costDollars}</p>
        </div>
        {receiptError && (
          <p className="text-red-400 text-sm mb-4">{receiptError}</p>
        )}
        <div className="flex gap-3">
          <button
            onClick={printReceipt}
            disabled={receiptLoading}
            className="flex-1 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 rounded text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {receiptLoading ? "Loading…" : "Print Receipt"}
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-slate-600 hover:bg-slate-500 rounded text-white font-medium"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
