export const json = (data: unknown, status = 200, revision?: number) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...(revision !== undefined ? { ETag: `"${revision}"` } : {}),
    },
  });

/** The revision a catalog writer read, or the protocol response that refuses the write. */
export function expectedRevision(request: Request): number | Response {
  const match = request.headers.get("If-Match");
  if (!match) return json({ error: "precondition_required" }, 428);
  if (/^"(0|[1-9][0-9]*)"$/.test(match)) {
    const revision = Number(match.slice(1, -1));
    if (Number.isSafeInteger(revision)) return revision;
  }
  return json({ error: "invalid_precondition" }, 400);
}

export async function readBytes(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid_json");
  let total = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new Error("body_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
