import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase";
import { randomUUID } from "crypto";

const mimeToExt: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

const CLAUDE_SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const EXTRACTION_PROMPT = `You are reading a purchase receipt or order confirmation image.

Extract the following information and return ONLY valid JSON — no other
text, no markdown code fences, nothing before or after the JSON object.

Return exactly this shape:
{
  "merchant": string,
  "item_description": string,
  "purchase_date": "YYYY-MM-DD" or null,
  "amount": number or null,
  "category": one of ["clothes", "electronics", "home", "other"],
  "deadline_stated": boolean,
  "deadline_date": "YYYY-MM-DD" or null,
  "confidence": "high" | "medium" | "low"
}

Rules:
- "deadline_stated" is true ONLY if a return/exchange deadline is
  explicitly printed on the receipt. Do not guess or calculate one.
- If any field is unclear or not visible in the image, use null for
  that field (or false for deadline_stated) rather than guessing.
- Set "confidence" to "low" if the image is blurry, cropped, or
  ambiguous in a way that makes you unsure of the extracted values.
- purchase_date and deadline_date must be in YYYY-MM-DD format.
- Return ONLY the JSON object. No explanation, no commentary.`;

interface ExtractedReceipt {
  merchant: string | null;
  item_description: string | null;
  purchase_date: string | null;
  amount: number | null;
  category: "clothes" | "electronics" | "home" | "other";
  deadline_stated: boolean;
  deadline_date: string | null;
  confidence: "high" | "medium" | "low";
}

async function extractReceiptData(
  base64Image: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp"
): Promise<ExtractedReceipt> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType,
                data: base64Image,
              },
            },
            {
              type: "text",
              text: EXTRACTION_PROMPT,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Claude API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const rawText: string = data.content?.[0]?.text ?? "";
  const cleaned = rawText.replace(/```json\s*|```/g, "").trim();

  let parsed: ExtractedReceipt;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`Could not parse Claude's response as JSON: ${cleaned}`);
  }

  return parsed;
}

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
    const MAX_SIZE = 10 * 1024 * 1024;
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

    let extracted: ExtractedReceipt | null = null;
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
