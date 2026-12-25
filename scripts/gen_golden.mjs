// Records hook outputs into test/golden.json for `new-api plugin test --fixture`.
// Usage: node scripts/gen_golden.mjs [repo]  (default: the current directory)
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const repo = resolve(process.argv[2] || ".");
const p = await import(pathToFileURL(repo + "/plugin.js").href);
const BASE = "https://ark.cn-beijing.volces.com";
const PREFIXED = BASE + "/api/alt";
const cases = [];
const drv = (requestBody, extra) => Object.assign({
  requestBody, requestHeaders: { "Content-Type": "application/json" }, model: requestBody.model, upstreamModel: requestBody.model,
  baseUrl: BASE, apiKey: "test-key", authHeader: "test-key", upstream: { kind: "vendor" }, config: {}, publicTaskId: "task_public",
}, extra || {});
function add(name, hook, args) {
  const result = p[hook](...JSON.parse(JSON.stringify(args)));
  cases.push({ name, hook, args, expected: JSON.parse(JSON.stringify(result === undefined ? null : result)) });
}
function addError(name, hook, args) {
  try {
    p[hook](...JSON.parse(JSON.stringify(args)));
  } catch (e) {
    cases.push({ name, hook, args, expectedError: e.message.slice(0, 60) });
    return;
  }
  throw new Error("expected an error: " + name);
}

// Text addresses
for (const path of ["/v1/chat/completions", "/v1/responses", "/v1/messages"]) {
  const req = { path, upstreamPath: "", model: "doubao-seed-2-1-lite-260915", stream: false, body: { model: "doubao-seed-2-1-lite-260915" }, headers: {} };
  add("default address " + path, "prepareRequest", [{ baseUrl: BASE, path, config: {} }, req]);
  add("prefixed address " + path, "prepareRequest", [{ baseUrl: PREFIXED, path, config: {} }, req]);
}
addError("no address for an unknown path", "prepareRequest", [{ baseUrl: PREFIXED, path: "/v1/rerank", config: {} }, { path: "/v1/rerank", upstreamPath: "", model: "m", stream: false, body: {}, headers: {} }]);

// Model list
const list = JSON.stringify({ object: "list", data: [
  { id: "doubao-seed-2-1-pro-260915", api_supported: { "chat/completions": true } },
  { id: "doubao-seed3d-2-0-260328", api_supported: { "contents/generations": true } },
] });
add("model list on the default address", "convertResponse", [{ baseUrl: BASE, path: "/v1/models", config: {}, state: null }, { status: 200, headers: {}, body: list }]);
add("model list on a prefixed address refetches from the prefix", "convertResponse", [{ baseUrl: PREFIXED, path: "/v1/models", config: {}, state: null }, { status: 404, headers: {}, body: "" }]);
add("model list from the prefix", "convertResponse", [{ baseUrl: PREFIXED, path: "/v1/models", config: {}, state: { kind: "models" } }, { status: 200, headers: {}, body: list }]);

// Embeddings
const EMB = "doubao-embedding-vision-251215";
const ectx = (state, base) => ({ baseUrl: base || BASE, path: "/v1/embeddings", config: {}, state: state || null });
add("embedding request", "convertRequest", [ectx(), { model: EMB, stream: false, body: { model: EMB, input: ["a", "b"], dimensions: 1024 } }]);
const est = p.convertRequest(ectx(null, PREFIXED), { model: EMB, stream: false, body: { model: EMB, input: ["a", "b"] } }).state;
add("embedding chain step", "convertResponse", [ectx(est, PREFIXED), { status: 200, headers: {}, body: JSON.stringify({ data: { embedding: [0.5] }, usage: { total_tokens: 2 } }) }]);
addError("embedding token arrays", "convertRequest", [ectx(), { model: EMB, stream: false, body: { model: EMB, input: [[1, 2]] } }]);

