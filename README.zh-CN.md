---
locale: zh-CN
---

# 火山方舟

[English](README.md) | **简体中文**

用一个 new-api 渠道和一个方舟 API Key 接入火山方舟（Volcengine Ark）的文本、向量、Seedream 图片和 Seedance 视频模型。

- 文本：OpenAI Chat Completions、OpenAI Responses 和 Claude Messages，原样透传，支持流式。
- 向量：OpenAI Embeddings，走方舟多模态向量模型（文本，以及方舟的图片、视频输入对象）。
- 图片：OpenAI 图片接口（生成与编辑）和方舟原生图片接口，支持 Seedream 5.5、5.0 pro、5.0 flash 和 4.0。
- 视频：OpenAI 视频接口和方舟原生任务接口，支持 Seedance 2.6、2.6 Flash、2.5、2.5 flash、2.0、2.0 fast 和 2.0 mini。

渠道也可以改为对接 OpenAI 兼容中转而非方舟（见“上游类型”）。

需要 new-api v1.0.0-rc.50 或更高版本（支持 provider 插件与 usage profiles）。插件 key 为 `byaiden_ark`。

## 渠道设置

1. 安装插件后，新建一个类型为“任务插件”的渠道并绑定本插件。选择插件后，渠道模型列表会填入下方全部模型。
2. Key：方舟控制台“API Key 管理”中的方舟 API Key。上游类型（渠道设置）保持“火山方舟”；对接中转见下方“上游类型”。
3. Base URL：留空即使用北京地域的方舟 API（`https://ark.cn-beijing.volces.com`），使用以下默认路径：

| 接口 | 方舟路径 |
| --- | --- |
| Chat Completions | `/api/v3/chat/completions` |
| Responses | `/api/v3/responses` |
| Claude Messages | `/api/compatible/v1/messages` |
| Embeddings | `/api/v3/embeddings/multimodal` |
| 模型列表 | `/api/v3/models` |
| 图片 | `/api/v3/images/generations` |
| 视频 | `/api/v3/contents/generations/tasks` |

   带路径的 Base URL（例如 `https://ark-proxy.example.com/ark`）会作为文本接口的 API 前缀：Chat Completions 和 Responses 发往 `PREFIX/v3/...`，Claude Messages 发往 `PREFIX/v1/messages`，Embeddings 发往 `PREFIX/v3/embeddings/multimodal`，模型列表取自 `PREFIX/v3/models`。此时文本请求绝不会回落到默认路径。图片和视频始终使用上表的默认路径（Base URL 的主机）。默认 API 只填主机地址，不要追加 `/api/v3`。
4. 获取模型列表：默认地址下，渠道列出方舟为该 Key 返回的文本与向量模型，再加上本插件的全部图片和视频模型；带路径的 Base URL 则列出该地址返回的模型。默认地址过滤已知的不支持模态；带路径的地址保留上游目录，管理员应只保留该入口可用的模型。
5. 其他文本模型：文本接口透传任意模型名，可把任意方舟 Model ID 或接入点 ID（`ep-...`）加到渠道，或者在模型映射中把自定义名称映射过去（`{"my-model": "doubao-seed-2-1-pro-260915"}`）。图片和视频请求必须使用下方的图片或视频模型，或映射到它们的名称。
6. 设置价格（见“计费”）。渠道测试会发送一条对话请求，请选择文本模型测试。

内置的 `doubao` 插件在内置火山引擎渠道类型上提供部分同名的 Seedance 和 Seedream 模型。两者可以同时安装，请求选中哪个渠道就由哪个插件处理。

## 上游类型

渠道设置 **上游类型** 决定渠道把请求发往哪里：

| | 火山方舟（默认） | OpenAI 兼容中转 |
| --- | --- | --- |
| Base URL | 留空或方舟主机；带路径时作为文本前缀（见渠道设置第 3 步） | 中转根地址，不带 `/v1`，例如 `https://relay.example.com` |
| Key | 方舟 API Key | 中转的 Key，以 `Authorization: Bearer` 发送 |
| 文本 | 上文的方舟路径 | 中转的 `/v1/chat/completions`、`/v1/responses` 和 `/v1/messages`，请求体和模型名原样发送，支持流式 |
| 向量 | 方舟多模态向量 | 中转的 `/v1/embeddings`，请求原样发送 |
| 图片 | 方舟 `/api/v3/images/generations` | 中转的 `/v1/images/generations`，请求体相同（含方舟字段）；不支持流式 |
| 视频 | 方舟任务接口 | 不可用：Seedance 请求直接报错，不计费 |
| 获取模型列表 | 方舟列表（过滤后）加全部图片和视频模型 | 中转 `/v1/models` 返回的列表，原样保留 |

