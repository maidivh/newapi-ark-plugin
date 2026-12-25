// Runs the hooks the way new-api calls them: node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const plugin = await import("../plugin.js");
const {
  meta, PLUGIN_KEY, MODEL_IDS, TEXT_MODELS, EMBEDDING_MODELS, IMAGE_MODELS, VIDEO_MODELS,
  buildSubmitRequest, parseSubmitResponse, parseSubmitEvent, extractUsage, extractUsageOnSubmit, extractUsageOnComplete,
  buildQueryRequest, parseTaskResult, listArtifacts, buildContentRequest, native, protocols,
  convertRequest, convertResponse, convertStreamEvent, prepareRequest, checkKey, textUrl, apiPrefix, servedModel, estimateTokens,
  seedreamUsageSchema,
} = plugin;

const ROOT = new URL("../", import.meta.url);
const SOURCE = readFileSync(new URL("plugin.js", ROOT), "utf8");
const BASE = "https://ark.cn-beijing.volces.com";
// Any Base URL with a path (a team gateway, a proxy, another Ark API path).
const PREFIXED = BASE + "/api/alt";
const IMAGES = Object.keys(IMAGE_MODELS);
const VIDEOS = Object.keys(VIDEO_MODELS);
const TEXT_PATHS = ["/v1/chat/completions", "/v1/responses", "/v1/messages", "/v1/embeddings"];

function deepFreeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

function driver(requestBody, extra) {
  return deepFreeze(Object.assign({
    requestBody: requestBody,
    requestHeaders: { "Content-Type": "application/json" },
    model: requestBody.model,
    upstreamModel: requestBody.model,
    baseUrl: BASE,
    apiKey: "test-key",
    authHeader: "test-key",
    upstream: { kind: "vendor" },
    config: {},
    publicTaskId: "task_public",
  }, extra || {}));
}

const gateway = (requestBody) => driver(requestBody, { baseUrl: "http://middle.example:3000", apiKey: "sk-gw", authHeader: "Bearer sk-gw", upstream: { kind: "new_api" } });

function imageDecode(body, operation) {
  return protocols.openai_image.decodeRequest(deepFreeze({ model: body.model, operation: operation || "generate", body: { kind: "json", value: body } }));
}

function videoDecode(body) {
  return protocols.openai_video.decodeRequest(deepFreeze({ model: body.model, body: { kind: "json", value: body } }));
}

// --- manifest ---------------------------------------------------------------

test("meta is a plain JSON literal the marketplace can read", () => {
  const block = SOURCE.match(/export const meta = (\{[\s\S]*?\n\});/);
  assert.ok(block, "meta block found");
  assert.deepEqual(JSON.parse(block[1]), meta);
});

test("the source names meta only in its own declaration", () => {
  const code = SOURCE.replace(/^\s*\/\/[^\n]*\n/gm, "\n");
  assert.equal((code.match(/\bmeta\b/g) || []).length, 1);
});

test("manifest identity", () => {
  assert.equal(meta.apiVersion, 1);
  assert.equal(meta.key, PLUGIN_KEY);
  assert.match(meta.key, /^[a-z0-9-]+_ark$/);
  assert.ok(meta.key.length <= 30);
  assert.equal(meta.channelTypes, undefined);
  assert.deepEqual(meta.upstreams, ["vendor", "new_api"]);
  assert.deepEqual(meta.name, { en: "Volcengine Ark", zh: "火山方舟" });
  assert.equal(meta.author.url, "https://github.com/" + meta.author.name);
  assert.equal(meta.baseUrl, BASE);
  assert.equal(meta.icon, "Volcengine.Color");
  assert.match(meta.version, /^\d+\.\d+\.\d+(?:-local\.\d+)?$/);
});

test("model constants match the manifest without placeholder models", () => {
  assert.deepEqual(meta.models, MODEL_IDS);
  assert.equal(new Set(MODEL_IDS).size, MODEL_IDS.length);
  for (const id of MODEL_IDS) assert.match(id, /^(doubao|deepseek|glm|kimi)-[a-z0-9-]+$/);
  assert.deepEqual(MODEL_IDS, [].concat(TEXT_MODELS, EMBEDDING_MODELS, IMAGES, VIDEOS));
});

test("routes, protocols and relay", () => {
  assert.deepEqual(meta.protocols, [{ name: "openai_image", models: IMAGES }, { name: "openai_video", models: VIDEOS }]);
  const paths = meta.relay.map((r) => r.incoming_path);
  assert.deepEqual(paths, ["/v1/chat/completions", "/v1/responses", "/v1/messages", "/v1/embeddings", "/v1/models"]);
  for (const route of meta.relay) assert.equal(route.models, undefined, "relay routes pass any model through");
  assert.equal(meta.relay.find((r) => r.incoming_path === "/v1/models").converter, "plugin");
  for (const route of meta.routes) assert.ok(route.path.startsWith("/api/v3/"));
  for (const route of meta.routes.filter((r) => r.type === "submit")) {
    assert.ok(native[route.decode] && native[route.render]);
    assert.ok(route.models.every((m) => IMAGES.includes(m) || VIDEOS.includes(m)));
  }
});

test("usage profiles cover every task model with complete examples", () => {
  const covered = [];
  for (const profile of meta.usageProfiles) {
    covered.push(...profile.models);
    for (const example of profile.examples) assert.deepEqual(Object.keys(example.facts).sort(), Object.keys(profile.schema).sort(), example.label);
    for (const field of Object.values(profile.schema)) if (field.description) assert.match(field.description.en, /unit price|resolution|input|enabled/);
  }
  assert.deepEqual(covered.sort(), IMAGES.concat(VIDEOS).sort());
});

// --- addresses ---------------------------------------------------------------

test("default Base URL uses the default Ark paths", () => {
  for (const base of [BASE, BASE + "/"]) {
    assert.equal(apiPrefix(base), "");
    assert.equal(textUrl(base, "/v1/chat/completions"), BASE + "/api/v3/chat/completions");
    assert.equal(textUrl(base, "/v1/responses"), BASE + "/api/v3/responses");
    assert.equal(textUrl(base, "/v1/messages"), BASE + "/api/compatible/v1/messages");
    assert.equal(textUrl(base, "/v1/embeddings"), BASE + "/api/v3/embeddings/multimodal");
    assert.equal(textUrl(base, "/v1/models"), BASE + "/api/v3/models");
  }
});

