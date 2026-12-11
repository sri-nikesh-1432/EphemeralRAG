export interface TextChunk {
  id: number;
  text: string;
  charCount: number;
  tokenEstimate: number;
}

export interface EmbeddedChunk extends TextChunk {
  vector: number[];
  norm: number;
}

export interface RetrievedChunk {
  chunk: EmbeddedChunk;
  similarity: number;
}

export type LLMProvider = "local" | "openai" | "gemini";

export interface ChatTurnMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  retrieved?: { chunkId: number; similarity: number; preview: string }[];
  mode?: string;
}

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "is", "are", "was", "were", "be", "been", "being", "this",
  "that", "these", "those", "it", "its", "as", "from", "into", "about",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

export function chunkText(
  rawText: string,
  chunkSize = 260,
  overlap = 40
): TextChunk[] {
  const cleaned = rawText.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  const safeSize = Math.max(80, chunkSize);
  const safeOverlap = Math.min(Math.max(0, overlap), safeSize - 20);
  const chunks: TextChunk[] = [];

  let start = 0;
  let idx = 0;
  while (start < cleaned.length) {
    let end = Math.min(start + safeSize, cleaned.length);
    if (end < cleaned.length) {
      const lastSpace = cleaned.lastIndexOf(" ", end);
      if (lastSpace > start + safeSize * 0.5) {
        end = lastSpace;
      }
    }
    const slice = cleaned.slice(start, end).trim();
    if (slice) {
      chunks.push({
        id: idx++,
        text: slice,
        charCount: slice.length,
        tokenEstimate: Math.max(1, Math.ceil(slice.length / 4)),
      });
    }
    if (end >= cleaned.length) break;
    start = Math.max(end - safeOverlap, start + 1);
  }
  return chunks;
}

/**
 * Deterministic hashed feature projection into a fixed-dimension unit vector.
 * Produces real, inspectable floating-point embeddings in browser RAM.
 */
export function embedText(text: string, dims = 32): { vector: number[]; norm: number } {
  const vec = new Array<number>(dims).fill(0);
  const tokens = tokenize(text);
  for (const tok of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < tok.length; i++) {
      hash ^= tok.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const bucket = Math.abs(hash) % dims;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vec[bucket] += sign;
  }

  let sumSq = 0;
  for (const v of vec) sumSq += v * v;
  const norm = Math.sqrt(sumSq);
  if (norm > 0) {
    for (let i = 0; i < dims; i++) {
      vec[i] = Number((vec[i] / norm).toFixed(4));
    }
  }
  return { vector: vec, norm: Number(norm.toFixed(4)) };
}

export function embedChunks(chunks: TextChunk[], dims = 32): EmbeddedChunk[] {
  return chunks.map((c) => {
    const { vector, norm } = embedText(c.text, dims);
    return { ...c, vector, norm };
  });
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export function retrieveTopK(
  query: string,
  history: ChatTurnMessage[],
  chunks: EmbeddedChunk[],
  k = 3
): { queryVector: number[]; results: RetrievedChunk[] } {
  // Contextualize retrieval using the last user turn if present (just like a real RAG adapter)
  const recentUser = history.filter((m) => m.role === "user").slice(-1)[0];
  const retrievalText = recentUser ? `${recentUser.content} ${query}` : query;
  const { vector: queryVector } = embedText(retrievalText, 32);

  const scored = chunks
    .map((chunk) => ({
      chunk,
      similarity: Number(cosineSimilarity(queryVector, chunk.vector).toFixed(4)),
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);

  return { queryVector, results: scored };
}

export async function generateRAGResponse(params: {
  provider: LLMProvider;
  apiKey: string;
  query: string;
  history: ChatTurnMessage[];
  retrieved: RetrievedChunk[];
}): Promise<{ answer: string; mode: string }> {
  const { provider, apiKey, query, history, retrieved } = params;
  const contextBlock = retrieved
    .map(
      (r) =>
        `[Chunk #${r.chunk.id} | cosine=${r.similarity.toFixed(3)}]\n${r.chunk.text}`
    )
    .join("\n\n");

  const systemPrompt =
    "You are a helpful RAG assistant. Answer the user's question using ONLY the retrieved knowledge base chunks below and the conversation history. If the answer is not in the chunks, say so clearly.\n\n" +
    `RETRIEVED KNOWLEDGE BASE:\n${contextBlock}`;

  if (provider === "openai") {
    if (!apiKey.trim()) {
      throw new Error("Please enter an OpenAI API key or switch to Local Extractive mode.");
    }
    const messages = [
      { role: "system", content: systemPrompt },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: query },
    ];
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        temperature: 0.2,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `OpenAI API error (${res.status})`);
    }
    return {
      answer: data.choices?.[0]?.message?.content ?? "No response returned.",
      mode: "OpenAI (gpt-4o-mini)",
    };
  }

  if (provider === "gemini") {
    if (!apiKey.trim()) {
      throw new Error("Please enter a Gemini API key or switch to Local Extractive mode.");
    }
    const contents = [
      ...history.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: query }] },
    ];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
      apiKey.trim()
    )}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.2 },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
    }
    const text =
      data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text).join("") ||
      "No response returned.";
    return { answer: text, mode: "Gemini (gemini-2.0-flash)" };
  }

  // Local Extractive Mode (zero API key required)
  const top = retrieved[0];
  if (!top || retrieved.every((r) => r.similarity === 0)) {
    return {
      answer:
        `[Local Extractive Mode | ${history.length} prior messages in RAM] ` +
        `No strong vector match found in your uploaded document for "${query}". ` +
        (top ? `Closest chunk (#${top.chunk.id}): "${top.chunk.text}"` : ""),
      mode: "Local Extractive (No API Key)",
    };
  }
  const priorNote =
    history.length > 0
      ? ` (Contextualized with ${history.length} prior messages in this session's RAM.)`
      : "";
  return {
    answer: `Based on Chunk #${top.chunk.id} (similarity ${top.similarity.toFixed(
      3
    )}): "${top.chunk.text}"${priorNote}`,
    mode: "Local Extractive (No API Key)",
  };
}