// Images
const img = { model: "doubao-seedream-5-5-261028", prompt: "a cat", size: "1K" };
add("seedream request on a prefixed channel goes to the host", "buildSubmitRequest", [drv(img, { baseUrl: PREFIXED })]);
add("seedream reservation", "extractUsage", [drv(img)]);
const imgReply = { model: img.model, created: 1, data: [{ url: "https://cdn.example/1.png", size: "1024x1024" }], usage: { generated_images: 1, input_images: 0 } };
add("seedream reply completes immediately", "parseSubmitResponse", [drv(img), { statusCode: 200, headers: {}, body: imgReply }]);
add("seedream settles per tier", "extractUsageOnComplete", [{ model: img.model, upstreamModel: img.model }, { status: "SUCCESS" }, imgReply]);
addError("seedream 5.5 rejects 4K", "buildSubmitRequest", [drv(Object.assign({}, img, { size: "4K" }))]);
const big = Object.assign({}, img, { size: "3840x2160" });
add("seedream 5.5 3840x2160 reservation", "extractUsage", [drv(big)]);
const bigReply = { model: img.model, created: 1, data: [{ url: "https://cdn.example/1.png", size: "3840x2160" }, { url: "https://cdn.example/2.png", size: "2048x2048" }, { url: "https://cdn.example/3.png", size: "1024x1024" }], usage: { generated_images: 3, input_images: 1 } };
add("seedream 5.5 settles three tiers", "extractUsageOnComplete", [{ model: img.model, upstreamModel: img.model }, { status: "SUCCESS" }, bigReply]);
addError("seedream 5.5 rejects above 8,294,400 pixels", "buildSubmitRequest", [drv(Object.assign({}, img, { size: "2881x2880" }))]);
addError("seedream 5.0 pro keeps 4,624,220 pixels", "buildSubmitRequest", [drv(Object.assign({}, img, { model: "doubao-seedream-5-0-pro-260628", size: "3840x2160" }))]);