test("a Base URL with a path is the prefix of every text route, never the default paths", () => {
  for (const base of [PREFIXED, PREFIXED + "/", "http://proxy.example:8080/ark"]) {
    const prefix = base.replace(/\/+$/, "");
    assert.equal(textUrl(base, "/v1/chat/completions"), prefix + "/v3/chat/completions");
    assert.equal(textUrl(base, "/v1/responses"), prefix + "/v3/responses");
    assert.equal(textUrl(base, "/v1/messages"), prefix + "/v1/messages");
    assert.equal(textUrl(base, "/v1/embeddings"), prefix + "/v3/embeddings/multimodal");
    assert.equal(textUrl(base, "/v1/models"), prefix + "/v3/models");
    for (const path of TEXT_PATHS.concat(["/v1/models"])) {
      const url = textUrl(base, path);
      assert.ok(url.startsWith(prefix + "/"), url);
      assert.ok(!/^https?:\/\/[^/]+\/api\/(v3|compatible)\//.test(url), "no default path: " + url);
    }
  }
  assert.throws(() => textUrl(PREFIXED, "/v1/audio/speech"), /no Ark address/);
  assert.throws(() => textUrl("ftp://x", "/v1/responses"), /http/);
});

test("prepareRequest sends each text request to its address", () => {
  for (const path of TEXT_PATHS) {
    const req = deepFreeze({ path: path, upstreamPath: "", model: "m", stream: false, body: { model: "m" }, headers: {} });
    assert.deepEqual(prepareRequest(deepFreeze({ baseUrl: BASE, path: path, config: {} }), req), { url: textUrl(BASE, path) });
    const prefixed = prepareRequest(deepFreeze({ baseUrl: PREFIXED, path: path, config: {} }), req);
    assert.ok(prefixed.url.startsWith(PREFIXED + "/v"), prefixed.url);
  }
  assert.throws(() => prepareRequest({ baseUrl: PREFIXED, path: "/v1/rerank", config: {} }, { path: "/v1/rerank" }));
});

// --- model list ----------------------------------------------------------------

const ARK_LIST = JSON.stringify({
  data: [
    { id: "doubao-seed-2-1-pro-260915", domain: "VLM", api_supported: { "chat/completions": true, responses: true, messages: true } },
    { id: "qwen3-8b-20250429", domain: "LLM", api_supported: { "chat/completions": true } },
    { id: "doubao-embedding-vision-251215", domain: "Embedding", api_supported: { "embeddings/multimodal": true } },
    { id: "doubao-seed3d-2-0-260328", domain: "3DGeneration", api_supported: { "contents/generations": true } },
    { id: "doubao-seedream-5-5-261028", domain: "ImageGeneration", api_supported: { "images/generations": true } },
    { id: "doubao-seedance-1-0-lite-i2v-250428", domain: "VideoGeneration", api_supported: {} },
  ],
  object: "list",
});

test("model list on the default API keeps text models and adds every image and video model", () => {
  const reply = convertResponse(deepFreeze({ baseUrl: BASE, path: "/v1/models", config: {}, state: null }), { status: 200, headers: {}, body: ARK_LIST });
  const ids = reply.body.data.map((m) => m.id);
  assert.ok(ids.includes("doubao-seed-2-1-pro-260915") && ids.includes("qwen3-8b-20250429") && ids.includes("doubao-embedding-vision-251215"));
  assert.ok(!ids.includes("doubao-seed3d-2-0-260328") && !ids.includes("doubao-seedance-1-0-lite-i2v-250428"));
  for (const id of IMAGES.concat(VIDEOS)) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
});

test("model list on a prefixed Base URL comes from the prefix and adds nothing", () => {
  const ctx = { baseUrl: PREFIXED, path: "/v1/models", config: {}, state: null };
  const first = convertResponse(deepFreeze(ctx), { status: 404, headers: {}, body: "" });
  assert.deepEqual(first, { next: { url: PREFIXED + "/v3/models", method: "GET" }, state: { kind: "models" } });
  const reply = convertResponse(deepFreeze(Object.assign({}, ctx, { state: first.state })), { status: 200, headers: {}, body: ARK_LIST });
  const ids = reply.body.data.map((m) => m.id);
  assert.deepEqual(ids, JSON.parse(ARK_LIST).data.map(x => x.id));
  const failed = convertResponse(deepFreeze(Object.assign({}, ctx, { state: first.state })), { status: 401, headers: {}, body: JSON.stringify({ error: { code: "AuthenticationError", message: "bad key" } }) });
  assert.equal(failed.error.status, 401);
  assert.match(failed.error.message, /bad key/);
});

test("every nonempty Base URL path remains an explicit prefix", () => {
  const first = convertResponse(deepFreeze({ baseUrl: BASE + "/api/v3", path: "/v1/models", config: {}, state: null }), { status: 404, headers: {}, body: "" });
  assert.deepEqual(first.next, { url: BASE + "/api/v3/v3/models", method: "GET" });
});

test("servedModel keeps plain OpenAI lists", () => {
  assert.equal(servedModel({ id: "some-chat-model" }), true);
  assert.equal(servedModel({ id: "doubao-seedance-x" }), false);
  assert.equal(servedModel({ id: "" }), false);
});

// --- embeddings ----------------------------------------------------------------

const ectx = (base, state) => deepFreeze({ baseUrl: base || BASE, path: "/v1/embeddings", config: {}, state: state === undefined ? null : state });
const EMB = "doubao-embedding-vision-251215";

test("one embedding input is one Ark multimodal request", () => {
  const req = convertRequest(ectx(), deepFreeze({ model: EMB, stream: false, body: { model: EMB, input: "hello", dimensions: 1024 } }));
  assert.equal(req.url, BASE + "/api/v3/embeddings/multimodal");
  assert.deepEqual(req.body, { model: EMB, encoding_format: "float", dimensions: 1024, input: [{ type: "text", text: "hello" }] });
  const reply = convertResponse(ectx(BASE, req.state), { status: 200, headers: {}, body: JSON.stringify({ data: { embedding: [0.1, 0.2], object: "embedding" }, model: EMB, usage: { prompt_tokens: 3, total_tokens: 3 } }) });
  assert.deepEqual(reply.body, { object: "list", data: [{ object: "embedding", index: 0, embedding: [0.1, 0.2] }], model: EMB, usage: { prompt_tokens: 3, total_tokens: 3 } });
});

test("a list of strings chains one request per string and sums usage", () => {
  const req = convertRequest(ectx(PREFIXED), deepFreeze({ model: EMB, stream: false, body: { model: EMB, input: ["a", "b"], encoding_format: "base64" } }));
  assert.equal(req.url, PREFIXED + "/v3/embeddings/multimodal");
  assert.equal(req.body.encoding_format, "base64");
  const step = convertResponse(ectx(PREFIXED, req.state), { status: 200, headers: {}, body: JSON.stringify({ data: { embedding: "AAAA" }, usage: { total_tokens: 2 } }) });
  assert.equal(step.next.url, PREFIXED + "/v3/embeddings/multimodal");
  assert.deepEqual(step.next.body.input, [{ type: "text", text: "b" }]);
  const done = convertResponse(ectx(PREFIXED, step.state), { status: 200, headers: {}, body: JSON.stringify({ data: { embedding: "BBBB" }, usage: { total_tokens: 4 } }) });
  assert.deepEqual(done.body.data.map((d) => [d.index, d.embedding]), [[0, "AAAA"], [1, "BBBB"]]);
  assert.deepEqual(done.body.usage, { prompt_tokens: 6, total_tokens: 6 });
});

test("embedding input checks", () => {
  const call = (body) => convertRequest(ectx(), { model: EMB, stream: false, body: Object.assign({ model: EMB }, body) });
  assert.throws(() => call({ input: [[1, 2, 3]] }), /input must be/);
  assert.throws(() => call({ input: "x", dimensions: 512 }), /dimensions/);
  assert.throws(() => call({ input: "x", encoding_format: "hex" }), /encoding_format/);
  assert.throws(() => call({ input: Array.from({ length: 34 }, (_, i) => "t" + i) }), /at most 33/);
  const multimodal = call({ input: [{ type: "text", text: "t" }, { type: "image_url", image_url: { url: "https://x/a.png" } }] });
  assert.equal(multimodal.body.input.length, 2);
  assert.deepEqual(multimodal.state.pending, []);
  const err = convertResponse(ectx(BASE, multimodal.state), { status: 400, headers: {}, body: JSON.stringify({ error: { code: "InvalidParameter", message: "bad input" } }) });
  assert.equal(err.error.status, 400);
  assert.equal(err.error.code, "InvalidParameter");
  assert.ok(convertStreamEvent(ectx(), { done: true }).error);
});

// --- images ----------------------------------------------------------------------

const IMG = "doubao-seedream-5-5-261028";

test("openai image request goes to the Ark host, whatever the Base URL path", () => {
  const intent = imageDecode({ model: IMG, prompt: "a cat", size: "1K", response_format: "b64_json", watermark: false });
  assert.equal(intent.action, "text_to_image");
  assert.equal(intent.requestBody.response_format, undefined);
  for (const base of [BASE, PREFIXED]) {
    const built = buildSubmitRequest(driver(intent.requestBody, { baseUrl: base, model: IMG, upstreamModel: IMG }));
    assert.equal(built.url, BASE + "/api/v3/images/generations");
    assert.equal(built.headers.Authorization, "Bearer test-key");
    assert.deepEqual(built.body, { model: IMG, prompt: "a cat", size: "1K", watermark: false });
  }
  assert.deepEqual(extractUsage(driver(intent.requestBody)), { images_up_to_1_5k: 1, images_above_1_5k: 0, input_images: 0, layer_decomposition: false, images_above_4_63m: 0 });
  assert.deepEqual(extractUsage(driver(intent.requestBody, { usagePurpose: "billing_ratios" })), { image_count: 1 });
});

test("image validation", () => {
  assert.throws(() => imageDecode({ model: IMG, prompt: "x", n: 2 }), /n must be 1/);
  assert.throws(() => imageDecode({ model: IMG, prompt: "x", size: "4K" }), /size must be one of/);
  assert.throws(() => imageDecode({ model: IMG, prompt: ["x"] }), /prompt must be a string/);
  assert.throws(() => imageDecode({ model: IMG, prompt: "x", image: "ftp://a" }), /image must be/);
  assert.throws(() => imageDecode({ model: "doubao-seedream-4-0-20260415", prompt: "x", output_format: "png" }), /not supported/);
  assert.throws(() => imageDecode({ model: IMG, prompt: "x" }, "edit"), /image is required/);
  assert.throws(() => buildSubmitRequest(driver({ model: IMG, prompt: "x", callback_url: "https://x" })), /callback_url/);
});

test("image reply completes immediately and settles per delivered tier", () => {
  const reqBody = { model: IMG, prompt: "a cat", size: "2K", image: ["https://x/a.png"] };
  const body = { model: IMG, created: 1, data: [{ url: "https://cdn.example/1.png", size: "2048x2048" }], usage: { generated_images: 1, input_images: 1 } };
  const parsed = parseSubmitResponse(driver(reqBody), { statusCode: 200, headers: {}, body: body });
  assert.deepEqual(parsed.immediate, { status: "SUCCESS", progress: "100%", url: "https://cdn.example/1.png" });
  assert.equal(parsed.taskId, "task_public");
  assert.deepEqual(extractUsageOnComplete(driver(reqBody), { status: "SUCCESS" }, body), { images_up_to_1_5k: 0, images_above_1_5k: 1, images_above_4_63m: 0, input_images: 1 });
  assert.deepEqual(extractUsageOnSubmit(driver(reqBody), body), { image_count: 1 });
  assert.throws(() => parseSubmitResponse(driver(reqBody), { statusCode: 200, headers: {}, body: { data: [], error: { code: "OutputImageSensitiveContentDetected", message: "blocked" } } }), /OutputImageSensitive/);
  const task = { status: "SUCCESS", model: IMG, upstreamModel: IMG, data: body };
  assert.deepEqual(listArtifacts(task), [{ key: "image-1", type: "image" }]);
  assert.deepEqual(buildContentRequest(Object.assign({ artifactKey: "image-1", clientRequest: { method: "GET" }, baseUrl: BASE }, task)), { url: "https://cdn.example/1.png", method: "GET", credentialless: true });
  assert.deepEqual(protocols.openai_image.render({}, Object.assign({ created_at: 5 }, task)), { created: 5, data: [{ url: "https://cdn.example/1.png" }] });
});

test("streamed image events keep what settles the request", () => {
  let state = parseSubmitEvent({}, { data: JSON.stringify({ type: "image_generation.partial_succeeded", image_index: 0, url: "https://cdn/1.png", size: "1024x1024" }) }, null).state;
  state = parseSubmitEvent({}, { data: JSON.stringify({ type: "image_generation.completed", usage: { generated_images: 1 } }) }, state).state;
  assert.deepEqual(parseSubmitEvent({}, { data: "[DONE]" }, state), { state: { data: [{ image_index: 0, size: "1024x1024", url: "https://cdn/1.png" }], usage: { generated_images: 1 } }, done: true });
});

test("Seedream pixel bounds: 5.5 8,294,400 accepted / 8,294,401 rejected, 5.0 and 4.0 unchanged", () => {
  const usage = (model, size) => extractUsage(driver({ model: model, prompt: "x", size: size }, { model: model, upstreamModel: model }));
  // 8,294,400 = 3840x2160 = 2880x2880. 8,294,401 only factors as 601x13801 and wider (ratio > 16), so the
  // nearest in-ratio size above the ceiling, 2881x2880 (8,297,280), is checked too.
  assert.deepEqual(usage(IMG, "3840x2160"), { images_up_to_1_5k: 0, images_above_1_5k: 1, input_images: 0, layer_decomposition: false, images_above_4_63m: 1 });
  assert.equal(usage(IMG, "2880x2880").images_above_4_63m, 1);
  assert.equal(usage(IMG, "2881x2879").images_above_4_63m, 1);
  assert.throws(() => usage(IMG, "601x13801"), /outside the model's pixel/);
  assert.throws(() => usage(IMG, "2881x2880"), /outside the model's pixel/);
  assert.equal(IMAGE_MODELS[IMG].maxPixels, 8294400);
  for (const model of ["doubao-seedream-5-0-pro-260628", "doubao-seedream-5-0-flash-260915"]) {
    assert.equal(IMAGE_MODELS[model].maxPixels, 4624220);
    assert.throws(() => usage(model, "2880x1620"), /outside the model's pixel/, model);
    assert.deepEqual(usage(model, "2150x2150"), { images_up_to_1_5k: 0, images_above_1_5k: 1, input_images: 0, layer_decomposition: false }, model);
  }
  const v4 = "doubao-seedream-4-0-20260415";
  assert.equal(IMAGE_MODELS[v4].maxPixels, 16777216);
  assert.equal("images_above_4_63m" in usage(v4, "3840x2160"), false);
  assert.equal("images_above_4_63m" in seedreamUsageSchema(IMAGE_MODELS[v4]), false);
  assert.equal("images_above_4_63m" in seedreamUsageSchema(IMAGE_MODELS["doubao-seedream-5-0-pro-260628"]), false);
  assert.ok(seedreamUsageSchema(IMAGE_MODELS[IMG]).images_above_4_63m);
});

test("Seedream 5.5 tier boundaries: 2,610,000 and 4,630,000 belong to the lower tier", () => {
  const settle = (sizes) => extractUsageOnComplete(driver({ model: IMG, prompt: "x" }), { status: "SUCCESS" },
    { data: sizes.map((size, i) => ({ url: "https://cdn.example/" + i + ".png", size: size })), usage: { generated_images: sizes.length, input_images: 0 } });
  assert.deepEqual(settle(["2610000x1"]), { images_up_to_1_5k: 1, images_above_1_5k: 0, images_above_4_63m: 0, input_images: 0 });
  assert.deepEqual(settle(["2610001x1"]), { images_up_to_1_5k: 0, images_above_1_5k: 1, images_above_4_63m: 0, input_images: 0 });
  assert.deepEqual(settle(["4630000x1"]), { images_up_to_1_5k: 0, images_above_1_5k: 1, images_above_4_63m: 0, input_images: 0 });
  assert.deepEqual(settle(["4630001x1"]), { images_up_to_1_5k: 0, images_above_1_5k: 1, images_above_4_63m: 1, input_images: 0 });
  // Submit-time estimates for custom sizes and presets.
  const est = (size) => extractUsage(driver({ model: IMG, prompt: "x", size: size }));
  assert.equal(est("2000x2315").images_above_4_63m, 0); // 4,630,000
  assert.equal(est("2000x2316").images_above_4_63m, 1); // 4,632,000
  for (const preset of ["1K", "1.5K", "2K"]) assert.equal(est(preset).images_above_4_63m, 0, preset);
  assert.equal(extractUsage(driver({ model: IMG, prompt: "x" })).images_above_4_63m, 0, "default 2K");
});

test("Seedream 5.5 layer decomposition settles each layer at its own tier", () => {
  const reqBody = { model: IMG, image: ["https://x/a.png"], layer_decomposition: true, size: "auto" };
  const reserved = extractUsage(driver(reqBody));
  assert.equal(reserved.images_above_4_63m, 0);
  const sizes = ["3840x2160", "2048x2048", "1536x1536", "1024x1024", "2880x2880"];
  const body = { data: sizes.map((size, i) => ({ url: "https://cdn.example/l" + i + ".png", size: size })), usage: { generated_images: 5, input_images: 1 } };
  assert.deepEqual(extractUsageOnComplete(driver(reqBody), { status: "SUCCESS" }, body), { images_up_to_1_5k: 2, images_above_1_5k: 3, images_above_4_63m: 2, input_images: 1 });
});

// --- video ---------------------------------------------------------------------

const VID = "doubao-seedance-2-0-fast-260128";

test("openai video request maps onto an Ark task at the Ark host", () => {
  const intent = videoDecode({ model: VID, prompt: "a fox runs", seconds: "4", size: "854x480", image: "https://x/first.png", generate_audio: false });
  assert.equal(intent.action, "image_to_video");
  for (const base of [BASE, PREFIXED]) {
    const built = buildSubmitRequest(driver(intent.requestBody, { baseUrl: base, model: VID, upstreamModel: VID }));
    assert.equal(built.url, BASE + "/api/v3/contents/generations/tasks");
    assert.deepEqual(built.body, {
      model: VID,
      content: [{ type: "image_url", image_url: { url: "https://x/first.png" } }, { type: "text", text: "a fox runs" }],
      resolution: "480p",
      generate_audio: false,
      duration: 4,
    });
  }
  assert.deepEqual(extractUsage(driver(intent.requestBody)), { tokens: 40176, resolution: "480p", video_input: "none" });
});

test("video defaults and limits", () => {
  const plain = videoDecode({ model: VID, prompt: "x" });
  const built = buildSubmitRequest(driver(plain.requestBody));
  assert.equal(built.body.resolution, "720p");
  assert.equal(built.body.duration, 5);
  assert.equal(extractUsage(driver(plain.requestBody)).tokens, estimateTokens(5, "720p"));
  assert.throws(() => buildSubmitRequest(driver(videoDecode({ model: VID, prompt: "x", resolution: "1080p" }).requestBody)), /resolution must be one of 480p, 720p/);
  assert.throws(() => videoDecode({ model: VID, prompt: ["x"] }), /prompt must be a string/);
  assert.throws(() => videoDecode({ model: VID, prompt: "x", seconds: 0 }), /seconds/);
  assert.equal(extractUsage(driver(plain.requestBody, { usagePurpose: "billing_ratios" })), null);
});

test("native Ark task body passes through with explicit resolution", () => {
  const body = { model: "doubao-seedance-2-5-260628", content: [{ type: "text", text: "x" }, { type: "video_url", video_url: { url: "https://x/v.mp4" }, role: "reference_video" }], duration: 5, ratio: "16:9" };
  const intent = native.createTask(deepFreeze({ body: { kind: "json", value: body } }));
  const built = buildSubmitRequest(driver(intent.requestBody, { model: body.model, upstreamModel: body.model }));
  assert.equal(built.body.resolution, "720p");
  assert.equal(built.body.duration, 5);
  assert.deepEqual(extractUsage(driver(intent.requestBody, { model: body.model, upstreamModel: body.model })), { tokens: estimateTokens(35, "720p"), resolution: "720p", video_input: "video" });
  assert.throws(() => native.createTask({ body: { kind: "json", value: Object.assign({}, body, { callback_url: "https://x" }) } }), /callback_url/);
  assert.throws(() => native.createTask({ body: { kind: "json", value: { model: "m", content: [] } } }), /content is required/);
  const noDur = Object.assign({}, body); delete noDur.duration;
  const i2 = native.createTask(deepFreeze({ body: { kind: "json", value: noDur } }));
  assert.equal(buildSubmitRequest(driver(i2.requestBody, { model: body.model, upstreamModel: body.model })).body.duration, -1, "input video without duration sends -1");
});

const SEEDANCE_26 = "doubao-seedance-2-6-261215";
const FLASH_26 = "doubao-seedance-2-6-flash-261215";
const referenceVideo = { type: "video_url", video_url: { url: "https://x/ref.mp4" }, role: "reference_video" };

test("generic Seedance tasks reserve and validate the duration and ratio actually sent to Ark", () => {
  for (const model of VIDEOS) {
    const max = VIDEO_MODELS[model].maxDuration;
    for (const [seconds, duration, video, wireSeconds, reserved] of [
      ["5", 10, false, 10, 10], [10, 5, false, 5, 5], [10, undefined, false, 5, 5],
      [5, -1, false, -1, max], [5, undefined, true, -1, max * 2], [-1, 4, true, 4, max + 4],
    ]) {
      const content = video ? [referenceVideo] : [{ type: "text", text: "waves" }];
      const vendorBody = { model, resolution: "720p", content };
      if (duration !== undefined) vendorBody.duration = duration;
      const ctx = driver({ model, seconds, ratio: "4:3", vendorBody });
      const sent = buildSubmitRequest(ctx).body;
      assert.equal(sent.duration, wireSeconds);
      assert.equal(sent.ratio, undefined);
      assert.equal(extractUsage(ctx).tokens, reserved * 21600);
      const { state } = parseSubmitResponse(ctx, { body: { id: "same" } });
      assert.deepEqual(state, { resolution: "720p", maxSeconds: reserved });
      const q = { model, taskId: "same", state };
      const tokens = 21600 * reserved;
      const receipt = { ...meteredVideo, id: "same", usage: { completion_tokens: tokens, total_tokens: tokens } };
      assert.equal(parseTaskResult(q, receipt).completionTokens, tokens);
      assert.equal(extractUsageOnComplete(q, {}, receipt).tokens, tokens);
      assert.throws(() => parseTaskResult(q, { ...receipt, usage: { completion_tokens: tokens + 43200 } }), /usage/);
    }
    const invalid = driver({ model, seconds: 5, vendorBody: { model, content: [referenceVideo], duration: max + 1 } });
    assert.throws(() => extractUsage(invalid), /duration/);
    assert.throws(() => buildSubmitRequest(invalid), /duration/);
  }
});

test("Seedance 2.6 routes and pricing profiles expose exactly the supported output tiers", () => {
  for (const [model, tiers, unsupported] of [
    [SEEDANCE_26, ["720p", "1080p", "4k"], "480p"],
    [FLASH_26, ["480p", "720p", "1080p"], "4k"],
  ]) {
    assert.ok(meta.routes.find((r) => r.decode === "createTask").models.includes(model));
    assert.ok(meta.protocols.find((r) => r.name === "openai_video").models.includes(model));
    const { schema } = meta.usageProfiles.find((p) => p.models.includes(model));
    assert.deepEqual(schema.resolution.enum, tiers);
    assert.deepEqual(schema.video_input.enum, ["none", "video"]);
    assert.equal(schema.tokens.unit, "token");
    const bad = driver(videoDecode({ model, prompt: "ocean", metadata: { resolution: unsupported } }).requestBody);
    assert.throws(() => extractUsage(bad), /resolution/);
    assert.throws(() => buildSubmitRequest(bad), /resolution/);
    assert.throws(() => native.createTask({ body: { kind: "json", value: { model, content: [referenceVideo], resolution: unsupported } } }), /resolution/);
    assert.throws(() => extractUsage(driver({ model, metadata: { duration: 31 } })), /duration/);
  }
});

test("Seedance output and input reservations use the sent duration and settle on Ark's metered tokens", () => {
  for (const [model, resolution, perSecond] of [
    [SEEDANCE_26, "720p", 21600], [SEEDANCE_26, "1080p", 48600], [SEEDANCE_26, "4k", 194400],
    [FLASH_26, "480p", 9607.5], [FLASH_26, "720p", 21600], [FLASH_26, "1080p", 48600],
    ["doubao-seedance-2-5-260628", "4k", 194400],
  ]) {
    for (const video of [false, true]) {
      const content = video ? [referenceVideo] : [{ type: "text", text: "ocean" }];
      const ark = native.createTask({ body: { kind: "json", value: { model, resolution, content } } });
      const openai = videoDecode({ model, resolution, prompt: "ocean", metadata: { content } });
      for (const intent of [ark, openai]) {
        const ctx = driver(intent.requestBody);
        const sent = buildSubmitRequest(ctx).body;
        assert.equal(sent.model, model);
        assert.equal(sent.duration, video ? -1 : 5);
        assert.equal(sent.resolution, resolution);
        const reserved = extractUsage(ctx);
        assert.deepEqual(reserved, { resolution, video_input: video ? "video" : "none", tokens: perSecond * (video ? 60 : 5) });
        const receipt = { status: "succeeded", resolution, content: { video_url: "https://cdn.example/v.mp4" }, usage: { completion_tokens: 194400, total_tokens: 194400 } };
        assert.deepEqual(extractUsageOnComplete(ctx, {}, receipt), { tokens: 194400, resolution });
        assert.equal(extractUsageOnComplete(ctx, {}, { ...receipt, status: "failed" }), null);
      }
    }
  }
});

test("Seedance aspect ratios, mapped endpoints and explicit durations use the final Ark request", () => {
  const intent = videoDecode({ model: SEEDANCE_26, seconds: "5", size: "2880x2880", metadata: { duration: 10, ratio: "1:1", content: [referenceVideo] } });
  const ctx = driver(intent.requestBody, { upstreamModel: "ep-custom" });
  assert.equal(buildSubmitRequest(ctx).body.duration, 5);
  assert.deepEqual(extractUsage(ctx), { resolution: "4k", tokens: 6804000, video_input: "video" });
  const wide = videoDecode({ model: FLASH_26, prompt: "ocean", seconds: -1, resolution: "1080p", ratio: "21:9" });
  assert.equal(extractUsage(driver(wide.requestBody)).tokens, 30 * 2206 * 946 * 24 / 1024);
  const input = { model: FLASH_26, prompt: "ocean", seconds: 30, size: "1248x1664", ratio: "3:4" };
  assert.deepEqual(extractUsage(driver(videoDecode(input).requestBody)), { resolution: "1080p", tokens: 30 * 1248 * 1664 * 24 / 1024, video_input: "none" });
  assert.throws(() => videoDecode({ ...input, seconds: 31 }), /seconds/);
  assert.throws(() => videoDecode({ ...input, seconds: 3 }), /seconds/);
  assert.throws(() => buildSubmitRequest(driver(videoDecode({ ...input, size: "2880x2880" }).requestBody)), /resolution/);
});

test("Seedance matches exact sizes in both orientations and keeps long-edge tiers for other sizes", () => {
  const model = "doubao-seedance-2-5-260628";
  for (const [size, expected] of [
    ["864x496", "480p"], ["960x960", "720p"], ["834*1112", "720p"], ["1664x1248", "1080p"],
    ["1248x1664", "1080p"], ["1440x1440", "1080p"], ["2494x3326", "4k"], ["2880x2880", "4k"],
    ["1920x480", "1080p"], ["480x1920", "1080p"], ["1920x481", "1080p"], ["3840x540", "4k"],
  ]) {
    const ctx = driver(videoDecode({ model, prompt: "sea", size }).requestBody);
    assert.equal(buildSubmitRequest(ctx).body.resolution, expected, size);
    assert.equal(extractUsage(ctx).resolution, expected, size);
  }
  const unsupported = driver(videoDecode({ model: FLASH_26, prompt: "sea", size: "3840x540" }).requestBody);
  assert.throws(() => extractUsage(unsupported), /resolution/);
  assert.throws(() => buildSubmitRequest(unsupported), /resolution/);
});

test("Seedance 2.0 wide 480p reservations and pricing examples follow the model's dimensions", () => {
  for (const model of VIDEOS.filter((name) => VIDEO_MODELS[name].resolutions.includes("480p"))) {
    const wide = model.startsWith("doubao-seedance-2-0-") ? 864 * 496 : 854 * 480;
    const example = meta.usageProfiles.find((entry) => entry.models.includes(model)).examples.find((e) => e.facts.resolution === "480p");
    assert.equal(example.facts.tokens, Math.round(5 * wide * 24 / 1024), model);
    for (const [ratio, area] of [
      [undefined, wide], ["adaptive", wide], ["16:9", wide], ["9:16", wide],
      ["4:3", 752 * 560], ["3:4", 752 * 560], ["1:1", 640 * 640], ["21:9", 992 * 432],
    ]) {
      const body = { model, resolution: "480p", duration: 5, ratio };
      const ark = native.createTask({ body: { kind: "json", value: { ...body, content: [{ type: "text", text: "sea" }] } } });
      const openai = videoDecode({ ...body, prompt: "sea" });
      for (const { requestBody } of [ark, openai]) {
        assert.equal(extractUsage(driver(requestBody, { upstreamModel: "ep-123" })).tokens, 5 * area * 24 / 1024, model);
      }
    }
  }
  const mapped = driver({ model: "public", resolution: "480p" }, { upstreamModel: VID });
  assert.equal(extractUsage(mapped).tokens, 50220);
});

test("Seedance retries an unmetered success without publishing a result or repricing the reservation", () => {
  for (const model of VIDEOS) {
    const q = { model, upstreamModel: model };
    const reply = { status: "succeeded", resolution: "720p", content: { video_url: "https://cdn.example/video.mp4" } };
    for (const value of [undefined, null, 0, -1, 0.5, true, false, [1], {}, "123", 1e12, Infinity, NaN]) {
      const invalid = { ...reply, usage: { completion_tokens: value, total_tokens: value } };
      assert.throws(() => parseTaskResult(q, invalid), /usage/);
      assert.equal(extractUsageOnComplete(q, {}, invalid), null);
      const recovered = { ...invalid, usage: { completion_tokens: value, total_tokens: 194400 } };
      const parsed = parseTaskResult(q, recovered);
      assert.equal(parsed.status, "SUCCESS");
      assert.equal(parsed.totalTokens, 194400);
      assert.equal(extractUsageOnComplete(q, parsed, recovered).tokens, 194400);
    }
    assert.throws(() => parseTaskResult(q, reply), /usage/);
    const complete = { ...reply, resolution: "720p", usage: { completion_tokens: 108000, total_tokens: 108000 } };
    const parsed = parseTaskResult(q, complete);
    assert.equal(parsed.completionTokens, 108000);
    assert.deepEqual(extractUsageOnComplete(q, parsed, complete), { tokens: 108000, resolution: "720p" });
    for (const status of ["failed", "expired", "cancelled"]) {
      const failed = { ...complete, status };
      assert.equal(parseTaskResult(q, failed).status, "FAILURE");
      assert.equal(extractUsageOnComplete(q, {}, failed), null);
    }
  }
});

const meteredVideo = {
  status: "succeeded", resolution: "720p",
  content: { video_url: "https://cdn.example/v.mp4?signature=abc%2Bdef" },
  usage: { completion_tokens: 108900 },
};

test("Seedance only settles or refunds the queried upstream task", () => {
  assert.throws(() => parseSubmitResponse(driver({ model: SEEDANCE_26 }), { body: { id: ["upstream-A"] } }), /task_id/);
  for (const kind of ["vendor", "new_api"]) {
    const q = { model: SEEDANCE_26, taskId: "upstream-A", publicTaskId: "task_public", upstream: { kind } };
    for (const status of ["succeeded", "failed", "expired", "cancelled"]) {
      for (const id of ["upstream-B", q.publicTaskId, undefined, null, "", [q.taskId]]) {
        const other = { ...meteredVideo, id, status };
        assert.throws(() => parseTaskResult(q, other), /task id/i);
        assert.equal(extractUsageOnComplete(q, {}, other), null);
      }
      const own = { ...meteredVideo, id: q.taskId, status };
      assert.equal(parseTaskResult(q, own).status, status === "succeeded" ? "SUCCESS" : "FAILURE");
    }
    assert.throws(() => parseTaskResult(q, { id: "upstream-B", status: "queued" }), /task id/i);
  }
});

test("conflicting in-range video counters retry in either order and never yield billing facts", () => {
  for (const model of VIDEOS) {
    const q = { model, taskId: "cgt-A", state: { resolution: "720p", maxSeconds: 5 } };
    for (const [completion_tokens, total_tokens] of [[1, 108000], [108000, 1], [108000, 108001]]) {
      const reply = { ...meteredVideo, id: q.taskId, usage: { completion_tokens, total_tokens } };
      assert.throws(() => parseTaskResult(q, reply), /usage/);
      assert.equal(extractUsageOnComplete(q, {}, reply), null);
    }
    const retry = { ...meteredVideo, id: q.taskId, usage: { completion_tokens: 108000, total_tokens: 108000 } };
    assert.equal(parseTaskResult(q, retry).completionTokens, 108000);
  }
});

test("legacy successes keep the original completion counter when both counts fit the receipt", () => {
  for (const [resolution, duration, billed] of [["720p", 5, 108000], ["720p", undefined, 108000], ["720p", 10, 216000], ["4k", 5, 972000]]) {
    for (const total of [1, billed - 1, billed + 1]) {
      const usage = { completion_tokens: billed, total_tokens: total, tool_usage: { web_search: 1 } };
      const data = { ...meteredVideo, id: "task-old", resolution, duration, usage };
      const task = deepFreeze({ task_id: data.id, status: "SUCCESS", data });
      for (const render of [native.taskStatus, protocols.openai_video.render]) {
        assert.deepEqual(render({}, task).usage, { ...usage, total_tokens: billed });
      }
    }
  }
});

test("a public query does not fabricate a billing tier or usage for an unresolved historical conflict", () => {
  const usage = { completion_tokens: 108000, total_tokens: 1 };
  for (const render of [native.taskStatus, protocols.openai_video.render]) {
    for (const resolution of [undefined, null, "8k"]) {
      const task = { status: "SUCCESS", data: { ...meteredVideo, resolution, usage } };
      assert.equal(render({}, task).usage, undefined);
    }
    const disputed = { ...meteredVideo, duration: 5, usage: { completion_tokens: 194400, total_tokens: 1 } };
    assert.equal(render({}, { status: "SUCCESS", data: disputed }).usage, undefined);
    const receipt = { ...meteredVideo, usage: { completion_tokens: 20000000, total_tokens: 194400 } };
    const result = render({}, { status: "SUCCESS", data: receipt });
    assert.deepEqual(result.usage, { completion_tokens: 194400, total_tokens: 194400 });
    const noTier = render({}, { status: "SUCCESS", data: { ...receipt, resolution: undefined } });
    assert.deepEqual(noTier.usage, result.usage);
  }
});

test("old polls only reuse a matching task's top-level tier for validation", () => {
  for (const model of VIDEOS) {
    const old = { model, taskId: "cgt-same", state: null };
    const previous = { status: "running", id: old.taskId, resolution: "720p" };
    const receipt = { ...meteredVideo, id: old.taskId, resolution: undefined, duration: 5 };
    const inflated = { ...receipt, usage: { completion_tokens: 2000000, total_tokens: 2000000 } };
    const saved = parseTaskResult(old, previous).state;
    for (const query of [old, { ...old, data: previous }, { ...old, state: saved }]) {
      assert.throws(() => parseTaskResult(query, inflated), /usage/);
      assert.equal(extractUsageOnComplete(query, {}, inflated), null);
      assert.deepEqual(extractUsageOnComplete(query, {}, receipt), { tokens: 108900 });
    }
    const known = { ...old, data: previous };
    const trapped = { ...receipt, content: { ...receipt.content, resolution: "4k" } };
    assert.deepEqual(extractUsageOnComplete(known, {}, trapped), { tokens: 108900 });
    const later = parseTaskResult(known, { status: "running" });
    assert.deepEqual(later.state, saved);
    assert.ok(saved);
    for (const state of [null, saved]) {
      const q = { ...old, state, data: previous };
      const wrong = { ...receipt, resolution: model === SEEDANCE_26 ? "1080p" : "480p" };
      assert.throws(() => parseTaskResult(q, wrong), /resolution/);
    }
  }
});

test("an older high-resolution task needs its own evidence to expand a missing-tier limit", () => {
  const q = { model: "doubao-seedance-2-5-260628", taskId: "cgt-old", state: null };
  const previous = { id: q.taskId, status: "running", resolution: "4k" };
  const receipt = { ...meteredVideo, id: q.taskId, resolution: undefined, duration: 5, usage: { completion_tokens: 972000 } };
  for (const data of [undefined, { ...previous, id: "other" }, { ...previous, id: undefined }, { ...previous, status: "failed" }]) {
    assert.throws(() => parseTaskResult({ ...q, data }, receipt), /usage/);
  }
  const state = parseTaskResult(q, previous).state;
  for (const query of [{ ...q, data: previous }, { ...q, state }]) {
    const parsed = parseTaskResult(query, receipt);
    assert.deepEqual(extractUsageOnComplete(query, parsed, receipt), { tokens: 972000 });
  }
  const running = { ...q, data: { ...previous, resolution: "720p" } };
  const huge = { ...receipt, usage: { total_tokens: 900000 } };
  assert.throws(() => parseTaskResult(running, huge), /usage/);
});

test("chained Ark gateways replay the receipt with the same billable quantity at every hop", () => {
  for (const model of VIDEOS) {
    const max = VIDEO_MODELS[model].maxDuration;
    for (const [ref, first, second, resolution, billed] of [
      [true, max === 30 ? 900000 : 550000, 194400, "720p", 194400],
      [false, 300000, 108000, undefined, 108000],
      [false, 194400, 108000, "720p", 108000],
      [false, 108000, 300000, "720p", 108000],
      [true, 194400, 194400, "720p", 194400],
    ]) {
      const req = { model, prompt: "sea", seconds: "5", metadata: { resolution: "720p", content: ref ? [referenceVideo] : [] } };
      let data = { ...meteredVideo, id: "ark-id", model, duration: 5, resolution, usage: { completion_tokens: first, total_tokens: second } };
      for (let hop = 0; hop < 3; hop++) {
        const ctx = hop ? gateway(req) : driver(req);
        const { taskId, state } = parseSubmitResponse(ctx, { body: { id: data.id } });
        const q = { model, taskId, state, upstream: ctx.upstream, baseUrl: ctx.baseUrl, apiKey: ctx.apiKey };
        const parsed = parseTaskResult(q, data);
        assert.equal(parsed.status, "SUCCESS");
        assert.equal(parsed.totalTokens, billed);
        assert.deepEqual(extractUsageOnComplete(q, parsed, data), { tokens: billed, resolution: "720p" });
        const id = "task-" + hop;
        const task = deepFreeze({ task_id: id, status: "SUCCESS", data: { ...data, id } });
        if (ref) {
          for (const render of [native.taskStatus, protocols.openai_video.render]) {
            assert.deepEqual(render({}, task).usage, { completion_tokens: billed, total_tokens: billed });
          }
        }
        const next = buildQueryRequest({ ...gateway(req), taskId: id });
        const query = { ark_usage: new URL(next.url).searchParams.getAll("ark_usage") };
        const view = native.taskStatus({ query }, task);
        assert.equal(view.id, id);
        assert.equal(view.usage.completion_tokens, first);
        assert.equal(view.usage.total_tokens, second);
        for (const status of ["FAILURE", "IN_PROGRESS"]) {
          assert.equal(native.taskStatus({ query }, { ...task, status }).usage, undefined);
        }
        data = view;
      }
    }
  }
});

test("a historical reference bill cannot be inferred from output duration alone", () => {
  for (const model of VIDEOS) {
    const data = { ...meteredVideo, model, duration: 5, usage: { completion_tokens: 194400, total_tokens: 108000 } };
    const task = deepFreeze({ status: "SUCCESS", task_id: "task-old", data });
    for (const render of [native.taskStatus, protocols.openai_video.render]) {
      assert.equal(render({}, task).usage, undefined);
    }
    const input = { model, state: { resolution: "720p", maxSeconds: 5 + VIDEO_MODELS[model].maxDuration } };
    assert.throws(() => parseTaskResult(input, data), /usage/);
    assert.equal(extractUsageOnComplete(input, {}, data), null);
  }
});

test("in-flight tasks without plugin state retain the frozen tier and only replace metered tokens", () => {
  for (const model of VIDEOS) {
    const q = { model, taskId: "same", state: null };
    const reply = { id: q.taskId, status: "succeeded", content: meteredVideo.content, usage: { completion_tokens: 108000 } };
    const result = parseTaskResult(q, reply);
    assert.equal(result.status, "SUCCESS");
    assert.deepEqual(extractUsageOnComplete(q, result, reply), { tokens: 108000 });
    const saved = { ...q, state: { resolution: "720p", maxSeconds: 5 } };
    assert.deepEqual(extractUsageOnComplete(saved, {}, reply), { tokens: 108000, resolution: "720p" });
    for (const invalid of [
      { id: "other" }, { resolution: null }, { resolution: "" }, { resolution: "8k" },
      { content: { ...reply.content, resolution: [] } }, { content: {} },
      { usage: { total_tokens: 20000000 } }, { usage: { completion_tokens: 1, total_tokens: 108000 } },
    ]) {
      const bad = { ...reply, ...invalid };
      assert.throws(() => parseTaskResult(q, bad));
      assert.equal(extractUsageOnComplete(q, {}, bad), null);
    }
    const areas = { "480p": 992 * 432, "720p": 1112 * 834, "1080p": 2206 * 946, "4k": 3326 * 2494 };
    const smallest = Math.min(...VIDEO_MODELS[model].resolutions.map((r) => areas[r]));
    const peak = Math.ceil(smallest * (2 * VIDEO_MODELS[model].maxDuration + 1) * 24 / 1024);
    assert.equal(parseTaskResult(q, { ...reply, usage: { total_tokens: peak } }).totalTokens, peak);
    assert.throws(() => parseTaskResult(q, { ...reply, usage: { total_tokens: peak + 1 } }), /usage/);
  }
});

test("both video query routes expose only settled counters without private task state", () => {
  const q = { model: SEEDANCE_26, taskId: "cgt-A", state: { resolution: "720p", maxSeconds: 5 } };
  const tool_usage = { web_search: 2 };
  for (const bad of [undefined, false, true, "108000", -1, 0, 2.5, [], 300000, 20000000]) {
    for (const [completion_tokens, total_tokens] of [[bad, 108000], [108000, bad]]) {
      const reply = deepFreeze({ ...meteredVideo, id: q.taskId, usage: { completion_tokens, total_tokens, tool_usage } });
      const parsed = parseTaskResult(q, reply);
      assert.equal(extractUsageOnComplete(q, parsed, reply).tokens, 108000);
      const task = deepFreeze({ task_id: "task_public", status: "SUCCESS", data: { ...reply, id: "task_public" } });
      for (const render of [native.taskStatus, protocols.openai_video.render]) {
        const result = render({}, task);
        assert.equal(result.id, task.task_id);
        if (completion_tokens === 300000) {
          // This pair also fits a pre-upgrade reference job. The public
          // presenter has no access to the private five-second reservation.
          assert.equal(result.usage, undefined);
          const upstream = native.taskStatus({ query: { ark_usage: ["receipt"] } }, task);
          assert.deepEqual(upstream.usage, reply.usage);
          assert.equal(parseTaskResult({ ...q, taskId: task.task_id }, upstream).totalTokens, 108000);
        } else {
          assert.deepEqual(result.usage, { completion_tokens: 108000, total_tokens: 108000, tool_usage });
        }
        for (const status of ["FAILURE", "IN_PROGRESS"]) {
          assert.equal(render({}, { ...task, status, data: { ...task.data, status: "failed" } }).usage, undefined);
        }
      }
    }
  }
  const reply = { ...meteredVideo, id: q.taskId, resolution: undefined, content: { ...meteredVideo.content, resolution: "1080p" } };
  assert.equal(extractUsageOnComplete(q, {}, reply).resolution, "720p");
  assert.equal(protocols.openai_video.render({}, { status: "SUCCESS", data: reply }).resolution, undefined);
});

test("only a deliverable video can complete and settle a Seedance task", () => {
  for (const model of VIDEOS) {
    for (const kind of ["vendor", "new_api"]) {
      const q = { model, upstream: { kind } };
      for (const url of [undefined, null, "", "  ", true, ["https://cdn.example/v"], "data:,x", "https://", "https:///v", "https://:443/v", "https://bad host/v", "https://cdn.example:99999/v"]) {
        const reply = { ...meteredVideo, content: { video_url: url, last_frame_url: "https://cdn.example/p.jpg" } };
        assert.throws(() => parseTaskResult(q, reply), /video/i);
        assert.equal(extractUsageOnComplete(q, {}, reply), null);
      }
      const parsed = parseTaskResult(q, meteredVideo);
      assert.equal(parsed.url, meteredVideo.content.video_url);
      assert.equal(extractUsageOnComplete(q, parsed, meteredVideo).tokens, 108900);
    }
  }
});

test("Ark's top-level resolution wins and legacy resolution values must be strings", () => {
  const q = { model: SEEDANCE_26 };
  for (const resolution of ["1080p", ["1080p"], { tier: "1080p" }]) {
    const reply = { ...meteredVideo, content: { ...meteredVideo.content, resolution } };
    const parsed = parseTaskResult(q, reply);
    assert.deepEqual(extractUsageOnComplete(q, parsed, reply), { resolution: "720p", tokens: 108900 });
    assert.equal(protocols.openai_video.render({}, { status: "SUCCESS", data: reply }).resolution, "720p");
  }
  for (const resolution of [null, 720, ["720p"], "480p", "8k"]) {
    const reply = { ...meteredVideo, resolution };
    assert.throws(() => parseTaskResult(q, reply), /resolution/);
    assert.equal(extractUsageOnComplete(q, {}, reply), null);
  }
  const legacy = { ...meteredVideo, resolution: undefined, content: { ...meteredVideo.content, resolution: "4K" } };
  assert.equal(extractUsageOnComplete(q, {}, legacy).resolution, "4k");
  assert.throws(() => parseTaskResult(q, { ...legacy, content: { ...legacy.content, resolution: ["720p"] } }), /resolution/);
});

test("Seedance limits billed tokens to the submitted duration and resolution across poll rounds", () => {
  for (const model of VIDEOS) {
    const plain = videoDecode({ model, prompt: "waves", duration: 5, resolution: "720p" });
    const { state } = parseSubmitResponse(driver(plain.requestBody), { body: { id: "ark-id" } });
    const q = { model, upstreamModel: "ep-123", state };
    assert.equal(parseTaskResult(q, { status: "running" }).state, undefined);
    assert.throws(() => parseTaskResult(q, { ...meteredVideo, resolution: "1080p" }), /resolution/);
    const missingTier = { ...meteredVideo, resolution: undefined };
    assert.deepEqual(extractUsageOnComplete(q, {}, missingTier), { resolution: "720p", tokens: 108900 });
    for (const n of [300000, 20000000]) {
      const bad = { ...meteredVideo, usage: { completion_tokens: n, total_tokens: n } };
      assert.throws(() => parseTaskResult(q, bad), /usage/);
      assert.equal(extractUsageOnComplete(q, {}, bad), null);
      const fallback = { ...bad, usage: { completion_tokens: n, total_tokens: 108900 } };
      assert.equal(parseTaskResult(q, fallback).completionTokens, 108900);
      assert.equal(extractUsageOnComplete(q, {}, fallback).tokens, 108900);
    }
    const nativeBody = { model, content: [referenceVideo], resolution: "720p" };
    const ark = native.createTask({ body: { kind: "json", value: nativeBody } });
    const ref = parseSubmitResponse(driver(ark.requestBody), { body: { id: "ark-ref" } });
    const peak = VIDEO_MODELS[model].maxDuration * 2 * 1112 * 834 * 24 / 1024;
    const reply = { ...meteredVideo, usage: { completion_tokens: Math.ceil(peak) } };
    assert.equal(parseTaskResult({ model, state: ref.state }, reply).status, "SUCCESS");
    assert.equal(parseTaskResult({ model }, reply).status, "SUCCESS");
    assert.throws(() => parseTaskResult({ model }, { ...reply, usage: { total_tokens: 20000000 } }), /usage/);
  }
});

test("Seedance accepts peak usage at every tier and rejects a receipt above the guarded limit", () => {
  const areas = { "480p": 992 * 432, "720p": 1112 * 834, "1080p": 2206 * 946, "4k": 3326 * 2494 };
  for (const model of VIDEOS) {
    for (const resolution of VIDEO_MODELS[model].resolutions) {
      const duration = VIDEO_MODELS[model].maxDuration;
      for (const ref of [false, true]) {
        const body = { model, resolution, duration, prompt: "waves", metadata: { content: ref ? [referenceVideo] : [] } };
        const { state } = parseSubmitResponse(driver(videoDecode(body).requestBody), { body: { id: "ark-id" } });
        const q = { model, state };
        const seconds = duration * (ref ? 2 : 1);
        const limit = Math.ceil((seconds + 1) * areas[resolution] * 24 / 1024);
        const peak = Math.ceil(seconds * areas[resolution] * 24 / 1024);
        const good = { ...meteredVideo, resolution, usage: { completion_tokens: peak } };
        const bad = { ...good, usage: { total_tokens: limit + 1 } };
        assert.equal(parseTaskResult(q, good).totalTokens, peak);
        assert.deepEqual(extractUsageOnComplete(q, {}, good), { resolution, tokens: peak });
        assert.throws(() => parseTaskResult(q, bad), /usage/);
        assert.equal(extractUsageOnComplete(q, {}, bad), null);
      }
    }
  }
});

test("video task lifecycle", () => {
  const q = deepFreeze({ taskId: "cgt-1", baseUrl: PREFIXED, apiKey: "test-key", model: VID, upstreamModel: VID, upstream: { kind: "vendor" } });
  assert.deepEqual(buildQueryRequest(q), { url: BASE + "/api/v3/contents/generations/tasks/cgt-1", method: "GET", headers: { Accept: "application/json", Authorization: "Bearer test-key" } });
  assert.deepEqual(parseSubmitResponse(driver({ model: VID }), { statusCode: 200, headers: {}, body: { id: "cgt-1" } }), { taskId: "cgt-1", taskData: { id: "cgt-1" }, state: { resolution: "720p", maxSeconds: 5 } });
  assert.equal(parseTaskResult(q, { status: "running" }).status, "IN_PROGRESS");
  assert.equal(parseTaskResult(q, { status: "queued" }).status, "QUEUED");
  assert.equal(parseTaskResult(q, { status: "weird" }).status, "UNKNOWN");
  assert.deepEqual(parseTaskResult(q, { id: q.taskId, status: "failed", error: { message: "boom" } }), { status: "FAILURE", progress: "100%", reason: "boom" });
  const done = { id: "cgt-1", status: "succeeded", content: { video_url: "https://cdn.example/v.mp4", resolution: "480p" }, usage: { completion_tokens: 40000, total_tokens: 40000 } };
  assert.equal(parseTaskResult(q, done).status, "SUCCESS");
  assert.deepEqual(extractUsageOnComplete(q, { status: "SUCCESS" }, done), { tokens: 40000, resolution: "480p" });
  assert.equal(extractUsageOnComplete(q, { status: "SUCCESS" }, null), null);
  const task = { status: "SUCCESS", model: VID, upstreamModel: VID, data: done };
  assert.deepEqual(listArtifacts(task), [{ key: "video", type: "video", mimeType: "video/mp4" }]);
  assert.deepEqual(buildContentRequest(Object.assign({ artifactKey: "video", clientRequest: { method: "GET" }, baseUrl: BASE }, task)), { url: "https://cdn.example/v.mp4", method: "GET", credentialless: true });
  assert.throws(() => buildContentRequest(Object.assign({ artifactKey: "last_frame", clientRequest: { method: "GET" }, baseUrl: BASE }, task)), /artifact_not_found/);
  const view = protocols.openai_video.render({}, { task_id: "task_1", status: "SUCCESS", progress: "100%", created_at: 1, updated_at: 2, data: done, properties: { origin_model_name: VID } });
  assert.equal(view.status, "completed");
  assert.deepEqual(view.usage, done.usage);
});

// --- another New API gateway -------------------------------------------------------

test("new_api: task requests go to the other gateway's copies of the Ark routes", () => {
  const img = buildSubmitRequest(gateway({ model: IMG, prompt: "x" }));
  assert.equal(img.url, "http://middle.example:3000/" + PLUGIN_KEY + "/api/v3/images/generations");
  assert.equal(img.headers.Authorization, "Bearer sk-gw");
  const vid = buildSubmitRequest(gateway(videoDecode({ model: VID, prompt: "x" }).requestBody));
  assert.equal(vid.url, "http://middle.example:3000/" + PLUGIN_KEY + "/api/v3/contents/generations/tasks");
  const q = buildQueryRequest(deepFreeze({ taskId: "task_mid", baseUrl: "http://middle.example:3000", apiKey: "sk-gw", upstream: { kind: "new_api" } }));
  assert.equal(q.url, "http://middle.example:3000/" + PLUGIN_KEY + "/api/v3/contents/generations/tasks/task_mid?ark_usage=receipt");
  const content = buildContentRequest(deepFreeze({ artifactKey: "video", upstreamTaskId: "task_mid", baseUrl: "http://middle.example:3000/", apiKey: "sk-gw", upstream: { kind: "new_api" }, clientRequest: { method: "GET" }, data: {} }));
  assert.deepEqual(content, { url: "http://middle.example:3000/v1/tasks/task_mid/artifacts/video/content", method: "GET", headers: { Authorization: "Bearer sk-gw" } });
});

// --- misc ----------------------------------------------------------------------------

test("checkKey", () => {
  assert.equal(checkKey({ baseUrl: BASE, config: {} }, "abc-123"), undefined);
  assert.equal(checkKey({ baseUrl: PREFIXED, config: {} }, "abc-123"), undefined);
  assert.ok(checkKey({ baseUrl: BASE, config: {} }, " ").error);
  assert.ok(checkKey({ baseUrl: BASE, config: {} }, "a b").error);
  assert.ok(checkKey({ baseUrl: BASE + "/?x=1", config: {} }, "abc").error);
});

test("CHANGELOG versions follow meta.version", () => {
  for (const name of ["CHANGELOG.md", "CHANGELOG.zh-CN.md"]) {
    const text = readFileSync(new URL(name, ROOT), "utf8");
    assert.ok(text.includes('version: "' + meta.version + '"'), name);
    assert.ok(text.includes('plugin: "' + meta.key + '"'), name);
    assert.ok(text.includes("## [" + meta.version + "]"), name);
  }
});

test("README lists every declared model", () => {
  for (const name of ["README.md", "README.zh-CN.md"]) {
    const text = readFileSync(new URL(name, ROOT), "utf8");
    for (const id of MODEL_IDS) assert.ok(text.includes("`" + id + "`"), name + ": " + id);
  }
});

test("refreshing a signed URL never swaps the stored video for another task", () => {
  const old = globalThis.utils;
  const ctx = { baseUrl: BASE, upstreamTaskId: "cgt-A", artifactKey: "video", apiKey: "k", data: { ...meteredVideo, id: "cgt-A" } };
  try {
    for (const id of ["cgt-B", undefined, ["cgt-A"]]) {
      globalThis.utils = { fetch() { return { status: 200, body: { id, content: { video_url: "https://cdn.example/wrong.mp4" } } }; } };
      assert.equal(buildContentRequest(ctx).url, meteredVideo.content.video_url);
      assert.throws(() => buildContentRequest({ ...ctx, data: { ...ctx.data, id: "cgt-B" } }), /artifact_not_found/);
    }
  } finally { globalThis.utils = old; }
});

test("video download refreshes signed URLs without leaking credentials to storage", () => {
  const old = globalThis.utils;
  const requests = [];
  globalThis.utils = { fetch(req) { requests.push(req); return { status: 200, body: { id: "cgt-1", content: { video_url: "https://cdn.example/fresh.mp4" } } }; } };
  try {
    const got = buildContentRequest({ baseUrl: PREFIXED, upstreamTaskId: "cgt-1", artifactKey: "video", apiKey: "k", clientRequest: { method: "GET" }, data: { content: { video_url: "https://cdn.example/old.mp4" } } });
    assert.equal(requests[0].url, BASE + "/api/v3/contents/generations/tasks/cgt-1");
    assert.equal(requests[0].headers.Authorization, "Bearer k");
    assert.deepEqual(got, { url: "https://cdn.example/fresh.mp4", method: "GET", credentialless: true });
  } finally { globalThis.utils = old; }
});

test("hooks do not mutate their arguments", () => {
  const frozen = driver({ model: IMG, prompt: "x", image: ["https://x/a.png"] });
  buildSubmitRequest(frozen);
  extractUsage(frozen);
  const vid = driver({ model: VID, prompt: "x", metadata: { content: [{ type: "video_url", video_url: { url: "https://x/v.mp4" } }] } });
  buildSubmitRequest(vid);
  extractUsage(vid);
  convertRequest(ectx(), deepFreeze({ model: EMB, stream: false, body: { model: EMB, input: ["a", "b"] } }));
});

 test("media rejects unknown fields and unsafe types before upstream submission", () => {
  for (const bad of [{file_id: "x"}, {callback_url: "https://x"}, {prompt: []}]) assert.throws(() => buildSubmitRequest(driver({model: IMG, prompt: "x", ...bad})));
  for (const bad of [{duration: 31}, {duration: "4"}, {seed: []}, {ratio: []}, {callback_url: "https://x"}, {file_id: "x"}]) {
   assert.throws(() => buildSubmitRequest(driver({model: VID, vendorBody: {model: VID, content: [{type:"text",text:"x"}], ...bad}})));
  }
  assert.throws(() => videoDecode({model:VID,prompt:"x",seconds:[4]}), /seconds/);
  assert.throws(() => videoDecode({model:VID,prompt:"x",images:{}}), /images/);
 });

// --- upstream type: OpenAI-compatible relay ---------------------------------

const RELAY = "https://relay.example.com/openai";
const RELAY_CONFIG = { upstreamType: "openai" };
const relayDriver = (requestBody, extra) => driver(requestBody, Object.assign({ baseUrl: RELAY, config: RELAY_CONFIG }, extra || {}));
const relayCtx = (path, state) => deepFreeze({ baseUrl: RELAY, path: path, config: RELAY_CONFIG, state: state === undefined ? null : state });
const RELAY_IMG = "doubao-seedream-5-0-flash-260915";

test("upstream type channel setting", () => {
  const field = meta.channelConfig.properties.upstreamType;
  assert.equal(meta.channelConfig.type, "object");
  assert.equal(field.type, "string");
  assert.deepEqual(field.enum, ["ark", "openai"]);
  assert.equal(field.default, "ark");
  assert.equal(field.enumTitles.length, field.enum.length);
  for (const text of [field.title, field.description].concat(field.enumTitles)) assert.ok(text.en && text.zh);
  assert.equal(plugin.upstreamType({ config: {} }), "ark");
  assert.equal(plugin.upstreamType({}), "ark");
  assert.equal(plugin.upstreamType({ config: { upstreamType: "ark" } }), "ark");
  assert.equal(plugin.upstreamType({ config: { upstreamType: "bogus" } }), "ark");
  assert.equal(plugin.upstreamType({ config: RELAY_CONFIG }), "openai");
});

test("the Ark upstream type behaves exactly like no setting", () => {
  const img = { model: IMG, prompt: "a cat", size: "2K" };
  const vid = { model: VID, prompt: "a boat", seconds: "4", metadata: { resolution: "480p" } };
  for (const base of [BASE, PREFIXED]) {
    const ark = { config: { upstreamType: "ark" }, baseUrl: base };
    const none = { config: {}, baseUrl: base };
    for (const path of TEXT_PATHS) {
      const req = { path: path, upstreamPath: "", model: "m", stream: false, body: { model: "m" }, headers: {} };
      assert.deepEqual(prepareRequest(Object.assign({ path: path }, ark), req), prepareRequest(Object.assign({ path: path }, none), req));
    }
    assert.deepEqual(buildSubmitRequest(driver(img, ark)), buildSubmitRequest(driver(img, none)));
    assert.deepEqual(buildSubmitRequest(driver(vid, ark)), buildSubmitRequest(driver(vid, none)));
    assert.deepEqual(extractUsage(driver(vid, ark)), extractUsage(driver(vid, none)));
    assert.deepEqual(checkKey(ark, "abc"), checkKey(none, "abc"));
  }
});

test("relay: text requests go to the relay's OpenAI paths", () => {
  for (const path of ["/v1/chat/completions", "/v1/responses", "/v1/messages"]) {
    const req = deepFreeze({ path: path, upstreamPath: "", model: "doubao-seed-2-1-lite-260915", stream: true, body: { model: "doubao-seed-2-1-lite-260915" }, headers: {} });
    assert.deepEqual(prepareRequest(relayCtx(path), req), { url: RELAY + path });
    assert.deepEqual(prepareRequest(deepFreeze({ baseUrl: "http://relay.local:8080/", path: path, config: RELAY_CONFIG }), req), { url: "http://relay.local:8080" + path });
  }
  assert.throws(() => prepareRequest(relayCtx("/v1/rerank"), { path: "/v1/rerank", body: {} }), /relay address/);
});

test("relay: embeddings pass through unchanged and keep the relay's usage", () => {
  const body = { model: EMB, input: ["a", "b"], encoding_format: "float", dimensions: 512 };
  const req = convertRequest(relayCtx("/v1/embeddings"), deepFreeze({ model: EMB, stream: false, body: body }));
  assert.deepEqual(req, { url: RELAY + "/v1/embeddings", method: "POST", body: body, stream: false, state: { kind: "relay" } });
  const mapped = convertRequest(relayCtx("/v1/embeddings"), deepFreeze({ model: "upstream-emb", stream: false, body: body }));
  assert.equal(mapped.body.model, "upstream-emb");
  const reply = { object: "list", model: EMB, data: [{ object: "embedding", index: 0, embedding: [0.1] }, { object: "embedding", index: 1, embedding: [0.2] }], usage: { prompt_tokens: 7, total_tokens: 7 } };
  assert.deepEqual(convertResponse(relayCtx("/v1/embeddings", req.state), { status: 200, headers: {}, body: JSON.stringify(reply) }), { body: reply, contentType: "application/json" });
  const err = convertResponse(relayCtx("/v1/embeddings", req.state), { status: 429, headers: {}, body: JSON.stringify({ error: { message: "slow down", code: "rate_limit" } }) });
  assert.deepEqual(err, { error: { status: 429, message: "relay: slow down", type: "upstream_error", code: "rate_limit" } });
  assert.equal(convertResponse(relayCtx("/v1/embeddings", req.state), { status: 200, headers: {}, body: "oops" }).error.status, 502);
});

test("relay: fetch models returns the relay's list as it is", () => {
  const first = convertResponse(relayCtx("/v1/models"), { status: 404, headers: {}, body: "" });
  assert.deepEqual(first, { next: { url: RELAY + "/v1/models", method: "GET" }, state: { kind: "models" } });
  const list = JSON.stringify({ object: "list", data: [{ id: "gpt-x" }, { id: "doubao-seedance-2-0-260128" }, { id: "gpt-x" }, { id: "" }] });
  const got = convertResponse(relayCtx("/v1/models", { kind: "models" }), { status: 200, headers: {}, body: list });
  assert.deepEqual(got.body.data.map((m) => m.id), ["gpt-x", "doubao-seedance-2-0-260128"]);
  assert.ok(got.body.data.every((m) => m.owned_by === "openai-compatible"));
  const denied = convertResponse(relayCtx("/v1/models", { kind: "models" }), { status: 401, headers: {}, body: JSON.stringify({ error: { message: "bad key" } }) });
  assert.equal(denied.error.status, 401);
  assert.match(denied.error.message, /bad key/);
});

test("relay: images go to the relay's OpenAI image path with the model unchanged", () => {
  const reqBody = { model: RELAY_IMG, prompt: "a cat", size: "1K" };
  const built = buildSubmitRequest(relayDriver(reqBody));
  assert.equal(built.url, RELAY + "/v1/images/generations");
  assert.equal(built.headers.Authorization, "Bearer test-key");
  assert.deepEqual(built.body, buildSubmitRequest(driver(reqBody)).body);
  assert.equal(built.body.model, RELAY_IMG);
  assert.equal(built.responseType, undefined);
  const mapped = buildSubmitRequest(relayDriver(reqBody, { upstreamModel: "relay-seedream" }));
  assert.equal(mapped.body.model, "relay-seedream");
  assert.throws(() => buildSubmitRequest(relayDriver(Object.assign({}, reqBody, { stream: true }))), /stream is not supported/);
  assert.deepEqual(extractUsage(relayDriver(reqBody)), extractUsage(driver(reqBody)));
});

test("relay: image replies without sizes settle at the requested tier", () => {
  const reply = { created: 1, data: [{ url: "https://cdn.example/1.png" }, { b64_json: "AAAA" }], usage: { total_tokens: 10 } };
  for (const [size, facts] of [["1K", { images_up_to_1_5k: 2, images_above_1_5k: 0 }], ["2K", { images_up_to_1_5k: 0, images_above_1_5k: 2 }], ["1600x1600", { images_up_to_1_5k: 2, images_above_1_5k: 0 }]]) {
    const ctx = relayDriver({ model: RELAY_IMG, prompt: "a cat", size: size });
    const parsed = parseSubmitResponse(ctx, deepFreeze({ statusCode: 200, headers: {}, body: reply }));
    assert.deepEqual(parsed.immediate, { status: "SUCCESS", progress: "100%", url: "https://cdn.example/1.png" });
    assert.deepEqual(extractUsageOnComplete(ctx, { status: "SUCCESS" }, parsed.taskData), facts, size);
  }
  const sized = { data: [{ url: "https://cdn.example/1.png", size: "2048x2048" }] };
  const ctx = relayDriver({ model: RELAY_IMG, prompt: "a cat", size: "1K" });
  assert.deepEqual(parseSubmitResponse(ctx, { statusCode: 200, headers: {}, body: sized }).taskData, sized);
  assert.throws(() => parseSubmitResponse(ctx, { statusCode: 200, headers: {}, body: { data: [] } }), /no images/);
});

test("relay: Seedance video is refused before anything is reserved or sent", () => {
  const vid = { model: VID, prompt: "a boat", seconds: "4" };
  assert.throws(() => extractUsage(relayDriver(vid)), /not available .*OpenAI-compatible relay/);
  assert.throws(() => buildSubmitRequest(relayDriver(vid)), /not available .*OpenAI-compatible relay/);
  const nativeBody = { model: VID, vendorBody: { model: VID, content: [{ type: "text", text: "x" }] } };
  assert.throws(() => buildSubmitRequest(relayDriver(nativeBody)), /not available/);
});

test("relay: another New API gateway keeps its own paths", () => {
  const img = { model: IMG, prompt: "a cat", size: "2K" };
  const vid = { model: VID, prompt: "a boat", seconds: "4" };
  const viaGw = (body) => driver(body, { baseUrl: "http://middle.example:3000", apiKey: "sk-gw", authHeader: "Bearer sk-gw", upstream: { kind: "new_api" }, config: RELAY_CONFIG });
  assert.deepEqual(buildSubmitRequest(viaGw(img)), buildSubmitRequest(gateway(img)));
  assert.deepEqual(buildSubmitRequest(viaGw(vid)), buildSubmitRequest(gateway(vid)));
});

test("relay: checkKey wants the relay's address", () => {
  for (const base of [BASE, "https://ark.cn-shanghai.volces.com", "https://volces.com:443/x"]) {
    const res = checkKey({ baseUrl: base, config: RELAY_CONFIG }, "sk-relay");
    assert.ok(res && res.error && /relay/.test(res.error.en) && res.error.zh, base);
  }
  assert.equal(checkKey({ baseUrl: RELAY, config: RELAY_CONFIG }, "sk-relay"), undefined);
  assert.equal(checkKey({ baseUrl: "https://notvolces.com", config: RELAY_CONFIG }, "sk-relay"), undefined);
  assert.ok(checkKey({ baseUrl: RELAY, config: RELAY_CONFIG }, " ").error);
});

test("relay hooks do not mutate their arguments", () => {
  const img = relayDriver({ model: RELAY_IMG, prompt: "x", size: "1K" });
  buildSubmitRequest(img);
  parseSubmitResponse(img, deepFreeze({ statusCode: 200, headers: {}, body: { data: [{ url: "https://cdn.example/1.png" }] } }));
  convertRequest(relayCtx("/v1/embeddings"), deepFreeze({ model: EMB, stream: false, body: { model: EMB, input: "a" } }));
});
