import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const rawKey = process.env.GROQ_API_KEY ?? "";
    const apiKey = rawKey.trim().replace(/^["']|["']$/g, "");

    console.log("Groq Key -> Prefix:", apiKey.slice(0, 4), "| Length:", apiKey.length);

    if (!apiKey) {
      return NextResponse.json(
        { error: "GROQ_API_KEY is missing in .env.local" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const userPrompt = String(body.prompt ?? "").trim();
    if (!userPrompt) {
      return NextResponse.json(
        { error: "Please enter a prompt." },
        { status: 400 }
      );
    }

    const systemInstruction = `You are a Principal System Architect. Convert the user's request into a valid JSON object representing a left-to-right system architecture graph.

Return ONLY a JSON object in this exact format:
{
  "summary": "Short 1-sentence architectural explanation",
  "nodes": [
    { "id": "u1", "kind": "users", "name": "Users", "limit": 900, "x": 60, "y": 210 },
    { "id": "lb1", "kind": "balancer", "name": "Load Balancer", "limit": 1000, "x": 340, "y": 210 },
    { "id": "s1", "kind": "server", "name": "Server 1", "limit": 350, "x": 640, "y": 70 }
  ],
  "edges": [
    { "id": "e1", "source": "u1", "target": "lb1" }
  ]
}

Strict Rules:
- "kind" MUST ONLY be one of: "users", "balancer", "server", "cache", "database".
- Arrange nodes cleanly left-to-right so none overlap:
  - users: x=60, y=210
  - balancer: x=340, y=210
  - server(s): x=640, y spaced vertically (e.g. 70, 210, 350)
  - cache: x=940, y=210
  - database: x=1200, y=210
- For "users", limit = incoming req/s (integer).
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
          { role: "user", content: `Design architecture for: ${userPrompt}` },
        ],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Groq API error" },
        { status: res.status }
      );
    }

    const content = data?.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);
    return NextResponse.json(parsed);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "AI generation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}