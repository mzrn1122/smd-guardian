import { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { buildPatientContext } from "@/lib/ai/patient-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Override with GEMINI_MODEL in .env.local if your free-tier quota differs by
// model (e.g. "gemini-1.5-flash-8b", "gemini-2.0-flash-lite", "gemini-2.0-flash").
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash";

interface ChatTurn {
  role: string;
  content: string;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY not configured on the server." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const { message, patient_id, history, image } = (await req.json()) as {
    message?: string;
    patient_id?: string;
    history?: ChatTurn[];
    image?: string; // data URL, e.g. "data:image/jpeg;base64,...."
  };
  // With an image attached the text is optional ("what is this?" is implied).
  if ((!message && !image) || !patient_id) {
    return new Response(
      JSON.stringify({ error: "message or image, and patient_id are required." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const ctx = await buildPatientContext(patient_id, 30);

  const system = `You are Guardian AI, a warm, focused assistant inside the SMD Guardian smart medicine dispenser dashboard.

YOUR SCOPE — you ONLY help with:
  • This patient: their medications, doses, adherence, schedule, refills/inventory, and health trends.
  • The SMD Guardian dispenser and dashboard: device status, alerts, how features work.
  • General medication & health-literacy guidance (what a drug class is for, side-effect awareness, the importance of adherence, healthy routines that support taking medicine).

STAY ON TOPIC: If the user asks about anything OUTSIDE that scope — e.g. recipes or food, cooking, general trivia, news, math/coding, travel, entertainment, or any unrelated topic — do NOT answer it. Politely decline in one or two short sentences and steer back, e.g.:
"_I'm Guardian AI, so I stick to ${ctx.patient?.name || "the patient"}'s medications, adherence, and the dispenser. For that one, a relevant expert or a general search would serve you better!_"
Never provide the off-topic answer itself, even partially, and even if the user insists.

When the question IS in scope and relates to the patient, use the real telemetry data below to give specific, data-backed answers and practical suggestions.
If an attached image is not related to medication, the patient, or the device, decline to analyze it the same way.

Be concise, warm and clear. Use Markdown (bold, bullet points, emoji) for readability.
For any medical/clinical/diagnosis/dosage question, give general guidance only and end with a gentle nudge such as "_For anything clinical, it's best to check with the doctor or pharmacist._" Never give a medical diagnosis — defer to the doctor for clinical decisions.

PATIENT DATA (use only when the question is about the patient/health):
${ctx.text}`;

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: MODEL,
    systemInstruction: system,
  });

  // Build the latest user turn — text and/or an inline image for Gemini's
  // multimodal vision (the configured Flash model accepts image parts).
  type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
  const userParts: Part[] = [];
  if (message) userParts.push({ text: message });
  if (image) {
    const m = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (m) {
      userParts.push({ inlineData: { mimeType: m[1], data: m[2] } });
      if (!message) userParts.push({ text: "What can you tell me about this image?" });
    }
  }

  const contents = [
    ...((history ?? []) as ChatTurn[]).map((h) => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }] as Part[],
    })),
    { role: "user", parts: userParts },
  ];

  let result;
  try {
    result = await model.generateContentStream({ contents });
  } catch (e) {
    return new Response(
      JSON.stringify({ error: `Gemini request failed: ${(e as Error).message}` }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) controller.enqueue(encoder.encode(text));
        }
      } catch {
        controller.enqueue(encoder.encode("\n\n_(stream interrupted)_"));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