使用中转时，文本和向量按中转返回的 usage 计费，与普通 OpenAI 渠道相同。图片使用与方舟相同的任务计费字段和表达式：OpenAI 图片回复不含每张图的尺寸，因此每张交付的图片按请求的 `size` 所在档位计费（未传时为 2K），`input_images` 为发送的参考图数量。Claude Messages 需要中转支持 `/v1/messages`。中转渠道的 Base URL 若为方舟地址（`volces.com`），保存时会被拒绝并提示如何修改。在 New API 渠道上（见“经由另一个 New API 网关”）此设置不生效。

## 模型与接口

| 类别 | 模型 |
| --- | --- |
| 文本 | `doubao-seed-evolving`、`doubao-seed-2-1-pro-260915`、`doubao-seed-2-1-lite-260915`、`doubao-seed-2-1-turbo-260628`、`doubao-seed-2-0-lite-260428`、`doubao-seed-2-0-mini-260428`、`doubao-seed-character-260628`、`deepseek-v4-1-flash-261017`、`deepseek-v4-1-flash-economy-261017`、`deepseek-v4-pro-ga-260813`、`deepseek-v4-flash-ga-260731`、`glm-5-3-flash-260828`、`glm-5-2-260617`、`kimi-k3-1-pro-261024`，以及按名称加入的其他文本模型 |
| 向量 | `doubao-embedding-vision-251215` |
| 图片 | `doubao-seedream-5-5-261028`、`doubao-seedream-5-0-pro-260628`、`doubao-seedream-5-0-flash-260915`、`doubao-seedream-4-0-20260415` |
| 视频 | `doubao-seedance-2-6-261215`、`doubao-seedance-2-6-flash-261215`、`doubao-seedance-2-5-260628`、`doubao-seedance-2-5-flash-261115`、`doubao-seedance-2-0-260128`、`doubao-seedance-2-0-fast-260128`、`doubao-seedance-2-0-mini-260615` |

| 接口 | 模型 |
| --- | --- |
| `POST /v1/chat/completions`、`POST /v1/responses`、`POST /v1/messages` | 文本 |
| `POST /v1/embeddings` | 向量 |
| `POST /v1/images/generations`、`POST /v1/images/edits` | 图片 |
| `POST /api/v3/images/generations`（方舟原生请求体，可流式） | 图片 |
| `POST /v1/videos`、`GET /v1/videos/{id}`、`GET /v1/videos/{id}/content` | 视频 |
| `POST /api/v3/contents/generations/tasks`、`GET /api/v3/contents/generations/tasks/{id}`（方舟原生请求体） | 视频 |

方舟原生路径也在 `/byaiden_ark/...` 下提供，只接受 `Authorization: Bearer` 形式的网关令牌。

文本请求原样发给方舟：`thinking`、`reasoning_effort`、Claude `thinking` 等厂商参数照原样传递，new-api 按方舟返回的用量计费。

### 向量

`input` 可以是字符串、字符串数组（最多 33 个，每个一次方舟请求、得到一个向量），或方舟输入对象数组（`{"type": "text", "text": ...}`、`{"type": "image_url", "image_url": {"url": ...}}`、`{"type": "video_url", ...}`，方舟合成为一个向量）。还支持 `encoding_format`（`float` 或 `base64`）、`dimensions`（1024 或 2048），以及方舟的 `instructions`、`sparse_embedding`、`multi_embedding`。不支持 token 数组。

### 图片

OpenAI 字段：`prompt`、`image`（URL 或 `data:image/...;base64` URL；编辑接口支持 multipart 上传）、`size`、`response_format`，以及模型支持的方舟字段 `seed`、`guidance_scale`、`watermark`、`optimize_prompt`、`optimize_prompt_options`、`sequential_image_generation(_options)`、`output_format`、`background`、`layer_decomposition(_options)`、`tools`。

