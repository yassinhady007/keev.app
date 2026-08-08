// lib/claude.ts
//
// This is the one function that does the actual "AI extraction."
// It sends an image + instructions to Claude's API and gets back
// structured JSON. Nothing more mysterious than that.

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

export interface ExtractedReceipt {
  merchant: string | null;
  item_description: string | null;
  purchase_date: string | null;
  amount: number | null;
  category: "clothes" | "electronics" | "home" | "other";
  deadline_stated: boolean;
  deadline_date: string | null;
  confidence: "high" | "medium" | "low";
}

/**
 * Sends an image (as base64) to Claude and returns the extracted
 * receipt data. Throws if the API call fails or the response can't
 * be parsed as valid JSON — callers should catch this and mark the
 * receipt for manual review rather than letting it crash.
 */
export async function extractReceiptData(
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
      // Haiku is the cheapest, fastest current model — plenty for
      // reading a receipt. Swap to "claude-sonnet-5" later if you
      // find accuracy isn't good enough on tricky receipts.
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

  // The model's reply text lives in data.content[0].text
  const rawText: string = data.content?.[0]?.text ?? "";

  // Defensive parsing: strip any stray markdown fences the model
  // might add even though we told it not to, then parse.
  const cleaned = rawText.replace(/```json\s*|```/g, "").trim();

  let parsed: ExtractedReceipt;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new Error(`Could not parse Claude's response as JSON: ${cleaned}`);
  }

  return parsed;
}
