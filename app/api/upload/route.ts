import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";
import { randomUUID } from "crypto";

// This route does ONLY step 1 of the pipeline: get the image safely
// into storage and create a bare receipts row. AI extraction gets
// wired in as step 2 — see keev-engineering-breakdown.md section 2.

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Basic validation — reject anything that isn't a reasonable image
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/heic"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "File too large" }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();

    // For this MVP step there's no auth yet, so we use a placeholder user_id.
    // Once auth is wired in, replace this with the real logged-in user's id.
    const userId = "demo-user";
    const fileExt = file.name.split(".").pop();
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

    // Bare receipt row — merchant/category/deadline all null for now.
    // Step 2 (AI extraction) fills these in.
    const { data: receipt, error: insertError } = await supabase
      .from("receipts")
      .insert({
        user_id: userId,
        image_url: publicUrlData.publicUrl,
      })
      .select()
      .single();

    if (insertError) {
      console.error(insertError);
      return NextResponse.json({ error: "Database insert failed" }, { status: 500 });
    }

    return NextResponse.json({ receipt });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}