// Video
const standard26 = { model: "doubao-seedance-2-6-261215", prompt: "a boat", resolution: "4k", seconds: "5" };
const flash26 = { model: "doubao-seedance-2-6-flash-261215", metadata: { resolution: "1080p", content: [{ type: "video_url", video_url: { url: "https://x/ref.mp4" }, role: "reference_video" }] } };
add("Seedance 2.6 4K reservation", "extractUsage", [drv(standard26)]);
add("Seedance 2.6 Flash automatic duration with video", "extractUsage", [drv(flash26)]);
add("Seedance 2.6 Flash metered usage", "extractUsageOnComplete", [{ model: flash26.model }, { status: "SUCCESS" }, { status: "succeeded", resolution: "1080p", content: { video_url: "https://cdn.example/v.mp4" }, usage: { completion_tokens: 437400 } }]);
addError("Seedance 2.6 rejects 480p", "extractUsage", [drv({ ...standard26, resolution: "480p" })]);
addError("Seedance 2.6 Flash rejects 4K", "extractUsage", [drv({ model: flash26.model, resolution: "4k" })]);
const vid = { model: "doubao-seedance-2-0-mini-260615", prompt: "a boat", seconds: "4", images: ["https://x/a.png"], metadata: { resolution: "480p" } };
add("seedance request on a prefixed channel goes to the host", "buildSubmitRequest", [drv(vid, { baseUrl: PREFIXED })]);
add("seedance reservation", "extractUsage", [drv(vid)]);
addError("seedance mini rejects 1080p", "buildSubmitRequest", [drv(Object.assign({}, vid, { metadata: { resolution: "1080p" } }))]);
add("seedance submit reply", "parseSubmitResponse", [drv(vid), { statusCode: 200, headers: {}, body: { id: "cgt-1" } }]);
const q = { taskId: "cgt-1", baseUrl: BASE, apiKey: "test-key", model: vid.model, upstreamModel: vid.model, upstream: { kind: "vendor" } };
add("seedance query", "buildQueryRequest", [q]);
const done = { id: "cgt-1", status: "succeeded", content: { video_url: "https://cdn.example/v.mp4", resolution: "480p" }, usage: { completion_tokens: 40500, total_tokens: 40500 } };
add("seedance running", "parseTaskResult", [q, { id: "cgt-1", status: "running" }, { status: 200, headers: {} }]);
add("seedance succeeded", "parseTaskResult", [q, done, { status: 200, headers: {} }]);
add("seedance settles on completion tokens", "extractUsageOnComplete", [q, { status: "SUCCESS" }, done]);
const incomplete = { ...done, usage: { completion_tokens: true, total_tokens: 0 } };
addError("seedance retries malformed usage", "parseTaskResult", [q, incomplete]);
addError("seedance retries missing usage", "parseTaskResult", [q, { id: done.id, status: "succeeded", content: done.content }]);
add("seedance recovers with total tokens", "parseTaskResult", [q, { ...done, usage: { total_tokens: 40500 } }]);
add("seedance falls back to metered total", "extractUsageOnComplete", [q, { status: "SUCCESS" }, { ...done, usage: { completion_tokens: [1], total_tokens: 40500 } }]);
add("seedance 2.0 portrait 480p", "extractUsage", [drv({ ...vid, ratio: "9:16", seconds: "5" })]);
add("seedance same area is not a preset", "extractUsage", [drv({ model: standard26.model, prompt: "sea", size: "1920x480", seconds: "5" })]);
const queried26 = { model: standard26.model, taskId: "cgt-2", state: { resolution: "720p", maxSeconds: 5 } };
const receipt26 = { id: queried26.taskId, status: "succeeded", resolution: "720p", content: { video_url: "https://cdn.example/v.mp4", resolution: "1080p" }, usage: { completion_tokens: 108900 } };
add("seedance stores bounds for automatic video input", "parseSubmitResponse", [drv(flash26), { body: { id: "cgt-2" } }]);
add("seedance top-level resolution takes precedence", "extractUsageOnComplete", [queried26, { status: "SUCCESS" }, receipt26]);
addError("seedance retries missing video", "parseTaskResult", [queried26, { ...receipt26, content: {} }]);
addError("seedance retries invalid resolution type", "parseTaskResult", [queried26, { ...receipt26, resolution: ["720p"] }]);
addError("seedance retries mismatched submitted tier", "parseTaskResult", [queried26, { ...receipt26, resolution: "1080p" }]);
addError("seedance rejects usage beyond the submitted duration", "parseTaskResult", [queried26, { ...receipt26, usage: { completion_tokens: 200000 } }]);
addError("seedance rejects impossible legacy 720p usage", "parseTaskResult", [{ model: standard26.model }, { ...receipt26, usage: { total_tokens: 20000000 } }]);
addError("seedance retries another task's success", "parseTaskResult", [queried26, { ...receipt26, id: "cgt-other" }]);
addError("seedance retries another task's failure", "parseTaskResult", [queried26, { id: "cgt-other", status: "failed" }]);
addError("seedance cannot refund an unidentified task", "parseTaskResult", [queried26, { status: "cancelled" }]);
add("seedance refuses another task's usage", "extractUsageOnComplete", [queried26, { status: "SUCCESS" }, done]);
const conflict = { ...receipt26, usage: { completion_tokens: 1, total_tokens: 108000 } };
addError("seedance retries conflicting metered counters", "parseTaskResult", [queried26, conflict]);
add("seedance cannot bill conflicting counters", "extractUsageOnComplete", [queried26, { status: "SUCCESS" }, conflict]);
const mixed = drv({ model: standard26.model, seconds: "5", ratio: "4:3", vendorBody: { model: standard26.model, duration: 10, content: [{ type: "text", text: "sea" }] } });
add("seedance generic wire time comes from the vendor body", "buildSubmitRequest", [mixed]);
add("seedance generic reservation uses the wire time and ratio", "extractUsage", [mixed]);
add("seedance generic receipt bounds use the wire time", "parseSubmitResponse", [mixed, { body: { id: "cgt-2" } }]);
const oldQuery = { model: "doubao-seedance-2-5-260628", taskId: done.id, state: null };
const noTier = { ...done, content: { video_url: done.content.video_url } };
add("seedance upgraded job completes without a reported tier", "parseTaskResult", [oldQuery, noTier]);
add("seedance upgraded job keeps the original billing tier", "extractUsageOnComplete", [oldQuery, { status: "SUCCESS" }, noTier]);
addError("seedance missing legacy tier still bounds token usage", "parseTaskResult", [oldQuery, { ...noTier, usage: { total_tokens: 20000000 } }]);
addError("seedance legacy tier cannot be explicitly invalid", "parseTaskResult", [oldQuery, { ...noTier, resolution: null }]);
const oldRunning = { id: done.id, status: "running", resolution: "720p" };
const oldWithTier = { ...oldQuery, data: oldRunning };
const excessive = { ...noTier, duration: 5, usage: { completion_tokens: 2000000, total_tokens: 2000000 } };
add("seedance old task remembers the last identified tier", "parseTaskResult", [oldWithTier, { status: "running" }]);
addError("seedance old task missing a tier cannot assume 4K", "parseTaskResult", [oldQuery, excessive]);
addError("seedance old task uses the last confirmed tier", "parseTaskResult", [oldWithTier, excessive]);
add("seedance old task cannot charge unsupported usage", "extractUsageOnComplete", [oldWithTier, {}, excessive]);
const referenceQuery = { ...queried26, state: { resolution: "720p", maxSeconds: 35 } };
const referenceReceipt = { ...receipt26, duration: 5, usage: { completion_tokens: 900000, total_tokens: 194400 } };
add("seedance reference fallback settles the valid total", "extractUsageOnComplete", [referenceQuery, {}, referenceReceipt]);
add("seedance downstream gateway independently checks reference usage", "parseTaskResult", [{ ...referenceQuery, upstream: { kind: "new_api" } }, referenceReceipt]);
add("seedance recovered receipt", "parseTaskResult", [queried26, receipt26]);
add("seedance artifacts", "listArtifacts", [{ status: "SUCCESS", model: vid.model, upstreamModel: vid.model, data: done }]);
add("seedance download", "buildContentRequest", [{ artifactKey: "video", baseUrl: BASE, apiKey: "k", model: vid.model, data: done, clientRequest: { method: "GET" }, upstream: { kind: "vendor" } }]);

