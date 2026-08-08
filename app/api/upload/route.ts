import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";
import { extractReceiptData } from "@/lib/claude";
import { randomUUID } from "crypto";

// Step 1 (upload/storage) + Step 2 (AI extraction) now both happen here.
// See keev-engineering-breakdown.md sections 1 and 2 for the design.

const mimeToExt: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

// Claude's vision API only accepts these types directly — HEIC (common
// on iPhone screenshots) isn't one of them. We still let HEIC uploads
// through so the user isn't blocked, we just skip extraction for them
// and leave the receipt flagged for manual entry. Converting HEIC to
// JPEG server-side is a reasonable v2 improvement, not needed for MVP.
const CLAUDE_SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "File too large" }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();

    const userId = "demo-user";
    const fileExt = mimeToExt[file.type] || "jpg";
    const filePath = `${userId}/${randomUUID()}.${fileExt}`;

    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadError } = await supabase.storage
      .from("receipts")
      .upload(filePath, arrayBuffer, { contentType: file.type });

    if (uploadError) {
      console.error(uploadError);
      return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }

    const { data: publicUrlData } = supabase.storage
      .from("receipts")
      .getPublicUrl(filePath);

    // --- AI extraction happens here, before we ever write the row ---
    // If it fails for any reason, we don't want that to break the
    // upload — the receipt still gets saved, just with blank fields
    // and a note that it needs manual review.
    let extracted: Awaited<ReturnType<typeof extractReceiptData>> | null = null;
    let extractionError: string | null = null;

    if (CLAUDE_SUPPORTED_TYPES.includes(file.type)) {
      try {
        const base64Image = Buffer.from(arrayBuffer).toString("base64");
        extracted = await extractReceiptData(
          base64Image,
          file.type as "image/jpeg" | "image/png" | "image/webp"
        );
      } catch (err) {
        console.error("Extraction failed:", err);
        extractionError = err instanceof Error ? err.message : "Unknown extraction error";
      }
    }

    const { data: receipt, error: insertError } = await supabase
      .from("receipts")
      .insert({
        user_id: userId,
        image_url: publicUrlData.publicUrl,
        merchant: extracted?.merchant ?? null,
        item_description: extracted?.item_description ?? null,
        purchase_date: extracted?.purchase_date ?? null,
        amount: extracted?.amount ?? null,
        category: extracted?.category ?? null,
        // deadline resolution (DB lookup, fallback search) is step 3 —
        // for now we only save a deadline if the receipt stated one
        deadline_date: extracted?.deadline_stated ? extracted?.deadline_date : null,
        deadline_source: extracted?.deadline_stated ? "stated" : null,
        confidence: extractionError ? "low" : extracted?.confidence ?? "low",
      })
      .select()
      .single();

    if (insertError) {
      console.error(insertError);
      return NextResponse.json({ error: "Database insert failed" }, { status: 500 });
    }

    return NextResponse.json({ receipt, extractionError });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}
