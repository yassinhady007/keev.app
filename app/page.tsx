"use client";

import { useState } from "react";

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between gap-3 text-xs">
      <span className="text-teal/60">{label}</span>
      <span className="text-teal font-medium text-right">{value ?? "—"}</span>
    </div>
  );
}

type Receipt = {
  image_url: string;
  merchant: string | null;
  item_description: string | null;
  purchase_date: string | null;
  amount: number | null;
  category: string | null;
  deadline_date: string | null;
  deadline_source: string | null;
  confidence: string | null;
};

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleUpload() {
    if (!file) return;
    setStatus("uploading");
    setErrorMsg(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong");
        setStatus("error");
        return;
      }

      setReceipt(data.receipt);
      setExtractionError(data.extractionError ?? null);
      setStatus("done");
    } catch (err) {
      setErrorMsg("Network error — is the server running?");
      setStatus("error");
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      <h1 className="text-4xl font-extrabold text-teal mb-2">keev</h1>
      <p className="text-teal/70 mb-10">Keev what matters.</p>

      <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-sm border border-teal/10">
        <label className="block text-sm font-semibold text-teal mb-3">
          Upload a receipt screenshot
        </label>

        <input
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm mb-4"
        />

        <button
          onClick={handleUpload}
          disabled={!file || status === "uploading"}
          className="w-full bg-clay text-white font-semibold py-3 rounded-full disabled:opacity-40 transition"
        >
          {status === "uploading" ? "Uploading..." : "Upload"}
        </button>

        {status === "done" && receipt && (
          <div className="mt-4 text-sm text-teal space-y-3">
            <p className="font-semibold">Uploaded. Consider it Keeved.</p>

            <img
              src={receipt.image_url}
              alt="Uploaded receipt"
              className="rounded-lg border border-teal/10 max-h-48 object-contain w-full"
            />

            {extractionError && (
              <p className="text-amber-700 bg-amber-50 rounded-lg p-2 text-xs">
                Extraction didn't complete ({extractionError}). Receipt was
                still saved — you can fill details in manually later.
              </p>
            )}

            <div className="bg-sageLight rounded-lg p-3 space-y-1">
              <Row label="Merchant" value={receipt.merchant} />
              <Row label="Item" value={receipt.item_description} />
              <Row label="Date" value={receipt.purchase_date} />
              <Row label="Amount" value={receipt.amount ? `$${receipt.amount}` : null} />
              <Row label="Category" value={receipt.category} />
              <Row
                label="Deadline"
                value={
                  receipt.deadline_date
                    ? `${receipt.deadline_date} (${receipt.deadline_source})`
                    : "Not stated on receipt"
                }
              />
              <Row label="Confidence" value={receipt.confidence} />
            </div>
          </div>
        )}

        {status === "error" && (
          <p className="mt-4 text-sm text-red-600">{errorMsg}</p>
        )}
      </div>
    </main>
  );
}