| 模型 | 尺寸 | 参考图 | 其他 |
| --- | --- | --- | --- |
| `doubao-seedream-5-5-261028` | `1K`、`1.5K`、`2K`，或 0.92M 到 8.29M 像素（最大 2880x2880 或 3840x2160） | 最多 10 张 | 图层拆分、`output_format`、`background`（`auto` 透明背景） |
| `doubao-seedream-5-0-pro-260628` | `1K`、`1.5K`、`2K`，或 0.92M 到 4.62M 像素 | 最多 10 张 | 图层拆分、`output_format`、`background`、快速提示词模式 |
| `doubao-seedream-5-0-flash-260915` | `1K`、`1.5K`、`2K`，或 0.92M 到 4.62M 像素 | 最多 10 张 | 图层拆分、`output_format`、`background` |
| `doubao-seedream-4-0-20260415` | `1K`、`2K`、`4K`，或 0.92M 到 16.7M 像素 | 最多 14 张 | 组图（`sequential_image_generation`）、快速提示词模式 |

- `n` 必须为 1：多张图片通过组图或图层拆分生成。`/v1/images` 不支持遮罩和流式；方舟原生路径支持 `stream: true` 并转发方舟的图片事件。
- 网关返回方舟的图片链接，`response_format: b64_json` 时返回 base64。

### 视频

OpenAI 字段：`prompt`、`seconds`（或 `duration`；`-1` 由模型决定时长）、`size` 或 `resolution`（`480p`、`720p`、`1080p`、`4k`）、`ratio`、`image` / `images` / `input_reference`（URL，作为参考图发送）、`generate_audio`、`watermark`、`seed`、`return_last_frame`。`metadata` 可放受支持的方舟生成字段，`metadata.content` 可放参考视频与音频。暂不支持样片复用与视频编辑任务。

| 模型 | 分辨率 | 时长（秒） |
| --- | --- | --- |
| `doubao-seedance-2-6-261215` | 720p、1080p、4k | 4 到 30，或 -1 |
| `doubao-seedance-2-6-flash-261215` | 480p、720p、1080p | 4 到 30，或 -1 |
| `doubao-seedance-2-5-260628` | 480p、720p、1080p、4k | 4 到 30，或 -1 |
| `doubao-seedance-2-5-flash-261115` | 480p、720p | 4 到 30，或 -1 |
| `doubao-seedance-2-0-260128` | 480p、720p、1080p、4k | 4 到 15，或 -1 |
| `doubao-seedance-2-0-fast-260128`、`doubao-seedance-2-0-mini-260615` | 480p、720p | 4 到 15，或 -1 |

