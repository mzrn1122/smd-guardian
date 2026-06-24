import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ModelInfo {
  name: string;
  supportedGenerationMethods?: string[];
}
interface ListResp {
  models?: ModelInfo[];
  error?: { message?: string };
}

/**
 * Diagnostic: lists the Gemini models THIS API key can actually use for
 * generateContent. Visit /api/ai/models to pick a valid GEMINI_MODEL.
 */
export async function GET(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "GEMINI_API_KEY not set in .env.local" }, { status: 500 });
  }

  // ?test=<model> -> fire one tiny request to check quota/availability.
  const test = new URL(req.url).searchParams.get("test");
  if (test) {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${test}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: "Say OK" }] }] }),
      },
    );
    const j = (await r.json()) as {
      error?: { message?: string };
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    return NextResponse.json({
      model: test,
      status: r.status,
      ok: r.ok,
      reply: j.candidates?.[0]?.content?.parts?.[0]?.text ?? null,
      error: j.error?.message ?? null,
    });
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`,
  );
  const data = (await res.json()) as ListResp;

  if (data.error) {
    return NextResponse.json({ error: data.error.message }, { status: 502 });
  }

  const usable = (data.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));

  return NextResponse.json({
    count: usable.length,
    generateContent_models: usable,
  });
}
