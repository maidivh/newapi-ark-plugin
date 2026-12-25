---
locale: en
translations:
  zh-CN: README.zh-CN.md
---

# Volcengine Ark

**English** | [简体中文](README.zh-CN.md)

Serves Volcengine Ark (火山方舟) text, embedding, Seedream image and Seedance video models from ONE new-api channel with an Ark API key.

- Text: OpenAI chat completions, OpenAI Responses and Claude Messages, passed through unchanged, streaming included.
- Embeddings: OpenAI embeddings on Ark's multimodal embedding model (text, and Ark's image or video input objects).
- Images: OpenAI images (generations and edits) and Ark's own image endpoint, for Seedream 5.5, 5.0 pro, 5.0 flash and 4.0.
- Video: OpenAI videos and Ark's own task endpoints, for Seedance 2.6, 2.6 Flash, 2.5, 2.5 flash, 2.0, 2.0 fast and 2.0 mini.

The channel can also point at an OpenAI-compatible relay instead of Ark (see Upstream type).

Requires new-api v1.0.0-rc.50 or later (provider plugins with usage profiles). The plugin key is `byaiden_ark`.

## Channel setup

1. Install the plugin, then add ONE channel of type Task Plugin and bind it to this plugin. Selecting the plugin fills the channel model list with every model below.
2. Key: an Ark API key from the Ark console (API Key management). Upstream type (channel setting) stays `Volcengine Ark`; for a relay see Upstream type below.
3. Base URL: leave it empty for the Ark API in Beijing (`https://ark.cn-beijing.volces.com`). The default paths are used:

| Endpoint | Ark path |
| --- | --- |
| Chat completions | `/api/v3/chat/completions` |
| Responses | `/api/v3/responses` |
| Claude Messages | `/api/compatible/v1/messages` |
| Embeddings | `/api/v3/embeddings/multimodal` |
| Model list | `/api/v3/models` |
| Images | `/api/v3/images/generations` |
| Video | `/api/v3/contents/generations/tasks` |

   A Base URL with a path, for example `https://ark-proxy.example.com/ark`, is used as the API prefix of the text endpoints: chat completions and Responses go to `PREFIX/v3/...`, Claude Messages to `PREFIX/v1/messages`, embeddings to `PREFIX/v3/embeddings/multimodal` and the model list to `PREFIX/v3/models`. Text requests then never fall back to the default paths. Images and video always use the default paths above at the Base URL host. Enter only the host for the default API; do not append `/api/v3`.
4. Fetch models: on the default address the channel lists the text and embedding models Ark returns for your key plus every image and video model of this plugin; with a prefixed Base URL it lists what that address returns. On the default address, known unsupported modalities are left out. A prefixed address preserves the upstream catalog, so administrators should keep only the models their endpoint serves.
5. Other text models: the text endpoints pass any model name through, so add any Ark model ID or endpoint ID (`ep-...`) to the channel, or publish your own name and map it in the model mapping (`{"my-model": "doubao-seed-2-1-pro-260915"}`). Image and video requests must use one of the image or video models below, or a name mapped to one.
6. Set prices (see Billing). The channel test sends a chat request; pick a text model for it.

The built-in `doubao` plugin serves some of the same Seedance and Seedream models on the built-in Volcengine channel types. Both can be installed; the channel chosen for a request decides which plugin runs it.

## Upstream type

The channel setting **Upstream type** chooses where the channel sends requests:

| | Volcengine Ark (default) | OpenAI-compatible relay |
| --- | --- | --- |
| Base URL | empty or the Ark host; a path is the text prefix (Channel setup step 3) | the relay root without `/v1`, for example `https://relay.example.com` |
| Key | Ark API key | the relay's key, sent as `Authorization: Bearer` |
| Text | the Ark paths above | the relay's `/v1/chat/completions`, `/v1/responses` and `/v1/messages`, body and model name as sent, streaming included |
| Embeddings | Ark multimodal embeddings | the relay's `/v1/embeddings`, request as sent |
| Images | Ark's `/api/v3/images/generations` | the relay's `/v1/images/generations` with the same body (Ark fields included); no streaming |
| Video | Ark's task endpoints | not available: Seedance requests are refused with an error and not billed |
| Fetch models | Ark's list, filtered, plus every image and video model | the relay's `/v1/models` list as it is |