// Another New API gateway
const GW = "http://middle.example:3000";
const gw = (body) => drv(body, { baseUrl: GW, apiKey: "sk-gw", authHeader: "Bearer sk-gw", upstream: { kind: "new_api" } });
add("new_api: image request", "buildSubmitRequest", [gw(img)]);
add("new_api: video request", "buildSubmitRequest", [gw(vid)]);
add("new_api: video query", "buildQueryRequest", [Object.assign({}, q, { baseUrl: GW, apiKey: "sk-gw", upstream: { kind: "new_api" }, taskId: "task_mid" })]);
add("new_api: video download", "buildContentRequest", [{ artifactKey: "video", upstreamTaskId: "task_mid", baseUrl: GW, apiKey: "sk-gw", data: done, clientRequest: { method: "GET" }, upstream: { kind: "new_api" } }]);

// Upstream type: OpenAI-compatible relay
const RELAY = "https://relay.example.com/openai";
const RC = { upstreamType: "openai" };
const relay = (body, extra) => drv(body, Object.assign({ baseUrl: RELAY, config: RC }, extra || {}));
for (const path of ["/v1/chat/completions", "/v1/responses", "/v1/messages"]) {
  const req = { path, upstreamPath: "", model: "doubao-seed-2-1-lite-260915", stream: false, body: { model: "doubao-seed-2-1-lite-260915" }, headers: {} };
  add("relay address " + path, "prepareRequest", [{ baseUrl: RELAY, path, config: RC }, req]);
}
add("relay embedding request", "convertRequest", [{ baseUrl: RELAY, path: "/v1/embeddings", config: RC, state: null }, { model: EMB, stream: false, body: { model: EMB, input: ["a", "b"] } }]);
add("relay embedding reply", "convertResponse", [{ baseUrl: RELAY, path: "/v1/embeddings", config: RC, state: { kind: "relay" } }, { status: 200, headers: {}, body: JSON.stringify({ object: "list", data: [{ object: "embedding", index: 0, embedding: [0.1] }], usage: { prompt_tokens: 3, total_tokens: 3 } }) }]);
add("relay model list refetches from /v1/models", "convertResponse", [{ baseUrl: RELAY, path: "/v1/models", config: RC, state: null }, { status: 404, headers: {}, body: "" }]);
add("relay model list as it is", "convertResponse", [{ baseUrl: RELAY, path: "/v1/models", config: RC, state: { kind: "models" } }, { status: 200, headers: {}, body: JSON.stringify({ object: "list", data: [{ id: "gpt-x" }, { id: "doubao-seedance-2-0-260128" }] }) }]);
const rimg = { model: "doubao-seedream-5-0-flash-260915", prompt: "a cat", size: "1K" };
add("relay image request", "buildSubmitRequest", [relay(rimg)]);
add("relay image reply gets the requested size", "parseSubmitResponse", [relay(rimg), { statusCode: 200, headers: {}, body: { created: 1, data: [{ url: "https://cdn.example/1.png" }] } }]);
addError("relay refuses video", "buildSubmitRequest", [relay(vid)]);
add("relay key on the relay address", "checkKey", [{ baseUrl: RELAY, config: RC }, "sk-relay"]);
add("relay key on the Ark address", "checkKey", [{ baseUrl: BASE, config: RC }, "sk-relay"]);

add("empty key", "checkKey", [{ baseUrl: BASE, config: {} }, " "]);
add("good key", "checkKey", [{ baseUrl: PREFIXED, config: {} }, "abc-123"]);

writeFileSync(repo + "/test/golden.json", JSON.stringify({ unixNow: 1794880000, cases }, null, 2) + "\n");
console.log("cases:", cases.length);
