import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const rawKey = process.env.GROQ_API_KEY ?? "";
    const apiKey = rawKey.trim().replace(/^["']|["']$/g, "");

    if (!apiKey) {
      return NextResponse.json(
        { error: "GROQ_API_KEY is missing in .env.local" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const userPrompt = String(body.prompt ?? "").trim();
    if (userPrompt.length > 400) {
      return NextResponse.json(
        { error: "Prompt is too long. Please keep it under 400 characters." },
        { status: 400 }
      );
    }

    const systemInstruction = `You are a Principal System Architect.

STEP 1 — VALIDATE THE REQUEST:
Check if the user's input is genuinely about designing a software system, app, website, API, network, or backend traffic architecture.
If the input is a greeting, a person's name (like "hi nibha"), gibberish, or unrelated to software/system architecture, return ONLY:
{
  "isValid": false,
  "error": "Please enter a valid app or backend prompt (e.g. 'Zomato backend for 900 req/s').",
  "nodes": [],
  "edges": []
}

STEP 2 — IF VALID, DESIGN THE ARCHITECTURE:
Return ONLY a JSON object in this exact format:
{
  "isValid": true,
  "summary": "Short 1-sentence architectural explanation",
  "nodes": [
    { "id": "u1", "kind": "users", "name": "Users", "limit": 900, "x": 20, "y": 180 },
    { "id": "q1", "kind": "queue", "name": "Kafka Queue", "limit": 600, "x": 270, "y": 180 },
    { "id": "lb1", "kind": "balancer", "name": "Load Balancer", "limit": 1000, "x": 520, "y": 180 }
  ],
  "edges": [
    { "id": "e1", "source": "u1", "target": "q1" }
  ]
}

Strict Rules:
- "kind" MUST ONLY be one of: "users", "firewall", "queue", "balancer", "server", "cache", "database".
- Include "firewall" ("Edge WAF") when the user mentions security, DDoS, firewall, WAF, or rate limiting.
- Include "queue" ("Kafka Queue") when the user mentions queue, Kafka, SQS, async, burst, flash sale, or orders.
- Space each active layer cleanly left-to-right by 250px on the x-axis (e.g., x = 20, 270, 520, 770, 1020, 1270) so no boxes overlap. Put y=180 for single-node layers, and stack multiple servers vertically (e.g. y = 40, 180, 320).
- CRITICAL WIRING RULE: Connect sequentially left-to-right: users -> (firewall if present) -> (queue if present) -> balancer -> each server -> cache -> database. NEVER bypass queue or cache!
- Keep capacities realistic: unless the user asks for a broken/crashing system, set limits comfortably higher than expected load so the design stays healthy.
- For "users", limit = incoming req/s (integer).
- For "firewall", limit = max allowed req/s rate limit (integer).
- For "queue", limit = consumer drain rate req/s (integer).
- For "cache", limit = cache hit percentage between 50 and 95 (integer).
- For "server" and "database", limit = max capacity req/s (integer).
- Every edge "source" and "target" MUST match an existing node "id".`;

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      if (res.status === 429) {
        return NextResponse.json(
          { error: "AI is busy right now. Please wait 5 seconds and try again." },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: data?.error?.message || "Groq API error" },
        { status: res.status }
      );
    }

    const content = data?.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);

    if (
      parsed.isValid === false ||
      !Array.isArray(parsed.nodes) ||
      parsed.nodes.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            parsed.error ||
            "Please enter a valid app or backend prompt (e.g. 'Zomato backend for 900 req/s').",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(parsed);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "AI generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}