On a relay, text and embeddings are billed from the usage the relay reports, as on any OpenAI channel. Images use the same task facts and expressions as on Ark: OpenAI image replies carry no per-image size, so each delivered image is billed at the tier of the requested `size` (2K when none is sent), and `input_images` counts the reference images sent. Claude Messages needs a relay that serves `/v1/messages`. Saving a relay channel whose Base URL is an Ark address (`volces.com`) is refused with a message saying what to change. On a New API channel (Through another New API gateway) the setting does not apply.

## Models and endpoints

| Kind | Models |
| --- | --- |
| Text | `doubao-seed-evolving`, `doubao-seed-2-1-pro-260915`, `doubao-seed-2-1-lite-260915`, `doubao-seed-2-1-turbo-260628`, `doubao-seed-2-0-lite-260428`, `doubao-seed-2-0-mini-260428`, `doubao-seed-character-260628`, `deepseek-v4-1-flash-261017`, `deepseek-v4-1-flash-economy-261017`, `deepseek-v4-pro-ga-260813`, `deepseek-v4-flash-ga-260731`, `glm-5-3-flash-260828`, `glm-5-2-260617`, `kimi-k3-1-pro-261024`, and any other text model added by name |
| Embeddings | `doubao-embedding-vision-251215` |
| Images | `doubao-seedream-5-5-261028`, `doubao-seedream-5-0-pro-260628`, `doubao-seedream-5-0-flash-260915`, `doubao-seedream-4-0-20260415` |
| Video | `doubao-seedance-2-6-261215`, `doubao-seedance-2-6-flash-261215`, `doubao-seedance-2-5-260628`, `doubao-seedance-2-5-flash-261115`, `doubao-seedance-2-0-260128`, `doubao-seedance-2-0-fast-260128`, `doubao-seedance-2-0-mini-260615` |

| Endpoint | Models |
| --- | --- |
| `POST /v1/chat/completions`, `POST /v1/responses`, `POST /v1/messages` | text |
| `POST /v1/embeddings` | embeddings |
| `POST /v1/images/generations`, `POST /v1/images/edits` | images |
| `POST /api/v3/images/generations` (Ark body, streaming allowed) | images |
| `POST /v1/videos`, `GET /v1/videos/{id}`, `GET /v1/videos/{id}/content` | video |
| `POST /api/v3/contents/generations/tasks`, `GET /api/v3/contents/generations/tasks/{id}` (Ark body) | video |

The Ark paths are also served under `/byaiden_ark/...` and accept the gateway token as `Authorization: Bearer` only.

Text requests reach Ark unchanged: vendor options such as `thinking`, `reasoning_effort` or Claude `thinking` pass as sent, and new-api bills the usage Ark reports.

### Embeddings

`input` is a string, a list of strings (up to 33, one Ark request each, one vector each), or a list of Ark input objects (`{"type": "text", "text": ...}`, `{"type": "image_url", "image_url": {"url": ...}}`, `{"type": "video_url", ...}`) that Ark turns into ONE vector. Also `encoding_format` (`float` or `base64`), `dimensions` (1024 or 2048), and Ark's `instructions`, `sparse_embedding` and `multi_embedding`. Token arrays are rejected.

### Images

OpenAI fields: `prompt`, `image` (URLs or `data:image/...;base64` URLs; multipart uploads on edits), `size`, `response_format`, plus Ark's `seed`, `guidance_scale`, `watermark`, `optimize_prompt`, `optimize_prompt_options`, `sequential_image_generation(_options)`, `output_format`, `background`, `layer_decomposition(_options)` and `tools` where the model takes them.

| Model | Sizes | Reference images | Extras |
| --- | --- | --- | --- |
| `doubao-seedream-5-5-261028` | `1K`, `1.5K`, `2K`, or 0.92 to 8.29 MP (up to 2880x2880 or 3840x2160) | up to 10 | layers, `output_format`, `background` (`auto` for transparency) |
| `doubao-seedream-5-0-pro-260628` | `1K`, `1.5K`, `2K`, or 0.92 to 4.62 MP | up to 10 | layers, `output_format`, `background`, fast prompt mode |
| `doubao-seedream-5-0-flash-260915` | `1K`, `1.5K`, `2K`, or 0.92 to 4.62 MP | up to 10 | layers, `output_format`, `background` |
| `doubao-seedream-4-0-20260415` | `1K`, `2K`, `4K`, or 0.92 to 16.7 MP | up to 14 | group images (`sequential_image_generation`), fast prompt mode |

