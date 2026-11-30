/** Read and parse a JSON request without buffering an unbounded body. */
export async function readJsonBody(request, maxBytes) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength) && Number(contentLength) > maxBytes) {
    return { ok: false, status: 413, code: "PAYLOAD_TOO_LARGE", message: `Request payload exceeds the maximum allowed limit of ${Math.ceil(maxBytes / 1024)}KB.` };
  }

  if (!request.body) {
    return { ok: false, status: 400, code: "MALFORMED_JSON", message: "A JSON request body is required." };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413, code: "PAYLOAD_TOO_LARGE", message: `Request payload exceeds the maximum allowed limit of ${Math.ceil(maxBytes / 1024)}KB.` };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, code: "INVALID_REQUEST_BODY", message: "Unable to read the request body." };
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }

  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400, code: "MALFORMED_JSON", message: "Malformed JSON syntax in request body." };
  }
}
