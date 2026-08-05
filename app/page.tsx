"use client";

import { useState } from "react";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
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

      setResultUrl(data.receipt.image_url);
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

        {status === "done" && resultUrl && (
          <div className="mt-4 text-sm text-teal">
            <p className="font-semibold mb-2">Uploaded. Consider it Keeved.</p>
            <img src={resultUrl} alt="Uploaded receipt" className="rounded-lg border border-teal/10" />
          </div>
        )}

        {status === "error" && (
          <p className="mt-4 text-sm text-red-600">{errorMsg}</p>
        )}
      </div>
    </main>
  );
}