- 分辨率总是显式发送（请求未指定时为 720p），使预扣与方舟实际生成一致。未指定时长时显式发送 5 秒，含输入视频时发送 -1（方舟可能把它识别为视频编辑，编辑只接受 -1）；-1 按模型最长时长预扣，含参考视频时额外预扣输入时长，完成后按实际用量结算。
- `size` 填写宽高时，按方舟预设尺寸精确匹配分辨率，支持横竖屏。其他尺寸沿用长边判断。宽高比由 `ratio` 控制。2.0 系列 480p 的 16:9 和 9:16 分别按 864×496 和 496×864 预估。
- 通用任务请求含 `vendorBody` 时，时长和宽高比使用该原生请求体及其默认值。外层 `seconds` 和 `ratio` 不参与预扣或结算上限计算。
- 视频任务成功、失败、取消或过期时，回执的 `id` 必须与查询的上游任务 ID 一致。刷新下载链接时也会核对 ID，校验失败则保留原链接。
- 成功回执须包含 HTTP(S) 视频链接。优先核对[方舟查询接口](https://console.volcengine.com/ark/region%3Acn-beijing/docs/get-video-generation-task-api)的顶层 `resolution` 和提交档位。明确无效或冲突的档位会触发重查。升级前没有提交状态的任务，可以用同一上游任务排队或运行时返回的顶层档位校验用量。这个档位只用于校验。没有上述信息时才读取旧版 `content.resolution`。
- 旧任务完全缺失档位时，只接受在该模型每个可选档位内都合理的用量，并保留原计费快照的档位和参考视频条件。高分辨率任务若一直缺少可核实的档位，可能无法通过校验，最终按失败退款。升级前建议等在途任务完成。
- 方舟的 `usage.completion_tokens` 与 `usage.total_tokens` 表示同一用量。仅一个字段是范围内的正整数时用该值，两个字段均有效但不一致时重查。完全缺失档位的旧任务遇到两个不同的正整数也会重查。校验上限按任务预留总秒数加 1 秒、该档最大像素数和每秒 24 帧计算。没有预留时长记录时，使用回执中的有效输出时长加上模型的最大输入时长，缺少有效输出时长时按最大输出时长计算。余量不参与计费。
- 方舟原生和 OpenAI 视频查询仅在成功后返回用量。查询接口看不到历史账单。两个计数冲突时，若较大值可能包含参考视频，无法从回执确认实扣量，普通查询会省略 `usage`。查询不改写账单。上游未返回顶层分辨率时，OpenAI 视频响应省略该字段。
- 回执校验未通过时，网关重查原任务，暂不交付视频。持续异常达到轮询失败阈值或任务超时后，按失败退款。
- 通过 `GET /v1/videos/{id}/content` 下载；方舟链接带签名，24 小时后失效。

## 计费

下列表达式使用方舟中国大陆在线推理刊例价，并把人民币数字直接写入，适用于 1 元人民币售 1 美元额度的站点。若站点按真实美元计费，请把表达式除以汇率（例如 `/ 7`）。按需乘以利润系数。

文本和向量：与普通 OpenAI 兼容渠道一样定价（模型倍率与补全倍率，或基于 `p`、`c` 的表达式），new-api 按方舟返回的 token 计费，流式同样适用。刊例价（元/百万 token，输入 / 缓存命中 / 输出）：Seed Evolving 与 Seed 2.1 pro 6 / 1.2 / 30；Seed 2.1 lite 0.8 / 0.16 / 2.7；Seed 2.1 turbo 3 / 0.6 / 15；Seed 2.0 lite 0.6 / 0.12 / 3.6，Seed 2.0 mini 0.2 / 0.04 / 2（输入 32K 以内，更长输入单价更高）；Seed character 0.8 / 0.16 / 2；DeepSeek V4.1 flash 空闲时段 1 / 0.02 / 4、高峰时段 2 / 0.04 / 8（北京时间工作日 09:00–12:00、14:00–18:00），经济版 0.8 / 0.016 / 3.2 与 1.6 / 0.032 / 6.4；DeepSeek V4 pro 9 / 0.3 / 27；DeepSeek V4 flash 3 / 0.1 / 9；GLM-5.3 flash 0.8 / 0.23 / 2.8；GLM-5.2 8 / 2 / 28；Kimi K3.1 pro 13 / 1.3 / 68；向量模型文本输入 0.7（图片输入 1.8）。

图片和视频按任务计费。图片：`images_up_to_1_5k` 与 `images_above_1_5k`（交付图片中不超过 / 超过 2.61M 像素的张数）、`images_above_4_63m`（仅 Seedream 5.5：超过 4.63M 像素的张数，这些图片同时计入 `images_above_1_5k`）、`input_images`、`layer_decomposition`。视频：`tokens`（方舟计费 token）、`resolution`、`video_input`（请求含参考视频时为 `video`）。提交时按估算预扣，完成后按方舟返回的数据结算（图片用 `data[].size` 与 `usage.input_images`，视频用 `usage.completion_tokens`）。请使用表达式计费模式：

| 模型 | 表达式（人民币刊例价数字） |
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

Seedance 2.6 和 2.6 Flash 按输出分辨率和是否输入视频分档。[方舟刊例价](https://console.volcengine.com/ark/region%3Acn-beijing/docs/model-pricing)以每百万 token 计，表中不含限时折扣。自动时长按 30 秒预扣，有参考视频时再预留最多 30 秒输入。结算采用方舟返回的 `usage.completion_tokens`，其中已计入适用的最低用量。

每条表达式都能在模型广场显示为价格表。Seedream 5.5 输出图片分三档：2.61M 像素及以下 0.13 元，4.63M 及以下 0.23 元，8.30M 及以下 0.52 元。超过 4.63M 像素的图片同时计入 `images_above_1_5k` 和 `images_above_4_63m`，所以 0.29 是在 0.23 之上的加价（0.23 + 0.29 = 0.52）。图层拆分时每个图层按各自尺寸计档。仍在使用 1.1.x 版 Seedream 5.5 表达式（不含 `images_above_4_63m`）的渠道，这类图片按 0.23 元计费，每张比刊例价少 0.29 元，换成上面的新表达式即可。较新版本 new-api 内置的 `doubao` 插件也声明了 `doubao-seedream-5-5-261028`，且没有 `images_above_4_63m`，因此这条表达式在模型级（默认）价格中保存会被拒绝：请在该模型价格设置中本插件的标签页里为此服务方单独设置，模型级价格保持不变即可。网关之间的价格同步不会复制插件单独设置的价格，每个提供该模型的网关都需要各自设置。Seedream 5.0 pro 从第 2 张参考图起收费；为了能显示为价格表，其表达式对每张参考图都按 0.02 计费，带参考图的请求比方舟刊例价多 0.02 元（图层拆分只接受 1 张输入图且该图免费，因此图层档不含参考图单价）。Seedream 5.0 flash 和 4.0 不收参考图费用。方舟按（输入视频秒数 + 输出秒数）× 宽 × 高 × 24 / 1024 计算 Seedance token，输入含视频时有最低用量；Seedance 2.0 mini 生成 5 秒 480p 16:9 视频约 1.16 元。

## 示例

```bash
curl https://your-gateway.example/v1/chat/completions \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "doubao-seed-2-1-lite-260915", "messages": [{"role": "user", "content": "你好"}], "stream": true}'
```

```bash
curl https://your-gateway.example/v1/images/generations \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "doubao-seedream-5-0-flash-260915", "prompt": "窗台上的橘猫，线描", "size": "1K"}'
```

```bash
curl https://your-gateway.example/v1/videos \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "doubao-seedance-2-0-mini-260615", "prompt": "纸船在池塘上漂", "seconds": "4", "resolution": "480p", "ratio": "16:9"}'
```

轮询 `GET /v1/videos/TASK_ID` 直到 `status` 为 `completed`，再下载 `GET /v1/videos/TASK_ID/content`。

## 经由另一个 New API 网关

外层网关转发到持有方舟渠道的中间网关时，两边都安装本插件：

- 中间网关：按“渠道设置”建任务插件渠道，并设置自己的任务价格。
- 外层网关：新建 **New API** 渠道（类型 60），Base URL 填中间网关地址，Key 填中间网关的令牌，并在“上游任务插件”中选择本插件。把图片和视频模型加到渠道。

外层插件使用令牌调用中间网关 `/byaiden_ark/...` 下的方舟路由。视频下载使用中间网关的 `/v1/tasks/{id}/artifacts/video/content`（带令牌）。图片链接由方舟提供。文本和向量按普通请求转发。

请在各层网关升级本插件，并保留查询参数。外层在 `/byaiden_ark/api/v3/contents/generations/tasks/{id}?ark_usage=receipt` 轮询。该参数仅用于网关之间的原生任务查询，直连方舟时不发送。成功回执有两个不同的正整数计数时，中间网关在此模式下保留原始数值，供外层按自己的提交参数重新校验。原始计数不能直接当作扣款凭据。各层按自己的定价结算。

## 限制

- 不提供：3D 生成、智能路由、仅翻译模型、批量推理、方舟文件与上下文缓存接口，以及 Responses 子接口（`GET` / `DELETE /v1/responses/{id}`）。
- 不包含：方舟已下线或即将下线的模型（Seedance 1.0 pro 与 pro fast、Seedance 1.0 lite、Seedream 4.5、Seedream 5.0 lite、Seedream 4.0 250828、Seed 2.0 pro / lite / mini 260215、Seed 2.0 code preview、DeepSeek V4 pro 260425、纯文本向量模型）。在方舟正式下线前，这些名称仍可通过文本接口透传。
- 图片生成不是幂等的：客户端重试会重新生成并再次计费。网关最长等待 `TASK_PLUGIN_PROTOCOL_TIMEOUT_SECONDS`（默认 600 秒）。
- 方舟结果链接 24 小时后失效，请及时下载。
- 方舟拒绝的请求、失败的图片或视频任务不计费。视频任务提交时预扣，完成后结算。
- `callback_url`、遮罩和类型错误的字段会直接报错，而不是静默丢弃。

参考文档：[Models](https://ark.volcengine.com/region:cn-beijing/docs/model-list) · [Pricing](https://ark.volcengine.com/region:cn-beijing/docs/model-pricing) · [Retirements](https://ark.volcengine.com/region:cn-beijing/docs/model-deprecation-notice)
