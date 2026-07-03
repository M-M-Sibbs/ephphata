import { NextResponse } from "next/server";

// Serverless replacement for the PHP `generate_next` action.
// The client sends the full SWOT inputs plus recommendations so far,
// and this route asks the model for ONE new recommendation.

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

type Body = {
  situation?: string;
  strengths?: string[];
  weaknesses?: string[];
  opportunities?: string[];
  threats?: string[];
  existing?: { quadrant: string; text: string }[];
};

const clean = (s: unknown) =>
  typeof s === "string" ? s.replace(/[\x00-\x1F\x7F]/g, "").trim() : "";

const cleanList = (a: unknown) =>
  Array.isArray(a) ? a.map(clean).filter(Boolean).slice(0, 20) : [];

export async function POST(req: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing OPENROUTER_API_KEY. Add it in Vercel → Settings → Environment Variables." },
      { status: 500 }
    );
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const situation = clean(body.situation);
  if (!situation) {
    return NextResponse.json({ error: "Situation is required." }, { status: 400 });
  }

  const existing = Array.isArray(body.existing)
    ? body.existing.map((r) => clean(r?.text)).filter(Boolean)
    : [];

  const system =
    "You are Ephphata, an expert strategic planner using SWOT logic for businesses and projects in Zimbabwe. " +
    "Goal: propose ONE concise, practical, actionable recommendation per call, labelled with the quadrant used (SO/ST/WO/WT). " +
    "Keep advice realistic for the local context (limited budgets, mobile-first customers, informal markets where relevant). " +
    "Rules: Return ONLY JSON in the exact schema {\"quadrant\":\"SO|ST|WO|WT\",\"recommendation\":\"...\"}. " +
    "No extra commentary. The recommendation must be NEW and must not duplicate any provided history. " +
    "Choose the most impactful next move based on the inputs.";

  const userPayload = {
    situation,
    strengths: cleanList(body.strengths),
    weaknesses: cleanList(body.weaknesses),
    opportunities: cleanList(body.opportunities),
    threats: cleanList(body.threats),
    existing_recommendations: existing,
  };

  const payload = {
    model: process.env.OPENROUTER_MODEL || "meta-llama/llama-4-scout",
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content:
          "Here are the SWOT inputs and prior recommendations. Suggest the NEXT best unique recommendation. " +
          'Return ONLY JSON matching {"quadrant":"SO|ST|WO|WT","recommendation":"..."}.\n' +
          JSON.stringify(userPayload, null, 2),
      },
    ],
    temperature: 0.7,
    max_tokens: 300,
  };

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.APP_URL || "https://ephphata.site",
        "X-Title": "Ephphata SWOT Planner",
      },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return NextResponse.json(
      { error: "Could not reach the AI service. Check your connection and try again." },
      { status: 502 }
    );
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return NextResponse.json(
      { error: `AI service error (HTTP ${res.status}). ${detail.slice(0, 200)}` },
      { status: 502 }
    );
  }

  const data = await res.json();
  const content: string = data?.choices?.[0]?.message?.content ?? "";

  // Parse the JSON the model returned (with a fallback substring extraction,
  // same strategy as the original PHP).
  let parsed: any = null;
  try {
    parsed = JSON.parse(content);
  } catch {
    const m = content.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        parsed = JSON.parse(m[0]);
      } catch {}
    }
  }

  if (!parsed?.recommendation || !parsed?.quadrant) {
    return NextResponse.json(
      { error: "The model gave an unexpected answer. Please try again." },
      { status: 502 }
    );
  }

  let quadrant = String(parsed.quadrant).toUpperCase().slice(0, 2);
  if (!["SO", "ST", "WO", "WT"].includes(quadrant)) quadrant = "SO";

  const text = clean(parsed.recommendation);

  // Duplicate guard (was done server-side in PHP sessions; here we compare
  // against the history the client sent).
  if (existing.some((t) => t.toLowerCase() === text.toLowerCase())) {
    return NextResponse.json(
      { error: "The model repeated a recommendation. Tap Generate again." },
      { status: 409 }
    );
  }

  return NextResponse.json({ quadrant, recommendation: text });
}
