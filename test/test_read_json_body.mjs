import { readJsonBody } from "../lib/readJsonBody.js";

const assert = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const valid = await readJsonBody(
  new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ ok: true }) }),
  1024
);
assert(valid.ok && valid.data.ok === true, "valid JSON body parses");

const malformed = await readJsonBody(
  new Request("http://localhost/api", { method: "POST", body: "{" }),
  1024
);
assert(!malformed.ok && malformed.status === 400, "malformed JSON returns HTTP 400");

const oversized = await readJsonBody(
  new Request("http://localhost/api", { method: "POST", body: "x".repeat(1025) }),
  1024
);
assert(!oversized.ok && oversized.status === 413, "oversized streamed body returns HTTP 413");

const oversizedHeader = await readJsonBody(
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-length": "2048" },
    body: "{}",
  }),
  1024
);
assert(!oversizedHeader.ok && oversizedHeader.status === 413, "oversized Content-Length is rejected before reading");