- `n` must be 1: several images come from group generation or layer decomposition. Masks and streaming on `/v1/images` are rejected; the Ark path takes `stream: true` and forwards Ark's image events.
- The gateway returns Ark's image links, or base64 with `response_format: b64_json`.

### Video

OpenAI fields: `prompt`, `seconds` (or `duration`; `-1` lets the model choose), `size` or `resolution` (`480p`, `720p`, `1080p`, `4k`), `ratio`, `image` / `images` / `input_reference` (URLs, sent as reference images), `generate_audio`, `watermark`, `seed`, `return_last_frame`. `metadata` takes the documented generation fields; `metadata.content` takes reference video and audio items. Draft reuse and video editing tasks are not supported.

| Model | Resolutions | Seconds |
| --- | --- | --- |
| `doubao-seedance-2-6-261215` | 720p, 1080p, 4k | 4 to 30, or -1 |
| `doubao-seedance-2-6-flash-261215` | 480p, 720p, 1080p | 4 to 30, or -1 |
| `doubao-seedance-2-5-260628` | 480p, 720p, 1080p, 4k | 4 to 30, or -1 |
| `doubao-seedance-2-5-flash-261115` | 480p, 720p | 4 to 30, or -1 |
| `doubao-seedance-2-0-260128` | 480p, 720p, 1080p, 4k | 4 to 15, or -1 |
| `doubao-seedance-2-0-fast-260128`, `doubao-seedance-2-0-mini-260615` | 480p, 720p | 4 to 15, or -1 |

- The resolution is always sent (720p when the request names none) so the reservation matches what Ark renders. A request without a duration sends 5 seconds, or -1 when it carries an input video (Ark may treat it as a video edit, which only accepts -1); -1 reserves the longest duration. Reference video requests reserve additional input seconds and settle on actual usage.
- For a width and height in `size`, the plugin matches both dimensions of an Ark preset in either orientation. Other sizes use the long edge. Set the aspect ratio with `ratio`. Seedance 2.0 estimates 480p at 864×496 for 16:9 and 496×864 for 9:16.
- For generic submissions with `vendorBody`, the native body and its defaults determine duration and aspect ratio. Outer `seconds` and `ratio` fields cannot change the reservation or receipt limit.
- A terminal response (success, failure, cancellation or expiry) must include the queried upstream task ID in `id`. Signed URL refreshes also check the ID and keep the stored link if the check fails.
- A successful receipt needs an HTTP(S) video URL. The plugin checks [Ark's top-level resolution](https://console.volcengine.com/ark/region%3Acn-beijing/docs/get-video-generation-task-api) against the submitted tier. An invalid or conflicting tier triggers another poll. For older jobs without submission state, a top-level tier from a queued or running response with the same upstream ID can constrain validation without changing the price tier. Only jobs missing all these fields fall back to `content.resolution`.
- When no tier is known, usage must fit every supported tier for that model. The original pricing snapshot keeps its tier and reference condition. A high-resolution job that never reports a verifiable tier may eventually fail validation and be refunded. Let pending jobs finish before upgrading when possible.
- Ark reports the same quantity in `usage.completion_tokens` and `usage.total_tokens`. A single valid positive integer within the limit is sufficient. Two different valid counts trigger another poll. When no tier is known, any two different positive integers trigger a retry. Validation allows the reserved seconds plus one second for rounding, at the largest pixel count in the tier and 24 fps. Older jobs without a saved duration use the reported output duration plus the model's maximum input duration. A missing or invalid output duration falls back to the maximum output duration. The allowance never increases the charge.
- Native and OpenAI video queries report usage only on success. They cannot see historical debits. When a larger counter may include reference video and the receipt cannot establish which counter was billed, ordinary queries omit `usage`. Reading a task never changes the charge. OpenAI video responses omit resolution when Ark omits the top-level field.
- When the receipt fails validation, the gateway polls the same task again and withholds the video. Persistent errors lead to failure and refund at the gateway's polling failure limit or task timeout.
- Downloads go through `GET /v1/videos/{id}/content`. Ark's links are signed and expire after 24 hours.

## Billing

The expressions below use the Ark list prices (online inference, mainland China) as plain CNY numbers, for sites that sell 1 USD of quota for 1 CNY. If your site bills in real USD, divide each expression by your rate (for example `/ 7`). Multiply by your margin as needed.

Text and embeddings: price the models as on any OpenAI-compatible channel (model ratio and completion ratio, or an expression on `p` and `c`). new-api bills the tokens Ark reports, streams included. List prices in CNY per million tokens (input / cache hit / output): Seed Evolving and Seed 2.1 pro 6 / 1.2 / 30; Seed 2.1 lite 0.8 / 0.16 / 2.7; Seed 2.1 turbo 3 / 0.6 / 15; Seed 2.0 lite 0.6 / 0.12 / 3.6 and Seed 2.0 mini 0.2 / 0.04 / 2 (inputs up to 32K; longer inputs cost more); Seed character 0.8 / 0.16 / 2; DeepSeek V4.1 flash 1 / 0.02 / 4 off-peak and 2 / 0.04 / 8 at peak (weekdays 09:00 to 12:00 and 14:00 to 18:00 Beijing time), economy 0.8 / 0.016 / 3.2 and 1.6 / 0.032 / 6.4; DeepSeek V4 pro 9 / 0.3 / 27; DeepSeek V4 flash 3 / 0.1 / 9; GLM-5.3 flash 0.8 / 0.23 / 2.8; GLM-5.2 8 / 2 / 28; Kimi K3.1 pro 13 / 1.3 / 68; embedding vision 0.7 per million text tokens (1.8 for image tokens).

Images and video are billed as tasks. Images: `images_up_to_1_5k` and `images_above_1_5k` (delivered images at or below / above 2.61 megapixels), `images_above_4_63m` (Seedream 5.5 only: images above 4.63 megapixels, which are also counted in `images_above_1_5k`), `input_images` and `layer_decomposition`. Video: `tokens` (Ark's billing tokens), `resolution` and `video_input` (`video` when the request has a reference video). The submission reserves an estimate and settles on what Ark reports (`data[].size` and `usage.input_images` for images, `usage.completion_tokens` for video). Use the expression billing mode:

| Model | Expression (CNY list price numbers) |
| --- | --- |
| `doubao-seedream-5-5-261028` | `tier("base", u("images_up_to_1_5k") * 0.13 + u("images_above_1_5k") * 0.23 + u("images_above_4_63m") * 0.29 + u("input_images") * 0.05)` |
| `doubao-seedream-5-0-pro-260628` | `u("layer_decomposition") == true ? tier("layers", u("images_up_to_1_5k") * 0.15 + u("images_above_1_5k") * 0.3) : tier("base", u("images_up_to_1_5k") * 0.3 + u("images_above_1_5k") * 0.6 + u("input_images") * 0.02)` |
| `doubao-seedream-5-0-flash-260915` | `tier("base", u("images_up_to_1_5k") * 0.12 + u("images_above_1_5k") * 0.12)` |
| `doubao-seedream-4-0-20260415` | `tier("base", u("images_up_to_1_5k") * 0.2 + u("images_above_1_5k") * 0.2)` |
| `doubao-seedance-2-6-261215` | `u("resolution") == "4k" && u("video_input") == "video" ? tier("4k video", u("tokens") * 19 / 1000000) : u("resolution") == "4k" && u("video_input") == "none" ? tier("4k", u("tokens") * 31 / 1000000) : u("resolution") == "1080p" && u("video_input") == "video" ? tier("1080p video", u("tokens") * 46 / 1000000) : u("resolution") == "1080p" && u("video_input") == "none" ? tier("1080p", u("tokens") * 77 / 1000000) : u("resolution") == "720p" && u("video_input") == "video" ? tier("720p video", u("tokens") * 42 / 1000000) : tier("720p", u("tokens") * 70 / 1000000)` |
| `doubao-seedance-2-6-flash-261215` | `u("resolution") == "1080p" && u("video_input") == "video" ? tier("1080p video", u("tokens") * 15 / 1000000) : u("resolution") == "1080p" && u("video_input") == "none" ? tier("1080p", u("tokens") * 25 / 1000000) : u("resolution") == "720p" && u("video_input") == "video" ? tier("720p video", u("tokens") * 17 / 1000000) : u("resolution") == "720p" && u("video_input") == "none" ? tier("720p", u("tokens") * 28 / 1000000) : u("resolution") == "480p" && u("video_input") == "video" ? tier("480p video", u("tokens") * 19 / 1000000) : tier("480p", u("tokens") * 31 / 1000000)` |
| `doubao-seedance-2-5-260628` | `u("resolution") == "4k" && u("video_input") == "video" ? tier("4k video", u("tokens") * 19 / 1000000) : u("resolution") == "4k" && u("video_input") == "none" ? tier("4k", u("tokens") * 31 / 1000000) : u("resolution") == "1080p" && u("video_input") == "video" ? tier("1080p video", u("tokens") * 46 / 1000000) : u("resolution") == "1080p" && u("video_input") == "none" ? tier("1080p", u("tokens") * 77 / 1000000) : u("resolution") == "720p" && u("video_input") == "video" ? tier("720p video", u("tokens") * 42 / 1000000) : u("resolution") == "720p" && u("video_input") == "none" ? tier("720p", u("tokens") * 70 / 1000000) : u("resolution") == "480p" && u("video_input") == "video" ? tier("480p video", u("tokens") * 42 / 1000000) : tier("480p", u("tokens") * 70 / 1000000)` |
| `doubao-seedance-2-5-flash-261115` | `u("video_input") == "video" ? tier("video", u("tokens") * 28 / 1000000) : tier("base", u("tokens") * 46 / 1000000)` |
| `doubao-seedance-2-0-260128` | `u("resolution") == "4k" && u("video_input") == "video" ? tier("4k video", u("tokens") * 16 / 1000000) : u("resolution") == "4k" && u("video_input") == "none" ? tier("4k", u("tokens") * 26 / 1000000) : u("resolution") == "1080p" && u("video_input") == "video" ? tier("1080p video", u("tokens") * 31 / 1000000) : u("resolution") == "1080p" && u("video_input") == "none" ? tier("1080p", u("tokens") * 51 / 1000000) : u("resolution") == "720p" && u("video_input") == "video" ? tier("720p video", u("tokens") * 28 / 1000000) : u("resolution") == "720p" && u("video_input") == "none" ? tier("720p", u("tokens") * 46 / 1000000) : u("resolution") == "480p" && u("video_input") == "video" ? tier("480p video", u("tokens") * 28 / 1000000) : tier("480p", u("tokens") * 46 / 1000000)` |
| `doubao-seedance-2-0-fast-260128` | `u("video_input") == "video" ? tier("video", u("tokens") * 22 / 1000000) : tier("base", u("tokens") * 37 / 1000000)` |
| `doubao-seedance-2-0-mini-260615` | `u("video_input") == "video" ? tier("video", u("tokens") * 14 / 1000000) : tier("base", u("tokens") * 23 / 1000000)` |

Seedance 2.6 and 2.6 Flash use the [Ark list prices](https://console.volcengine.com/ark/region%3Acn-beijing/docs/model-pricing) per million tokens by output resolution and reference video input, excluding temporary discounts. Automatic duration reserves 30 seconds of output. A reference video adds a reservation for up to 30 seconds of input. Ark already applies any minimum usage to the reported `usage.completion_tokens` used for settlement.

Each expression shows as a price table on the model marketplace. Seedream 5.5 has three output prices: CNY 0.13 up to 2.61 MP, 0.23 up to 4.63 MP and 0.52 up to 8.30 MP. An image above 4.63 MP counts in both `images_above_1_5k` and `images_above_4_63m`, so its 0.29 is the surcharge on top of 0.23 (0.23 + 0.29 = 0.52). With layer decomposition each layer is counted at its own size. A channel still using the 1.1.x Seedream 5.5 expression (without `images_above_4_63m`) bills such images at 0.23, CNY 0.29 under the list price per image, until you replace it with the expression above. Newer new-api builds ship a built-in `doubao` plugin that also declares `doubao-seedream-5-5-261028` without `images_above_4_63m`, so the model-level (default) price refuses this expression there: save it as this plugin's own price for the model (the plugin's tab in the model's price settings, set separately for this provider) and leave the model-level price as it is. Price sync between gateways does not copy plugin prices, so set it on every gateway that serves the model. Seedream 5.0 pro charges reference images from the second one; its expression charges every reference image at 0.02 so that it can show as a table, which is CNY 0.02 more than Ark's list price for a request with reference images (layer decomposition takes exactly one input image, which is free, so the layers tier has no reference image price). Seedream 5.0 flash and 4.0 do not charge reference images. Ark bills Seedance tokens as (input video seconds + output seconds) × width × height × 24 / 1024, with a minimum when the input has a video; a 5-second 480p 16:9 video on Seedance 2.0 mini is about CNY 1.16.

## Example

```bash
curl https://your-gateway.example/v1/chat/completions \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "doubao-seed-2-1-lite-260915", "messages": [{"role": "user", "content": "Hello"}], "stream": true}'
```

```bash
curl https://your-gateway.example/v1/images/generations \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "doubao-seedream-5-0-flash-260915", "prompt": "An orange cat on a windowsill, line drawing", "size": "1K"}'
```

```bash
curl https://your-gateway.example/v1/videos \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "doubao-seedance-2-0-mini-260615", "prompt": "A paper boat drifting on a pond", "seconds": "4", "resolution": "480p", "ratio": "16:9"}'
```

Poll `GET /v1/videos/TASK_ID` until `status` is `completed`, then download `GET /v1/videos/TASK_ID/content`.

## Through another New API gateway

When one gateway (outer) forwards to another one (middle) that holds the Ark channel, install this plugin on both:

- Middle gateway: the Task Plugin channel from Channel setup, with its own task prices.
- Outer gateway: a **New API** channel (type 60) with the middle gateway's address as Base URL, one of its tokens as key, and this plugin picked under upstream task plugins. Add the image and video models to the channel.

The outer plugin sends requests to the middle gateway's Ark routes under `/byaiden_ark/...` with the gateway token. Video downloads use its `/v1/tasks/{id}/artifacts/video/content` endpoint with the token. Image links come from Ark. Text and embedding requests use the ordinary New API channel.

Upgrade the plugin on each gateway and preserve query parameters. The outer gateway polls `/byaiden_ark/api/v3/contents/generations/tasks/{id}?ark_usage=receipt`. The plugin adds this parameter only between gateways. When a successful receipt contains two different positive integer counts, this mode preserves both for the outer gateway to validate against its own submission. These raw counters do not establish the amount charged. Each gateway applies its own pricing.

## Limits

- Not served: 3D generation, the smart router, translation-only models, batch inference, Ark's file and context APIs, and the Responses sub-endpoints (`GET` / `DELETE /v1/responses/{id}`).
- Not included: models Ark has retired or is retiring (Seedance 1.0 pro and pro fast, Seedance 1.0 lite, Seedream 4.5, Seedream 5.0 lite, Seedream 4.0 250828, Seed 2.0 pro / lite / mini 260215, Seed 2.0 code preview, DeepSeek V4 pro 260425, the text-only embedding models). Their names still pass through the text endpoints until Ark shuts them down.
- Image generation is not idempotent: a client retry generates and bills again. The gateway waits up to `TASK_PLUGIN_PROTOCOL_TIMEOUT_SECONDS` (600 seconds by default) for an image.
- Ark result links expire after 24 hours; download results promptly.
- Requests Ark rejects, and image or video tasks that fail, are not billed. Video tasks are billed when submitted and settled when they finish.
- `callback_url`, masks and wrongly typed fields are rejected with an error instead of being dropped.

Sources: [Models](https://ark.volcengine.com/region:cn-beijing/docs/model-list) · [Pricing](https://ark.volcengine.com/region:cn-beijing/docs/model-pricing) · [Retirements](https://ark.volcengine.com/region:cn-beijing/docs/model-deprecation-notice)
