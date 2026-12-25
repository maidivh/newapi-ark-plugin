// Modified by maidivh for Seedance 2.6 and 2.6 Flash video billing.
// Volcengine Ark on ONE type-61 channel, with an Ark API key.
//
//   Text        relay, converter none    /v1/chat/completions, /v1/responses,
//                                        /v1/messages (Claude format)
//   Embeddings  relay, converter plugin  /v1/embeddings (Ark multimodal embeddings)
//   Models      relay, converter plugin  /v1/models (Ark model list)
//   Images      task part, synchronous   /v1/images/generations, /v1/images/edits,
//                                        Ark /api/v3/images/generations (Seedream)
//   Video       task part, asynchronous  /v1/videos, Ark
//                                        /api/v3/contents/generations/tasks (Seedance)
//
// Base URL: empty (or the host alone) means the default Ark API paths. A Base
// URL with a path is used as the API prefix of the text routes: OpenAI routes
// go to <prefix>/v3/..., Claude Messages to <prefix>/v1/messages, and they
// never fall back to the default paths. Images and video always use the
// default paths at the Base URL host.
//
// Upstream type (channel setting): "ark" (default) is the Ark API above.
// "openai" is an OpenAI-compatible relay: the Base URL is the relay root and
// text, embeddings, the model list and images go to its OpenAI paths
// (/v1/chat/completions, /v1/responses, /v1/messages, /v1/embeddings,
// /v1/models, /v1/images/generations) with the model name unchanged. Seedance
// video is refused there: an OpenAI video reply carries no Ark billing tokens.
//
// Billing: text and embeddings are billed by new-api from the usage Ark
// reports. Images and video are billed by task usage facts (Seedream images
// per output tier and input images, Seedance billing tokens by resolution and
// reference-video input) with expressions from README.
//
// The Seedance / Seedream request handling follows the official QuantumNous
// doubao plugin (Apache-2.0), adapted to this plugin's routes.

export const meta = {
  "apiVersion": 1,
  "key": "byaiden_ark",
  "name": { "en": "Volcengine Ark", "zh": "火山方舟" },
  "version": "1.2.1-local.6",
  "author": { "name": "ByAiden", "url": "https://github.com/ByAiden" },
  "description": {
    "en": "Volcengine Ark text, embedding, Seedream image and Seedance video models on one channel",
    "zh": "一个渠道接入火山方舟文本、向量、Seedream 图片与 Seedance 视频模型"
  },
  "icon": "Volcengine.Color",
  "website": "https://www.volcengine.com/docs/82379",
  "baseUrl": "https://ark.cn-beijing.volces.com",
  "upstreams": ["vendor", "new_api"],
  "models": [
    "doubao-seed-evolving",
    "doubao-seed-2-1-pro-260915",
    "doubao-seed-2-1-lite-260915",
    "doubao-seed-2-1-turbo-260628",
    "doubao-seed-2-0-lite-260428",
    "doubao-seed-2-0-mini-260428",
    "doubao-seed-character-260628",
    "deepseek-v4-1-flash-261017",
    "deepseek-v4-1-flash-economy-261017",
    "deepseek-v4-pro-ga-260813",
    "deepseek-v4-flash-ga-260731",
    "glm-5-3-flash-260828",
    "glm-5-2-260617",
    "kimi-k3-1-pro-261024",
    "doubao-embedding-vision-251215",
    "doubao-seedream-5-5-261028",
    "doubao-seedream-5-0-pro-260628",
    "doubao-seedream-5-0-flash-260915",
    "doubao-seedream-4-0-20260415",
    "doubao-seedance-2-6-261215",
    "doubao-seedance-2-6-flash-261215",
    "doubao-seedance-2-5-260628",
    "doubao-seedance-2-5-flash-261115",
    "doubao-seedance-2-0-260128",
    "doubao-seedance-2-0-fast-260128",
    "doubao-seedance-2-0-mini-260615"
  ],
  "fetchMode": "per_task",
  "submitResponseTypes": ["json", "sse"],
  "usageProfiles": [
    {
      "models": ["doubao-seedance-2-6-261215"],
      "schema": {
        "tokens": { "type": "number", "unit": "token", "description": {"en": "Billing token unit price", "zh": "计费 Token 单价"}},
        "resolution": {
          "enum": ["720p", "1080p", "4k"],
          "enumLabels": { "720p": {"en": "720p", "zh": "720p"}, "1080p": {"en": "1080p", "zh": "1080p"}, "4k": {"en": "4k", "zh": "4k"}},
          "description": { "en": "Output video resolution", "zh": "输出视频分辨率" }
        },
        "video_input": {
          "enum": ["none", "video"],
          "enumLabels": { "none": {"en": "No reference video", "zh": "无参考视频"}, "video": {"en": "With reference video", "zh": "有参考视频"}},
          "description": { "en": "Reference video input", "zh": "参考视频输入" }
        }
      },
      "examples": [
        { "label": "720p · 5s", "facts": {"tokens": 108000, "resolution": "720p", "video_input": "none"}},
        { "label": "1080p · 5s", "facts": {"tokens": 243000, "resolution": "1080p", "video_input": "none"}},
        { "label": "4k · 5s", "facts": {"tokens": 972000, "resolution": "4k", "video_input": "none"}},
        { "label": "720p · 5s (+4s reference video)", "facts": {"tokens": 194400, "resolution": "720p", "video_input": "video"}}
      ]
    },
    {
      "models": ["doubao-seedance-2-6-flash-261215"],
      "schema": {
        "tokens": { "type": "number", "unit": "token", "description": {"en": "Billing token unit price", "zh": "计费 Token 单价"}},
        "resolution": {
          "enum": ["480p", "720p", "1080p"],
          "enumLabels": { "480p": {"en": "480p", "zh": "480p"}, "720p": {"en": "720p", "zh": "720p"}, "1080p": {"en": "1080p", "zh": "1080p"}},
          "description": { "en": "Output video resolution", "zh": "输出视频分辨率" }
        },
        "video_input": {
          "enum": ["none", "video"],
          "enumLabels": { "none": {"en": "No reference video", "zh": "无参考视频"}, "video": {"en": "With reference video", "zh": "有参考视频"}},
          "description": { "en": "Reference video input", "zh": "参考视频输入" }
        }
      },
      "examples": [
        { "label": "480p · 5s", "facts": {"tokens": 48038, "resolution": "480p", "video_input": "none"}},
        { "label": "720p · 5s", "facts": {"tokens": 108000, "resolution": "720p", "video_input": "none"}},
        { "label": "1080p · 5s", "facts": {"tokens": 243000, "resolution": "1080p", "video_input": "none"}},
        { "label": "720p · 5s (+4s reference video)", "facts": {"tokens": 194400, "resolution": "720p", "video_input": "video"}}
      ]
    },
    {
      "models": ["doubao-seedance-2-5-260628"],
      "schema": {
        "tokens": { "type": "number", "unit": "token", "description": {"en": "Billing token unit price", "zh": "计费 Token 单价"}},
        "resolution": {
          "enum": ["480p", "720p", "1080p", "4k"],
          "enumLabels": {
            "480p": { "en": "480p", "zh": "480p" },
            "720p": { "en": "720p", "zh": "720p" },
            "1080p": { "en": "1080p", "zh": "1080p" },
            "4k": { "en": "4k", "zh": "4k" }
          },
          "description": { "en": "Output video resolution", "zh": "输出视频分辨率" }
        },
        "video_input": {
          "enum": ["none", "video"],
          "enumLabels": { "none": {"en": "No reference video", "zh": "无参考视频"}, "video": {"en": "With reference video", "zh": "有参考视频"}},
          "description": { "en": "Reference video input", "zh": "参考视频输入" }
        }
      },
      "examples": [
        { "label": "480p · 5s", "facts": {"tokens": 48038, "resolution": "480p", "video_input": "none"}},
        { "label": "720p · 5s", "facts": {"tokens": 108000, "resolution": "720p", "video_input": "none"}},
        { "label": "1080p · 5s", "facts": {"tokens": 243000, "resolution": "1080p", "video_input": "none"}},
        { "label": "4k · 5s", "facts": {"tokens": 972000, "resolution": "4k", "video_input": "none"}},
        { "label": "720p · 5s (+4s reference video)", "facts": {"tokens": 194400, "resolution": "720p", "video_input": "video"}}
      ]
    },
    {
      "models": ["doubao-seedance-2-5-flash-261115"],
      "schema": {
        "tokens": { "type": "number", "unit": "token", "description": {"en": "Billing token unit price", "zh": "计费 Token 单价"}},
        "resolution": {
          "enum": ["480p", "720p"],
          "enumLabels": { "480p": {"en": "480p", "zh": "480p"}, "720p": {"en": "720p", "zh": "720p"}},
          "description": { "en": "Output video resolution", "zh": "输出视频分辨率" }
        },
        "video_input": {
          "enum": ["none", "video"],
          "enumLabels": { "none": {"en": "No reference video", "zh": "无参考视频"}, "video": {"en": "With reference video", "zh": "有参考视频"}},
          "description": { "en": "Reference video input", "zh": "参考视频输入" }
        }
      },
      "examples": [
        { "label": "480p · 5s", "facts": {"tokens": 48038, "resolution": "480p", "video_input": "none"}},
        { "label": "720p · 5s", "facts": {"tokens": 108000, "resolution": "720p", "video_input": "none"}},
        { "label": "720p · 5s (+4s reference video)", "facts": {"tokens": 194400, "resolution": "720p", "video_input": "video"}}
      ]
    },
    {
      "models": ["doubao-seedance-2-0-260128"],
      "schema": {
        "tokens": { "type": "number", "unit": "token", "description": {"en": "Billing token unit price", "zh": "计费 Token 单价"}},
        "resolution": {
          "enum": ["480p", "720p", "1080p", "4k"],
          "enumLabels": {
            "480p": { "en": "480p", "zh": "480p" },
            "720p": { "en": "720p", "zh": "720p" },
            "1080p": { "en": "1080p", "zh": "1080p" },
            "4k": { "en": "4k", "zh": "4k" }
          },
          "description": { "en": "Output video resolution", "zh": "输出视频分辨率" }
        },
        "video_input": {
          "enum": ["none", "video"],
          "enumLabels": { "none": {"en": "No reference video", "zh": "无参考视频"}, "video": {"en": "With reference video", "zh": "有参考视频"}},
          "description": { "en": "Reference video input", "zh": "参考视频输入" }
        }
      },
      "examples": [
        { "label": "480p · 5s", "facts": {"tokens": 50220, "resolution": "480p", "video_input": "none"}},
        { "label": "720p · 5s", "facts": {"tokens": 108000, "resolution": "720p", "video_input": "none"}},
        { "label": "1080p · 5s", "facts": {"tokens": 243000, "resolution": "1080p", "video_input": "none"}},
        { "label": "4k · 5s", "facts": {"tokens": 972000, "resolution": "4k", "video_input": "none"}},
        { "label": "720p · 5s (+4s reference video)", "facts": {"tokens": 194400, "resolution": "720p", "video_input": "video"}}
      ]
    },
    {
      "models": ["doubao-seedance-2-0-fast-260128", "doubao-seedance-2-0-mini-260615"],
      "schema": {
        "tokens": { "type": "number", "unit": "token", "description": {"en": "Billing token unit price", "zh": "计费 Token 单价"}},
        "resolution": {
          "enum": ["480p", "720p"],
          "enumLabels": { "480p": {"en": "480p", "zh": "480p"}, "720p": {"en": "720p", "zh": "720p"}},
          "description": { "en": "Output video resolution", "zh": "输出视频分辨率" }
        },
        "video_input": {
          "enum": ["none", "video"],
          "enumLabels": { "none": {"en": "No reference video", "zh": "无参考视频"}, "video": {"en": "With reference video", "zh": "有参考视频"}},
          "description": { "en": "Reference video input", "zh": "参考视频输入" }
        }
      },
      "examples": [
        { "label": "480p · 5s", "facts": {"tokens": 50220, "resolution": "480p", "video_input": "none"}},
        { "label": "720p · 5s", "facts": {"tokens": 108000, "resolution": "720p", "video_input": "none"}},
        { "label": "720p · 5s (+4s reference video)", "facts": {"tokens": 194400, "resolution": "720p", "video_input": "video"}}
      ]
    },
    {
      "models": ["doubao-seedream-5-5-261028"],
      "schema": {
        "images_up_to_1_5k": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Image generation unit price (2.61 MP and below)", "zh": "图片生成单价（2.61M 像素及以下）" }
        },
        "images_above_1_5k": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Image generation unit price (above 2.61 MP)", "zh": "图片生成单价（2.61M 像素以上）" }
        },
        "images_above_4_63m": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": {
            "en": "Extra unit price above 4.63 MP (on top of the above-2.61 MP price)",
            "zh": "4.63M 像素以上加价（在 2.61M 以上单价之外另加）"
          }
        },
        "input_images": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Input image unit price", "zh": "输入图片单价" }
        },
        "layer_decomposition": { "type": "boolean", "description": {"en": "Whether layer decomposition is enabled", "zh": "是否开启图层拆分"}}
      },
      "examples": [
        {
          "label": "2K · 1 image",
          "facts": {
            "images_up_to_1_5k": 0,
            "images_above_1_5k": 1,
            "images_above_4_63m": 0,
            "input_images": 0,
            "layer_decomposition": false
          }
        },
        {
          "label": "1K · 1 image · 2 reference images",
          "facts": {
            "images_up_to_1_5k": 1,
            "images_above_1_5k": 0,
            "images_above_4_63m": 0,
            "input_images": 2,
            "layer_decomposition": false
          }
        },
        {
          "label": "3840x2160 · 1 image",
          "facts": {
            "images_up_to_1_5k": 0,
            "images_above_1_5k": 1,
            "images_above_4_63m": 1,
            "input_images": 0,
            "layer_decomposition": false
          }
        },
        {
          "label": "Layers · 2K base + 4 layers at 1.5K",
          "facts": {
            "images_up_to_1_5k": 4,
            "images_above_1_5k": 1,
            "images_above_4_63m": 0,
            "input_images": 1,
            "layer_decomposition": true
          }
        }
      ]
    },
    {
      "models": ["doubao-seedream-5-0-pro-260628", "doubao-seedream-5-0-flash-260915"],
      "schema": {
        "images_up_to_1_5k": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Image generation unit price (2.61 MP and below)", "zh": "图片生成单价（2.61M 像素及以下）" }
        },
        "images_above_1_5k": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Image generation unit price (above 2.61 MP)", "zh": "图片生成单价（2.61M 像素以上）" }
        },
        "input_images": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Input image unit price", "zh": "输入图片单价" }
        },
        "layer_decomposition": { "type": "boolean", "description": {"en": "Whether layer decomposition is enabled", "zh": "是否开启图层拆分"}}
      },
      "examples": [
        {
          "label": "2K · 1 image",
          "facts": { "images_up_to_1_5k": 0, "images_above_1_5k": 1, "input_images": 0, "layer_decomposition": false}
        },
        {
          "label": "1K · 1 image · 2 reference images",
          "facts": { "images_up_to_1_5k": 1, "images_above_1_5k": 0, "input_images": 2, "layer_decomposition": false}
        },
        {
          "label": "Layers · 2K base + 4 layers at 1.5K",
          "facts": { "images_up_to_1_5k": 4, "images_above_1_5k": 1, "input_images": 1, "layer_decomposition": true}
        }
      ]
    },
    {
      "models": ["doubao-seedream-4-0-20260415"],
      "schema": {
        "images_up_to_1_5k": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Image generation unit price (2.61 MP and below)", "zh": "图片生成单价（2.61M 像素及以下）" }
        },
        "images_above_1_5k": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Image generation unit price (above 2.61 MP)", "zh": "图片生成单价（2.61M 像素以上）" }
        },
        "input_images": {
          "type": "number",
          "unit": "count",
          "unitLabel": { "en": "image", "zh": "张" },
          "description": { "en": "Input image unit price", "zh": "输入图片单价" }
        }
      },
      "examples": [
        { "label": "2K · 1 image", "facts": {"images_up_to_1_5k": 0, "images_above_1_5k": 1, "input_images": 0}},
        {
          "label": "1K · 1 image · 2 reference images",
          "facts": { "images_up_to_1_5k": 1, "images_above_1_5k": 0, "input_images": 2}
        },
        { "label": "2K · 4-image group", "facts": {"images_up_to_1_5k": 0, "images_above_1_5k": 4, "input_images": 0}}
      ]
    }
  ],
  "routes": [
    {
      "method": "POST",
      "path": "/api/v3/contents/generations/tasks",
      "type": "submit",
      "models": [
        "doubao-seedance-2-6-261215",
        "doubao-seedance-2-6-flash-261215",
        "doubao-seedance-2-5-260628",
        "doubao-seedance-2-5-flash-261115",
        "doubao-seedance-2-0-260128",
        "doubao-seedance-2-0-fast-260128",
        "doubao-seedance-2-0-mini-260615"
      ],
      "decode": "createTask",
      "render": "taskCreated"
    },
    { "method": "GET", "path": "/api/v3/contents/generations/tasks/:task_id", "type": "query", "render": "taskStatus" },
    {
      "method": "POST",
      "path": "/api/v3/images/generations",
      "type": "submit",
      "models": [
        "doubao-seedream-5-5-261028",
        "doubao-seedream-5-0-pro-260628",
        "doubao-seedream-5-0-flash-260915",
        "doubao-seedream-4-0-20260415"
      ],
      "decode": "createImage",
      "render": "imageCreated",
      "retainResult": false
    }
  ],
  "protocols": [
    {
      "name": "openai_image",
      "models": [
        "doubao-seedream-5-5-261028",
        "doubao-seedream-5-0-pro-260628",
        "doubao-seedream-5-0-flash-260915",
        "doubao-seedream-4-0-20260415"
      ]
    },
    {
      "name": "openai_video",
      "models": [
        "doubao-seedance-2-6-261215",
        "doubao-seedance-2-6-flash-261215",
        "doubao-seedance-2-5-260628",
        "doubao-seedance-2-5-flash-261115",
        "doubao-seedance-2-0-260128",
        "doubao-seedance-2-0-fast-260128",
        "doubao-seedance-2-0-mini-260615"
      ]
    }
  ],
  "relay": [
    { "incoming_path": "/v1/chat/completions", "upstream_path": "/api/v3/chat/completions" },
    { "incoming_path": "/v1/responses", "upstream_path": "/api/v3/responses" },
    { "incoming_path": "/v1/messages", "upstream_path": "/api/compatible/v1/messages" },
    { "incoming_path": "/v1/embeddings", "upstream_path": "/api/v3/embeddings/multimodal", "converter": "plugin" },
    { "incoming_path": "/v1/models", "upstream_path": "/api/v3/models", "converter": "plugin" }
  ],
  "channelConfig": {
    "type": "object",
    "properties": {
      "upstreamType": {
        "type": "string",
        "title": { "en": "Upstream type", "zh": "上游类型" },
        "description": {
          "en": "Volcengine Ark: the Base URL is Ark's (blank = https://ark.cn-beijing.volces.com). OpenAI-compatible relay: the Base URL is the root of a relay that speaks OpenAI's API; text, embeddings, the model list and images go there, Seedance video is refused.",
          "zh": "火山方舟：Base URL 为方舟地址（留空即 https://ark.cn-beijing.volces.com）。OpenAI 兼容中转：Base URL 填兼容 OpenAI 接口的中转根地址，文本、向量、模型列表和图片都发往该地址，Seedance 视频不可用。"
        },
        "enum": ["ark", "openai"],
        "enumTitles": [{"en": "Volcengine Ark", "zh": "火山方舟"},{"en": "OpenAI-compatible relay", "zh": "OpenAI 兼容中转"}],
        "default": "ark"
      }
    }
  },
  "keyHint": {
    "en": "Volcengine Ark API key, or the relay's key when Upstream type is OpenAI-compatible relay",
    "zh": "火山方舟 API Key；上游类型为 OpenAI 兼容中转时填中转的 Key"
  }
};

// ---------------------------------------------------------------------------
// Runtime constants. A test checks they match the manifest above, which stays
// a plain JSON literal that the marketplace and the install page read statically.

export const PLUGIN_KEY = "byaiden_ark";

export const TEXT_MODELS = [
  "doubao-seed-evolving",
  "doubao-seed-2-1-pro-260915",
  "doubao-seed-2-1-lite-260915",
  "doubao-seed-2-1-turbo-260628",
  "doubao-seed-2-0-lite-260428",
  "doubao-seed-2-0-mini-260428",
  "doubao-seed-character-260628",
  "deepseek-v4-1-flash-261017",
  "deepseek-v4-1-flash-economy-261017",
  "deepseek-v4-pro-ga-260813",
  "deepseek-v4-flash-ga-260731",
  "glm-5-3-flash-260828",
  "glm-5-2-260617",
  "kimi-k3-1-pro-261024",
];

export const EMBEDDING_MODELS = ["doubao-embedding-vision-251215"];

// Seedance capabilities from the Ark model documentation, not prices: output
// resolutions, the longest output duration in seconds (duration -1 lets the
// model pick a length up to it) and reference video input.
const SEEDANCE_20_WIDE_480P = [864, 496];
export const VIDEO_MODELS = {
  "doubao-seedance-2-6-261215": { resolutions: ["720p", "1080p", "4k"], maxDuration: 30, videoInput: true },
  "doubao-seedance-2-6-flash-261215": { resolutions: ["480p", "720p", "1080p"], maxDuration: 30, videoInput: true },
  "doubao-seedance-2-5-260628": { resolutions: ["480p", "720p", "1080p", "4k"], maxDuration: 30, videoInput: true },
  "doubao-seedance-2-5-flash-261115": { resolutions: ["480p", "720p"], maxDuration: 30, videoInput: true },
  "doubao-seedance-2-0-260128": { resolutions: ["480p", "720p", "1080p", "4k"], maxDuration: 15, videoInput: true, wide480p: SEEDANCE_20_WIDE_480P },
  "doubao-seedance-2-0-fast-260128": { resolutions: ["480p", "720p"], maxDuration: 15, videoInput: true, wide480p: SEEDANCE_20_WIDE_480P },
  "doubao-seedance-2-0-mini-260615": { resolutions: ["480p", "720p"], maxDuration: 15, videoInput: true, wide480p: SEEDANCE_20_WIDE_480P },
};

// Seedream capabilities from the Ark image generation API reference, not prices.
// presets: accepted `size` tiers; minPixels/maxPixels bound `WxH` sizes; rgba marks
// native transparency output; layerImages is the ceiling of
// layer_decomposition_options.max_images; largeTier marks a third output price
// tier above 4.63 megapixels.
export const IMAGE_MODELS = {
  "doubao-seedream-5-5-261028": {
    presets: ["1K", "1.5K", "2K"], minPixels: 921600, maxPixels: 8294400, maxReferenceImages: 10, sequential: false,
    layers: true, outputFormat: true, background: true, tools: false, fastPromptMode: false, rgba: true, layerImages: 100,
    largeTier: true,
  },
  "doubao-seedream-5-0-pro-260628": {
    presets: ["1K", "1.5K", "2K"], minPixels: 921600, maxPixels: 4624220, maxReferenceImages: 10, sequential: false,
    layers: true, outputFormat: true, background: true, tools: false, fastPromptMode: true,
  },
  "doubao-seedream-5-0-flash-260915": {
    presets: ["1K", "1.5K", "2K"], minPixels: 921600, maxPixels: 4624220, maxReferenceImages: 10, sequential: false,
    layers: true, outputFormat: true, background: true, tools: false, fastPromptMode: false,
  },
  "doubao-seedream-4-0-20260415": {
    presets: ["1K", "2K", "4K"], minPixels: 921600, maxPixels: 16777216, maxReferenceImages: 14, sequential: true,
    layers: false, outputFormat: false, background: false, tools: false, fastPromptMode: true,
  },
};

export const MODEL_IDS = [].concat(TEXT_MODELS, EMBEDDING_MODELS, Object.keys(IMAGE_MODELS), Object.keys(VIDEO_MODELS));

const SEEDANCE_RESOLUTIONS = ["480p", "720p", "1080p", "4k"];
const DEFAULT_VIDEO_PROFILE = { resolutions: SEEDANCE_RESOLUTIONS, maxDuration: 30, videoInput: true };
const IMAGE_RESOLUTIONS = ["1K", "1.5K", "2K", "3K", "4K"];
// Square pixel area of each preset, used only for the submit-time tier estimate.
const IMAGE_PRESET_PIXELS = { "1K": 1048576, "1.5K": 2359296, "2K": 4194304, "3K": 9437184, "4K": 16777216 };
// A mapped name without a profile accepts every documented option.
const DEFAULT_IMAGE_PROFILE = {
  presets: IMAGE_RESOLUTIONS, minPixels: 921600, maxPixels: 16777216, maxReferenceImages: 14, sequential: true,
  layers: true, outputFormat: true, background: true, tools: true, fastPromptMode: true, rgba: true, layerImages: 100,
  largeTier: true,
};
const LAYER_SIZE_PRESETS = ["1K", "1.5K", "2K"];
const IMAGE_ACTIONS = ["text_to_image", "image_to_image"];
// Seedream pricing boundary: output images at or below 2.61 megapixels are
// priced separately from images above it.
const IMAGE_TIER_MAX_PIXELS = 2610000;
// Third tier on largeTier models: images above 4.63 megapixels. They are still
// counted in images_above_1_5k; images_above_4_63m carries only the surcharge,
// so an expression without it never bills such an image at 0.
const IMAGE_LARGE_TIER_MAX_PIXELS = 4630000;
// Documented output ceiling: 15 images per group request, or one base image plus 16 layers.
const MAX_IMAGE_OUTPUTS = 17;
const DEFAULT_LAYER_IMAGES = 30;
const MAX_REFERENCE_IMAGES = 14;
const MAX_INPUT_IMAGE_BYTES = 31457280;
const IMAGE_DATA_URI = /^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/;
const IMAGE_REQUEST_KEYS = [
  "size", "seed", "guidance_scale", "response_format", "watermark", "optimize_prompt", "optimize_prompt_options",
  "sequential_image_generation", "sequential_image_generation_options", "output_format", "layer_decomposition",
  "layer_decomposition_options",
];

// ---------------------------------------------------------------------------
// Usage profiles (the generator script writes them into the manifest).

const IMAGE_UNIT_LABEL = { en: "image", zh: "张" };
const IMAGE_USAGE_SCHEMA = {
  images_up_to_1_5k: { type: "number", unit: "count", unitLabel: IMAGE_UNIT_LABEL, description: { en: "Image generation unit price (2.61 MP and below)", zh: "图片生成单价（2.61M 像素及以下）" } },
  images_above_1_5k: { type: "number", unit: "count", unitLabel: IMAGE_UNIT_LABEL, description: { en: "Image generation unit price (above 2.61 MP)", zh: "图片生成单价（2.61M 像素以上）" } },
  images_above_4_63m: { type: "number", unit: "count", unitLabel: IMAGE_UNIT_LABEL, description: { en: "Extra unit price above 4.63 MP (on top of the above-2.61 MP price)", zh: "4.63M 像素以上加价（在 2.61M 以上单价之外另加）" } },
  input_images: { type: "number", unit: "count", unitLabel: IMAGE_UNIT_LABEL, description: { en: "Input image unit price", zh: "输入图片单价" } },
  layer_decomposition: { type: "boolean", description: { en: "Whether layer decomposition is enabled", zh: "是否开启图层拆分" } },
};

function hasLowerImageTier(profile) {
  return profile.minPixels <= IMAGE_TIER_MAX_PIXELS;
}

export function seedreamUsageSchema(profile) {
  const schema = {
    images_up_to_1_5k: IMAGE_USAGE_SCHEMA.images_up_to_1_5k,
    images_above_1_5k: IMAGE_USAGE_SCHEMA.images_above_1_5k,
    input_images: IMAGE_USAGE_SCHEMA.input_images,
  };
  if (profile.largeTier) {
    delete schema.input_images;
    schema.images_above_4_63m = IMAGE_USAGE_SCHEMA.images_above_4_63m;
    schema.input_images = IMAGE_USAGE_SCHEMA.input_images;
  }
  if (profile.layers) schema.layer_decomposition = IMAGE_USAGE_SCHEMA.layer_decomposition;
  return schema;
}

// largest (images above 4.63 MP) is a subset of higher and is reported only
// when given, i.e. for largeTier models.
function seedreamUsageFacts(lower, higher, inputImages, layered, largest) {
  const facts = { images_up_to_1_5k: lower, images_above_1_5k: higher, input_images: inputImages, layer_decomposition: layered };
  if (largest !== undefined) facts.images_above_4_63m = largest;
  return facts;
}

export function seedreamUsageExamples(profile) {
  const examples = [
    { label: "2K · 1 image", facts: seedreamUsageFacts(0, 1, 0, false, 0) },
    { label: "1K · 1 image · 2 reference images", facts: seedreamUsageFacts(1, 0, 2, false, 0) },
  ];
  if (profile.largeTier) examples.push({ label: "3840x2160 · 1 image", facts: seedreamUsageFacts(0, 1, 0, false, 1) });
  if (profile.sequential) examples.push({ label: "2K · 4-image group", facts: seedreamUsageFacts(0, 4, 0, false, 0) });
  if (profile.layers) examples.push({ label: "Layers · 2K base + 4 layers at 1.5K", facts: seedreamUsageFacts(4, 1, 1, true, 0) });
  const keys = Object.keys(seedreamUsageSchema(profile));
  return examples.map((example) => ({ label: example.label, facts: Object.fromEntries(keys.map((key) => [key, example.facts[key]])) }));
}

export function seedanceUsageSchema(profile) {
  const labels = {};
  for (const resolution of profile.resolutions) labels[resolution] = { en: resolution, zh: resolution };
  return {
    tokens: { type: "number", unit: "token", description: { en: "Billing token unit price", zh: "计费 Token 单价" } },
    resolution: { enum: profile.resolutions, enumLabels: labels, description: { en: "Output video resolution", zh: "输出视频分辨率" } },
    video_input: {
      enum: ["none", "video"],
      enumLabels: { none: { en: "No reference video", zh: "无参考视频" }, video: { en: "With reference video", zh: "有参考视频" } },
      description: { en: "Reference video input", zh: "参考视频输入" },
    },
  };
}

// 5-second 16:9 examples at each tier from Ark's formula
// tokens = (input + output seconds) x W x H x 24 / 1024, plus a reference video.
export function seedanceUsageExamples(profile) {
  const specs = profile.resolutions.map((resolution) => ({ label: resolution + " · 5s", resolution: resolution, seconds: 5, video_input: "none" }));
  specs.push({ label: "720p · 5s (+4s reference video)", resolution: "720p", seconds: 9, video_input: "video" });
  return specs.map((spec) => ({
    label: spec.label,
    facts: { tokens: Math.round(estimateTokens(spec.seconds, spec.resolution, "16:9", profile)), resolution: spec.resolution, video_input: spec.video_input },
  }));
}

export function capabilityUsageProfiles(models, usageSchema, usageExamples) {
  const profiles = [];
  for (const model of Object.keys(models)) {
    const schema = usageSchema(models[model]);
    const examples = usageExamples(models[model]);
    const shape = JSON.stringify([schema, examples]);
    let profile = profiles.find((entry) => entry.shape === shape);
    if (!profile) {
      profile = { shape: shape, models: [], schema: schema, examples: examples };
      profiles.push(profile);
    }
    profile.models.push(model);
  }
  return profiles.map((profile) => ({ models: profile.models, schema: profile.schema, examples: profile.examples }));
}

// ---------------------------------------------------------------------------
// Addresses

const MODELS_PATH = "/v1/models";
const EMBEDDINGS_PATH = "/v1/embeddings";
// Base URL paths that mean the default Ark API (the host root, or a default
// API prefix selected by the administrator).
const DEFAULT_BASE_PATHS = [""];
// Client path -> [default Ark path at the host, path under a Base URL prefix].
const TEXT_PATHS = {
  "/v1/chat/completions": ["/api/v3/chat/completions", "/v3/chat/completions"],
  "/v1/responses": ["/api/v3/responses", "/v3/responses"],
  "/v1/messages": ["/api/compatible/v1/messages", "/v1/messages"],
  "/v1/embeddings": ["/api/v3/embeddings/multimodal", "/v3/embeddings/multimodal"],
  "/v1/models": ["/api/v3/models", "/v3/models"],
};

function fail(message) {
  throw new Error(message);
}

function isObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function trimmed(value) {
  return String(value === undefined || value === null ? "" : value).trim();
}

export function splitBase(baseUrl) {
  const match = /^(https?:\/\/[^/?#]+)([^?#]*)$/i.exec(trimmed(baseUrl));
  if (!match) fail("the channel Base URL must be an http(s) address");
  return { origin: match[1], path: match[2].replace(/\/+$/, "") };
}

// The text API prefix of a Base URL, or "" for the default Ark API.
export function apiPrefix(baseUrl) {
  const path = splitBase(baseUrl).path;
  return DEFAULT_BASE_PATHS.indexOf(path.toLowerCase()) >= 0 ? "" : path;
}

// Address of a text route. A Base URL with a path keeps every text request
// under it; there is no fallback to the default paths.
export function textUrl(baseUrl, clientPath) {
  const paths = TEXT_PATHS[clientPath];
  if (!paths) fail("this plugin has no Ark address for " + clientPath);
  const base = splitBase(baseUrl);
  const prefix = apiPrefix(baseUrl);
  return prefix ? base.origin + prefix + paths[1] : base.origin + paths[0];
}

// A type-60 New API channel: the same plugin answers on another gateway, which
// serves the Ark paths under the plugin's key with its own token.
function viaGateway(ctx) {
  return !!(ctx && ctx.upstream && ctx.upstream.kind === "new_api");
}

// Images and video: the default Ark paths at the Base URL host, or the other
// gateway's copies of them under the plugin key.
function mediaRoot(ctx) {
  if (viaGateway(ctx)) return trimmed(ctx.baseUrl).replace(/\/+$/, "") + "/" + PLUGIN_KEY;
  return splitBase(ctx.baseUrl).origin;
}

function bearer(ctx) {
  return "Bearer " + ctx.apiKey;
}

// The channel setting: Ark's own API, or an OpenAI-compatible relay.
export function upstreamType(ctx) {
  const config = isObject(ctx && ctx.config) ? ctx.config : {};
  return config.upstreamType === "openai" ? "openai" : "ark";
}

// A relay channel of this gateway (another New API gateway keeps its own paths).
function viaRelay(ctx) {
  return !viaGateway(ctx) && upstreamType(ctx) === "openai";
}

// The relay root: the Base URL as entered, OpenAI paths appended.
export function relayUrl(baseUrl, clientPath) {
  const base = splitBase(baseUrl);
  return base.origin + base.path + clientPath;
}

const RELAY_IMAGE_PATH = "/v1/images/generations";
const RELAY_VIDEO_ERROR = "Seedance video is not available when the channel's upstream type is OpenAI-compatible relay; use a channel with the Volcengine Ark upstream type";
const RELAY_IMAGE_STREAM_ERROR = "stream is not supported when the channel's upstream type is OpenAI-compatible relay";

// ---------------------------------------------------------------------------
// Seedance and Seedream

function objectValue(value, name) {
  if (value === undefined || value === null) return {};
  if (!isObject(value)) fail(name + " must be an object");
  return value;
}

function draftTaskIds(content) {
  const ids = [];
  if (!Array.isArray(content)) return ids;
  for (const item of content) {
    if (!isObject(item) || item.type !== "draft_task" || !isObject(item.draft_task)) continue;
    const id = trimmed(item.draft_task.id);
    if (id) ids.push(id);
  }
  return ids;
}

function rewriteDraftTaskContent(content, originTasks) {
  if (!Array.isArray(content)) return content;
  return content.map(function (item) {
    if (!isObject(item) || item.type !== "draft_task" || !isObject(item.draft_task) || !trimmed(item.draft_task.id)) return item;
    const publicId = trimmed(item.draft_task.id);
    let upstream = "";
    for (const task of Array.isArray(originTasks) ? originTasks : []) {
      if (task && task.taskId === publicId) {
        upstream = trimmed(task.upstreamTaskId);
        break;
      }
    }
    if (!upstream) fail("draft task " + publicId + " was not found");
    return Object.assign({}, item, { draft_task: Object.assign({}, item.draft_task, { id: upstream }) });
  });
}

export function normalizeResolution(value) {
  const raw = trimmed(value).toLowerCase();
  if (SEEDANCE_RESOLUTIONS.indexOf(raw) >= 0) return raw;
  const parts = raw.replace("*", "x").split("x");
  if (parts.length !== 2) return "720p";
  // Only exact presets override the legacy long-edge rule. Equal areas can
  // have very different dimensions (e.g. 1920x480 and 1280x720).
  const width = Number(parts[0]);
  const height = Number(parts[1]);
  const max = Math.max(width, height);
  const min = Math.min(width, height);
  for (const resolution of SEEDANCE_RESOLUTIONS) {
    for (const dims of VIDEO_SIZES[resolution]) {
      if (dims[0] === max && dims[1] === min) return resolution;
    }
  }
  if (max >= 3840) return "4k";
  if (max >= 1920) return "1080p";
  if (max >= 1280) return "720p";
  return "480p";
}

function hasVideo(content) {
  return Array.isArray(content) && content.some((item) => isObject(item) && item.type === "video_url");
}

// The estimate and the wire request must use the same duration. With a
// reference video Ark can infer an edit, which requires automatic duration.
function videoDuration(seconds, metadata, profile) {
  let duration = seconds === undefined ? metadata.duration : Number(seconds);
  if (duration === undefined) duration = hasVideo(metadata.content) ? -1 : 5;
  if (duration !== -1 && (!Number.isInteger(duration) || duration < 4 || duration > profile.maxDuration)) {
    fail("duration must be -1 or between 4 and " + profile.maxDuration);
  }
  return duration;
}

export function videoProfile(ctx) {
  for (const model of [ctx && ctx.upstreamModel, ctx && ctx.model].map(trimmed)) {
    if (Object.prototype.hasOwnProperty.call(VIDEO_MODELS, model)) return VIDEO_MODELS[model];
  }
  return DEFAULT_VIDEO_PROFILE;
}

// Resolution the reservation is estimated at: the requested tier or the tier
// of a WxH size, rejecting tiers the model does not offer. Without one the
// plugin sends and reserves 720p (Ark's own default).
function videoResolution(ctx) {
  const req = ctx.requestBody || {};
  const metadata = req.vendorBody || req.metadata || {};
  const profile = videoProfile(ctx);
  const raw = trimmed(metadata.resolution || req.resolution || req.size).toLowerCase();
  if (!raw) return "720p";
  const recognized = SEEDANCE_RESOLUTIONS.indexOf(raw) >= 0 || raw.replace("*", "x").split("x").length === 2;
  if (!recognized) fail("resolution must be one of " + profile.resolutions.join(", "));
  const resolution = normalizeResolution(raw);
  if (profile.resolutions.indexOf(resolution) < 0) fail(trimmed(ctx.upstreamModel || ctx.model) + " resolution must be one of " + profile.resolutions.join(", "));
  return resolution;
}

// Ark dimensions for 16:9, 4:3, 1:1 and 21:9, with the longer side first.
// Adaptive keeps the model's 16:9 estimate until Ark reports the actual usage.
const VIDEO_SIZES = {
  "480p": [[854, 480], [752, 560], [640, 640], [992, 432]],
  "720p": [[1280, 720], [1112, 834], [960, 960], [1470, 630]],
  "1080p": [[1920, 1080], [1664, 1248], [1440, 1440], [2206, 946]],
  "4k": [[3840, 2160], [3326, 2494], [2880, 2880], [4398, 1886]],
};

export function estimateTokens(seconds, resolution, ratio, profile) {
  const sizes = VIDEO_SIZES[resolution] || VIDEO_SIZES["720p"];
  let dims = sizes[0];
  if (ratio === "4:3" || ratio === "3:4") dims = sizes[1];
  else if (ratio === "1:1") dims = sizes[2];
  else if (ratio === "21:9") dims = sizes[3];
  else if (resolution === "480p" && profile && profile.wide480p) dims = profile.wide480p;
  return (seconds * dims[0] * dims[1] * 24) / 1024;
}

function imageModelCandidates(ctx) {
  const req = (ctx && ctx.requestBody) || {};
  return [ctx && ctx.upstreamModel, ctx && ctx.model, req.model].map(trimmed).filter(Boolean);
}

export function imageProfile(ctx) {
  for (const model of imageModelCandidates(ctx)) {
    if (Object.prototype.hasOwnProperty.call(IMAGE_MODELS, model)) return IMAGE_MODELS[model];
  }
  return DEFAULT_IMAGE_PROFILE;
}

function imageTask(ctx) {
  return imageModelCandidates(ctx).some((model) => Object.prototype.hasOwnProperty.call(IMAGE_MODELS, model)) || IMAGE_ACTIONS.indexOf(ctx && ctx.action) >= 0;
}

function imageSizePixels(value) {
  const match = /^(\d+)\s*[xX×*]\s*(\d+)$/.exec(trimmed(value));
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) return null;
  return { width: width, height: height, pixels: width * height };
}

function imageSize(size, profile, layered) {
  if (size === undefined) return { size: undefined, pixels: layered ? null : IMAGE_PRESET_PIXELS["2K"] };
  if (typeof size !== "string") fail("size must be a string");
  const preset = trimmed(size).toUpperCase();
  if (preset === "AUTO") {
    if (!layered) fail("size auto is only supported with layer decomposition");
    return { size: "auto", pixels: null };
  }
  if (IMAGE_RESOLUTIONS.indexOf(preset) >= 0) {
    const allowed = layered ? LAYER_SIZE_PRESETS : profile.presets;
    if (allowed.indexOf(preset) < 0) fail("size must be one of " + allowed.join(", ") + (layered ? ", auto" : " or width x height pixels"));
    return { size: preset, pixels: IMAGE_PRESET_PIXELS[preset] };
  }
  if (layered) fail("layer decomposition sizes must be one of " + LAYER_SIZE_PRESETS.join(", ") + ", auto");
  const dims = imageSizePixels(size);
  if (!dims) fail("size must be a resolution preset or width x height pixels");
  const ratio = dims.width / dims.height;
  if (dims.pixels < profile.minPixels || dims.pixels > profile.maxPixels || ratio < 1 / 16 || ratio > 16) fail("size is outside the model's pixel and aspect-ratio limits");
  return { size: dims.width + "x" + dims.height, pixels: dims.pixels };
}

// Builds the Ark /api/v3/images/generations body: documented fields are
// type-checked and model capabilities enforced; unsupported fields are rejected.
export function convertImage(ctx) {
  const req = ctx.requestBody || {};
  const model = trimmed(ctx.upstreamModel || req.model);
  if (!model) fail("model is required");
  const profile = imageProfile(ctx);
  const body = {};
  allowedFields(req, IMAGE_REQUEST_KEYS.concat(["model", "stream", "prompt", "image", "background", "tools"]));
  for (const key of Object.keys(req)) {
    if (key === "model" || key === "stream" || req[key] === undefined) continue;
    body[key] = req[key];
  }
  body.model = model;
  if (req.stream !== undefined && typeof req.stream !== "boolean") fail("stream must be a boolean");
  if (req.stream === true) body.stream = true;
  if (body.callback_url !== undefined) fail("callback_url is not supported");
  for (const key of ["watermark", "optimize_prompt", "layer_decomposition"]) {
    if (body[key] !== undefined && typeof body[key] !== "boolean") fail(key + " must be a boolean");
  }
  const layered = body.layer_decomposition === true;
  if (layered && !profile.layers) fail("layer_decomposition is not supported by this model");
  if (body.prompt !== undefined && typeof body.prompt !== "string") fail("prompt must be a string");
  if (!layered && !trimmed(body.prompt)) fail("prompt is required");
  const images = body.image === undefined ? [] : Array.isArray(body.image) ? body.image : [body.image];
  for (const image of images) {
    if (isObject(image) && typeof image.__fileRef === "string" && image.encoding === "dataUrl") continue;
    const value = typeof image === "string" ? trimmed(image) : "";
    if (!/^https?:\/\//i.test(value) && !IMAGE_DATA_URI.test(value)) fail("image must be an HTTP URL or a data:image/<format>;base64 URL with a lowercase format");
  }
  if (layered && images.length !== 1) fail("layer decomposition requires exactly one input image");
  if (images.length > profile.maxReferenceImages) fail("at most " + profile.maxReferenceImages + " reference images are supported");
  if (body.response_format !== undefined && body.response_format !== "url" && body.response_format !== "b64_json") fail("response_format must be url or b64_json");
  if (body.seed !== undefined && !Number.isInteger(body.seed)) fail("seed must be an integer");
  if (body.guidance_scale !== undefined && (typeof body.guidance_scale !== "number" || !Number.isFinite(body.guidance_scale))) fail("guidance_scale must be a number");
  if (body.output_format !== undefined) {
    if (body.output_format !== "png" && body.output_format !== "jpeg") fail("output_format must be png or jpeg");
    if (!profile.outputFormat) fail("output_format is not supported by this model");
  }
  if (body.background !== undefined) {
    if (body.background !== "opaque" && body.background !== "transparent" && !(profile.rgba && body.background === "auto")) fail("background must be " + (profile.rgba ? "auto, " : "") + "opaque or transparent");
    if (profile.background && !profile.rgba && body.background === "transparent" && images.length !== 1) fail("background transparent requires exactly one input image");
    if (profile.background && body.background === "transparent" && body.output_format === "jpeg") fail("background transparent cannot be combined with output_format jpeg");
  }
  if (body.tools !== undefined) {
    if (!Array.isArray(body.tools) || body.tools.some((tool) => !isObject(tool) || !trimmed(tool.type))) fail("tools must be an array of objects with a string type");
    if (!profile.tools) fail("tools are not supported by this model");
  }
  const promptOptions = objectValue(body.optimize_prompt_options, "optimize_prompt_options");
  if (promptOptions.mode !== undefined) {
    if (promptOptions.mode !== "standard" && promptOptions.mode !== "fast") fail("optimize_prompt_options.mode must be standard or fast");
    if (promptOptions.mode === "fast" && !profile.fastPromptMode) fail("optimize_prompt_options.mode fast is not supported by this model");
  }
  const sequential = body.sequential_image_generation;
  if (sequential !== undefined && sequential !== "auto" && sequential !== "disabled") fail("sequential_image_generation must be auto or disabled");
  if (sequential === "auto" && !profile.sequential && profile !== DEFAULT_IMAGE_PROFILE) fail("sequential_image_generation is not supported by this model");
  const options = objectValue(body.sequential_image_generation_options, "sequential_image_generation_options");
  let maxImages = 15;
  if (options.max_images !== undefined) {
    if (!Number.isInteger(options.max_images) || options.max_images < 1 || options.max_images > 15) fail("max_images must be an integer between 1 and 15");
    maxImages = options.max_images;
  }
  const layerOptions = objectValue(body.layer_decomposition_options, "layer_decomposition_options");
  let layerImages = profile.layerImages ? DEFAULT_LAYER_IMAGES : MAX_IMAGE_OUTPUTS;
  if (profile.layerImages && layerOptions.max_images !== undefined) {
    if (!Number.isInteger(layerOptions.max_images) || layerOptions.max_images < 2 || layerOptions.max_images > profile.layerImages) fail("layer_decomposition_options.max_images must be an integer between 2 and " + profile.layerImages);
    layerImages = layerOptions.max_images;
  }
  const size = imageSize(body.size === undefined ? (layered ? "auto" : "2K") : body.size, profile, layered);
  if (size.size !== undefined) body.size = size.size;
  // Submit-time estimate; extractUsageOnComplete overlays the delivered tiers.
  let imageCount = 1;
  if (layered) imageCount = layerImages;
  else if (sequential === "auto") imageCount = Math.max(1, Math.min(maxImages, 15 - images.length));
  // size auto (layers) reserves the middle tier; settlement uses the delivered sizes.
  const higherTier = size.pixels === null || size.pixels > IMAGE_TIER_MAX_PIXELS;
  const largestTier = size.pixels !== null && size.pixels > IMAGE_LARGE_TIER_MAX_PIXELS;
  return {
    body: body,
    action: images.length ? "image_to_image" : "text_to_image",
    facts: seedreamUsageFacts(higherTier ? 0 : imageCount, higherTier ? imageCount : 0, images.length, layered, profile.largeTier ? (largestTier ? imageCount : 0) : undefined),
  };
}

function imageEntries(body) {
  const data = body && body.data;
  return Array.isArray(data) ? data.filter(isObject) : [];
}

function imageURLEntries(body) {
  return imageEntries(body).filter((item) => trimmed(item.url));
}

function deliveredImages(body) {
  return imageEntries(body).filter((item) => trimmed(item.url) || trimmed(item.b64_json));
}

function imagePayloads(body, profile) {
  const maxOutputs = profile.layerImages || MAX_IMAGE_OUTPUTS;
  const payloads = deliveredImages(body);
  if (payloads.length > maxOutputs) fail("too many output images");
  const count = (body.usage || {}).generated_images;
  if (count !== undefined && (!Number.isInteger(count) || count < 0 || count > maxOutputs || count !== payloads.length)) fail("invalid upstream generated_images");
  return payloads;
}

// Completion facts: each delivered image (each layer, too) at its own tier from data[].size;
// usage.input_images replaces the estimated reference count when it is sane.
function imageUsage(body, profile) {
  const usage = body.usage || {};
  const payloads = imagePayloads(body, profile);
  const facts = {};
  if (hasLowerImageTier(profile)) {
    let lower = 0;
    let higher = 0;
    let largest = 0;
    let sized = true;
    for (const item of payloads) {
      const dims = imageSizePixels(item.size);
      if (!dims) {
        sized = false;
        break;
      }
      if (dims.pixels > IMAGE_TIER_MAX_PIXELS) higher += 1;
      else lower += 1;
      if (dims.pixels > IMAGE_LARGE_TIER_MAX_PIXELS) largest += 1;
    }
    if (sized) {
      facts.images_up_to_1_5k = lower;
      facts.images_above_1_5k = higher;
      if (profile.largeTier) facts.images_above_4_63m = largest;
    }
  } else {
    facts.images_up_to_1_5k = 0;
    facts.images_above_1_5k = payloads.length;
  }
  if (Number.isInteger(usage.input_images) && usage.input_images >= 0 && usage.input_images <= MAX_REFERENCE_IMAGES) facts.input_images = usage.input_images;
  return facts;
}

const ERROR_CODES = { 400: "InvalidParameter", 401: "AuthenticationError", 403: "AccessDenied", 404: "NotFound", 408: "RequestTimeout", 413: "InvalidParameter", 429: "AccountRateLimitExceeded" };

export const native = {
  // Ark's own body, sent as is for Ark to check. callback_url would hand out
  // Ark's own task ids, which the gateway does not use.
  createTask: function (ctx) {
    if (!ctx.body || ctx.body.kind !== "json") fail("JSON body required");
    const body = ctx.body.value;
    if (!isObject(body)) fail("request body must be an object");
    const model = trimmed(body.model);
    if (!model) fail("model is required");
    if (body.callback_url !== undefined && body.callback_url !== null) fail("callback_url is not supported; query the task instead");
    if (body.content !== undefined && !Array.isArray(body.content)) fail("content must be an array");
    if (!(body.content || []).some(isObject)) fail("content is required");
    for (const item of body.content) {
      if (isObject(item) && item.type === "text" && item.text !== undefined && typeof item.text !== "string") fail("content text must be a string");
    }
    const hasReference = body.content.some((item) => isObject(item) && item.type !== "text");
    const profile = videoProfile({ model: model });
    videoDuration(undefined, body, profile);
    validateVideo(body, profile);
    const intent = { kind: "submit", model: model, action: hasReference ? "image_to_video" : "text_to_video", requestBody: { model: model, vendorBody: body } };
    const originTaskIds = draftTaskIds(body.content);
    if (originTaskIds.length) intent.originTaskIds = originTaskIds;
    return intent;
  },
  taskCreated: function (ctx, task) {
    const data = isObject(task.data) ? task.data : {};
    return Object.assign({}, data, { id: task.task_id });
  },
  // Gateway polls can request the original counters for independent validation.
  taskStatus: function (ctx, task) {
    const statusMap = { NOT_START: "queued", SUBMITTED: "queued", QUEUED: "queued", IN_PROGRESS: "running", SUCCESS: "succeeded", FAILURE: "failed" };
    const data = isObject(task.data) ? task.data : {};
    const output = Object.assign({}, data, { id: task.task_id });
    const mode = ctx && ctx.query && ctx.query.ark_usage;
    const usage = settledVideoUsage(task, Array.isArray(mode) && mode.length === 1 && mode[0] === "receipt");
    if (usage) output.usage = usage;
    else delete output.usage;
    if (typeof output.status !== "string") output.status = statusMap[task.status] || "queued";
    if (task.status === "FAILURE" && (output.status === "queued" || output.status === "running")) {
      output.status = "failed";
      output.error = { code: "InternalServiceError", message: task.fail_reason || "task failed" };
    }
    return output;
  },
  createImage: function (ctx) {
    if (!ctx.body || ctx.body.kind !== "json") fail("JSON body required");
    const body = ctx.body.value;
    if (!isObject(body)) fail("request body must be an object");
    const model = trimmed(body.model);
    if (!model) fail("model is required");
    const requestBody = Object.assign({}, body, { model: model });
    const converted = convertImage({ model: model, requestBody: requestBody });
    return { kind: "submit", model: model, action: converted.action, requestBody: requestBody };
  },
  imageCreated: function (ctx, task) {
    return isObject(task.data) ? task.data : {};
  },
  error: function (ctx, error) {
    return { error: { code: ERROR_CODES[error.httpStatus] || "InternalServiceError", message: error.message } };
  },
};

function allowedFields(body, keys) {
  for (const key of Object.keys(body)) if (!keys.includes(key)) fail(key + " is not supported");
}

function validateVideo(body, profile) {
  allowedFields(body, ["model", "content", "resolution", "duration", "ratio", "seed", "watermark", "camera_fixed", "generate_audio", "return_last_frame", "tools"]);
  if (!Array.isArray(body.content) || !body.content.length) fail("content is required");
  for (const item of body.content) {
    if (!isObject(item)) fail("content items must be objects");
    allowedFields(item, ["type", "text", "image_url", "video_url", "audio_url", "role"]);
    if (item.type === "text") {
      if (typeof item.text !== "string") fail("content text must be a string");
    } else if (["image_url", "video_url", "audio_url"].includes(item.type)) {
      const value = item[item.type];
      if (!isObject(value) || typeof value.url !== "string" || !/^https?:\/\//.test(value.url)) fail("media references must be HTTP URLs");
      allowedFields(value, ["url"]);
    } else fail("unsupported content type");
  }
  if (body.resolution !== undefined && !profile.resolutions.includes(body.resolution)) fail("unsupported resolution");
  if (body.ratio !== undefined && !["21:9", "16:9", "4:3", "1:1", "3:4", "9:16", "adaptive"].includes(body.ratio)) fail("unsupported ratio");
  for (const key of ["watermark", "camera_fixed", "generate_audio", "return_last_frame"]) if (body[key] !== undefined && typeof body[key] !== "boolean") fail(key + " must be a boolean");
  if (body.seed !== undefined && !Number.isInteger(body.seed)) fail("seed must be an integer");
}

function jsonHeaders(ctx, accept) {
  return { "Content-Type": "application/json", Accept: accept || "application/json", Authorization: bearer(ctx) };
}

function videoAction(content) {
  return (content || []).some((item) => isObject(item) && item.type !== "text") ? "image_to_video" : "text_to_video";
}

export function buildSubmitRequest(ctx) {
  if (imageTask(ctx) && viaRelay(ctx)) {
    const converted = convertImage(ctx);
    if (converted.body.stream === true) fail(RELAY_IMAGE_STREAM_ERROR);
    return {
      url: relayUrl(ctx.baseUrl, RELAY_IMAGE_PATH),
      method: "POST",
      headers: jsonHeaders(ctx),
      body: converted.body,
      action: converted.action,
      rewriteModel: converted.body.model,
    };
  }
  if (imageTask(ctx)) {
    const converted = convertImage(ctx);
    const streaming = converted.body.stream === true;
    return {
      url: mediaRoot(ctx) + "/api/v3/images/generations",
      method: "POST",
      headers: jsonHeaders(ctx, streaming ? "text/event-stream" : "application/json"),
      body: converted.body,
      action: converted.action,
      rewriteModel: converted.body.model,
      responseType: streaming ? "sse" : "json",
    };
  }
  if (viaRelay(ctx)) fail(RELAY_VIDEO_ERROR);
  const req = ctx.requestBody || {};
  const { resolution, duration, profile } = videoReservation(ctx);
  if (req.vendorBody) {
    const sent = Object.assign({}, req.vendorBody, { model: ctx.upstreamModel || req.vendorBody.model });
    sent.content = rewriteDraftTaskContent(sent.content, ctx.originTasks);
    if (sent.resolution === undefined) sent.resolution = resolution;
    sent.duration = duration;
    validateVideo(sent, profile);
    return { url: mediaRoot(ctx) + "/api/v3/contents/generations/tasks", method: "POST", headers: jsonHeaders(ctx), body: sent, action: videoAction(sent.content), rewriteModel: sent.model };
  }
  // OpenAI video fields mapped onto Ark's: prompt, images, seconds, size.
  if (req.prompt !== undefined && typeof req.prompt !== "string") fail("prompt must be a string");
  const metadata = objectValue(req.metadata, "metadata");
  const body = Object.assign({ model: req.model || "", content: [] }, metadata);
  if (body.content !== undefined && !Array.isArray(body.content)) fail("metadata.content must be an array");
  const imageContent = [];
  for (const url of Array.isArray(req.images) ? req.images : []) imageContent.push({ type: "image_url", image_url: { url: url } });
  body.content = imageContent.concat(body.content || []).filter((item) => isObject(item) && item.type !== "text");
  if (trimmed(req.prompt) || !body.content.length) body.content.push({ type: "text", text: req.prompt || "" });
  body.content = rewriteDraftTaskContent(body.content, ctx.originTasks);
  for (const key of ["ratio", "watermark", "seed", "camera_fixed", "generate_audio", "return_last_frame"]) {
    if (req[key] !== undefined && body[key] === undefined) body[key] = req[key];
  }
  body.duration = duration;
  body.resolution = resolution;
  body.model = ctx.upstreamModel || body.model;
  validateVideo(body, profile);
  return { url: mediaRoot(ctx) + "/api/v3/contents/generations/tasks", method: "POST", headers: jsonHeaders(ctx), body: body, action: videoAction(body.content), rewriteModel: body.model };
}

// Ark's image stream: partial_succeeded / partial_failed per image, completed
// with the usage, a bare error, and [DONE].
export function parseSubmitEvent(ctx, event, previousState) {
  const state = previousState ? JSON.parse(JSON.stringify(previousState)) : { data: [] };
  if (trimmed(event.data) === "[DONE]") return { state: state, done: true };
  const body = JSON.parse(event.data);
  if (!isObject(body)) fail("invalid image stream event");
  if (body.type === "image_generation.partial_succeeded") {
    const image = { image_index: body.image_index, size: body.size };
    if (trimmed(body.url)) image.url = body.url;
    else if (trimmed(body.b64_json)) image.b64_json = "streamed";
    state.data.push(image);
  } else if (body.type === "image_generation.partial_failed") {
    state.data.push({ image_index: body.image_index, error: body.error });
  } else if (body.type === "image_generation.completed") {
    state.model = body.model;
    state.created = body.created;
    if (body.usage) state.usage = body.usage;
  } else if (body.error) {
    state.error = body.error;
  }
  return { state: state, done: false };
}

// An OpenAI image reply has no per-image size: each delivered image gets the
// requested size, so settlement prices it at the requested tier.
function relayImageBody(ctx, body) {
  if (!isObject(body) || !Array.isArray(body.data)) return body;
  const size = convertImage(ctx).body.size;
  const dims = imageSizePixels(size);
  const preset = IMAGE_PRESET_PIXELS[trimmed(size).toUpperCase()];
  const side = Math.round(Math.sqrt(preset || IMAGE_PRESET_PIXELS["2K"]));
  const label = dims ? dims.width + "x" + dims.height : side + "x" + side;
  return Object.assign({}, body, {
    data: body.data.map((item) => (isObject(item) && !trimmed(item.size) && (trimmed(item.url) || trimmed(item.b64_json)) ? Object.assign({}, item, { size: label }) : item)),
  });
}

export function parseSubmitResponse(ctx, resp) {
  const body = imageTask(ctx) && viaRelay(ctx) ? relayImageBody(ctx, resp && resp.body) : resp && resp.body;
  if (imageTask(ctx)) {
    if (!isObject(body)) fail("invalid image generation response");
    const payloads = deliveredImages(body);
    const taskId = trimmed(ctx.publicTaskId);
    if (!payloads.length) {
      const failure = isObject(body.error) ? (trimmed(body.error.code) || "upstream_error") + ": " + (trimmed(body.error.message) || "image generation failed") : "image generation returned no images";
      if (taskId && (ctx.requestBody || {}).stream === true && (body.error || body.usage)) return { taskId: taskId, taskData: body, immediate: { status: "FAILURE", reason: failure } };
      fail(failure);
    }
    if (!taskId) fail("missing gateway task id");
    const url = payloads.find((item) => trimmed(item.url));
    return { taskId: taskId, taskData: body, immediate: { status: "SUCCESS", progress: "100%", url: url ? trimmed(url.url) : "" } };
  }
  if (isObject(body) && isObject(body.error)) fail((trimmed(body.error.code) || "upstream_error") + ": " + trimmed(body.error.message));
  if (!isObject(body) || typeof body.id !== "string" || !body.id.trim()) fail("task_id is empty");
  // Query hooks don't receive the submitted request. Keep only its billing bounds.
  const { resolution, maxSeconds } = videoReservation(ctx);
  return { taskId: trimmed(body.id), taskData: body, state: { resolution, maxSeconds } };
}

function videoReservation(ctx) {
  const req = ctx.requestBody || {};
  const metadata = req.vendorBody || req.metadata || {};
  const profile = videoProfile(ctx);
  // Generic task submissions can include both formats. The native body owns
  // its timing and ratio, including the defaults we send when they are absent.
  const duration = videoDuration(req.vendorBody ? undefined : req.seconds, metadata, profile);
  const ratio = !req.vendorBody && metadata.ratio === undefined ? req.ratio : metadata.ratio;
  const video = hasVideo(metadata.content);
  // Ark meters the total reference clip length, unavailable at submission.
  // Reserve the input ceiling once and replace the estimate with Ark's usage.
  const maxSeconds = (duration === -1 ? profile.maxDuration : duration) + (video ? profile.maxDuration : 0);
  const resolution = videoResolution(ctx);
  return { duration, maxSeconds, resolution, ratio, profile, video };
}

export function extractUsage(ctx) {
  if (imageTask(ctx)) {
    const facts = convertImage(ctx).facts;
    if (ctx.usagePurpose === "billing_ratios") return { image_count: facts.images_up_to_1_5k + facts.images_above_1_5k };
    return facts;
  }
  if (viaRelay(ctx)) fail(RELAY_VIDEO_ERROR);
  if (ctx.usagePurpose === "billing_ratios") return null;
  const { maxSeconds, resolution, ratio, profile, video } = videoReservation(ctx);
  return { tokens: estimateTokens(maxSeconds, resolution, ratio, profile), resolution, video_input: video ? "video" : "none" };
}

export function extractUsageOnSubmit(ctx, body) {
  if (!imageTask(ctx)) return null;
  const count = imagePayloads(body || {}, imageProfile(ctx)).length;
  return count ? { image_count: count } : {};
}

export function buildQueryRequest(ctx) {
  const suffix = viaGateway(ctx) ? "?ark_usage=receipt" : "";
  return { url: mediaRoot(ctx) + "/api/v3/contents/generations/tasks/" + encodeURIComponent(ctx.taskId) + suffix, method: "GET", headers: { Accept: "application/json", Authorization: bearer(ctx) } };
}

// A pre-upgrade job may have no submission state. Only remember an explicit
// top-level tier from a progress response belonging to this upstream job.
// It can constrain validation but must never replace the frozen price tier.
function progressTier(task, body, profile) {
  if (!task.taskId || !isObject(body) || body.id !== task.taskId) return undefined;
  if (body.status !== "running" && body.status !== "queued") return undefined;
  const tier = typeof body.resolution === "string" ? body.resolution.trim().toLowerCase() : "";
  return profile.resolutions.includes(tier) ? tier : undefined;
}

// Allow any supported aspect ratio and one second for frame rounding.
function videoTokenLimit(seconds, resolution, profile) {
  let limit = 0;
  for (const ratio of ["16:9", "4:3", "1:1", "21:9"]) {
    limit = Math.max(limit, Math.ceil(estimateTokens(seconds + 1, resolution, ratio, profile)));
  }
  return limit;
}

function reportedDuration(body, profile) {
  const seconds = body.duration;
  return Number.isInteger(seconds) && seconds >= 4 && seconds <= profile.maxDuration ? seconds : undefined;
}

// Ark's two video counters are equivalent. Two distinct values inside the
// task bounds are ambiguous, even when one of them looks more realistic.
function videoCounters(usage) {
  return [usage.completion_tokens, usage.total_tokens].filter((n) => Number.isInteger(n) && n > 0);
}

function settledVideoUsage(task, receiptMode) {
  const usage = task.data && task.data.usage;
  if (task.status !== "SUCCESS" || !isObject(usage) || task.data.status !== "succeeded") return null;
  const counters = videoCounters(usage);
  if (!counters.length) return null;
  // Only the caller polling this gateway can replay the original bounds.
  // Never feed it a number reconstructed by a public presenter.
  if (receiptMode && counters.length === 2 && counters[0] !== counters[1]) return usage;
  let tokens = counters[0];
  if (counters.length === 2 && counters[0] > counters[1]) {
    // Both counters could belong to a historical completion-first receipt.
    // TaskView omits the original reservation, including reference video.
    // Only prefer the smaller counter if the first exceeds even that ceiling.
    const profile = videoProfile(task.data);
    const tier = typeof task.data.resolution === "string" ? task.data.resolution.trim().toLowerCase() : "";
    if (task.data.resolution !== undefined && !profile.resolutions.includes(tier)) return null;
    const output = reportedDuration(task.data, profile);
    const seconds = (output || profile.maxDuration) + profile.maxDuration;
    const maximum = tier ? videoTokenLimit(seconds, tier, profile)
      : Math.max(...profile.resolutions.map((r) => videoTokenLimit(seconds, r, profile)));
    if (tokens > maximum) {
      if (counters[1] > maximum) return null;
      tokens = counters[1];
    } else if (!tier || tokens > videoTokenLimit(output || 4, tier, profile)) {
      // The same public response could have been billed under different
      // input conditions. Suppress the disputed value on both public routes.
      return null;
    }
  }
  return Object.assign({}, usage, { completion_tokens: tokens, total_tokens: tokens });
}

function videoReceipt(task, body) {
  if (!isObject(body.content) || !isObject(body.usage)) return null;
  const url = body.content.video_url;
  if (typeof url !== "string") return null;
  const link = /^https?:\/\/(?:[a-z0-9][a-z0-9.-]*|\[[a-f0-9:]+\])(?::(\d{1,5}))?(?:[/?#][^\s\\]*)?$/i.exec(url);
  if (!link || (link[1] && (Number(link[1]) < 1 || Number(link[1]) > 65535))) return null;

  const profile = videoProfile(task);
  const state = task.state || {};
  const previous = state.resolution || state.legacyResolution || progressTier(task, task.data, profile);
  // A tier from a progress update constrains the receipt but is not a
  // settlement fact. Never let a nested hint override either saved tier.
  let raw = body.resolution;
  if (raw === undefined) raw = state.resolution;
  if (raw === undefined && !previous) raw = body.content.resolution;
  if (raw !== undefined && typeof raw !== "string") return null;
  const resolution = raw === undefined ? undefined : raw.trim().toLowerCase();
  if (previous && resolution !== undefined && previous !== resolution) return null;
  const tier = resolution === undefined ? previous : resolution;
  if (tier !== undefined && !profile.resolutions.includes(tier)) return null;

  const seconds = Number.isInteger(state.maxSeconds) && state.maxSeconds > 0
    ? Math.min(state.maxSeconds, profile.maxDuration * 2)
    : (reportedDuration(body, profile) || profile.maxDuration) + profile.maxDuration;
  // Without tier evidence a count must be safe at every possible frozen
  // price tier. Do not infer a higher resolution from a large counter.
  const limit = tier ? videoTokenLimit(seconds, tier, profile)
    : Math.min(...profile.resolutions.map((r) => videoTokenLimit(seconds, r, profile)));
  const counters = videoCounters(body.usage);
  if (!tier && counters.length === 2 && counters[0] !== counters[1]) return null;
  const valid = counters.filter((n) => n <= limit);
  if (!valid.length || (valid.length === 2 && valid[0] !== valid[1])) return null;
  return { tokens: valid[0], resolution, url };
}

export function parseTaskResult(ctx, body) {
  if (!isObject(body)) return { status: "UNKNOWN", reason: "unreadable task reply" };
  // Progress updates may omit the ID. Never finalize an unbound task.
  const terminal = ["succeeded", "failed", "expired", "cancelled"].includes(body.status);
  if (ctx.taskId && (terminal || body.id !== undefined) && body.id !== ctx.taskId) fail("Invalid Seedance task id");
  if (body.status === "queued" || body.status === "running") {
    const result = body.status === "queued" ? { status: "QUEUED", progress: "10%" } : { status: "IN_PROGRESS", progress: "50%" };
    if (!ctx.state) {
      const profile = videoProfile(ctx);
      const tier = progressTier(ctx, ctx.data, profile) || progressTier(ctx, body, profile);
      if (tier) result.state = { legacyResolution: tier };
    }
    return result;
  }
  if (body.status === "succeeded") {
    const receipt = videoReceipt(ctx, body);
    // A parse error retries the same task under the host's polling policy.
    if (!receipt) fail("Invalid Seedance video URL, resolution or token usage");
    return { status: "SUCCESS", progress: "100%", url: receipt.url, completionTokens: receipt.tokens, totalTokens: receipt.tokens };
  }
  if (body.status === "failed" || body.status === "expired" || body.status === "cancelled") {
    const reason = isObject(body.error) && body.error.message ? body.error.message : body.status;
    return { status: "FAILURE", progress: "100%", reason: reason };
  }
  return { status: "UNKNOWN", reason: "unrecognized status: " + trimmed(body.status) };
}

function artifactData(ctx) {
  const data = (ctx && ctx.data) || {};
  if (isObject(data.data) && data.data.task_id && Object.prototype.hasOwnProperty.call(data.data, "data")) return data.data.data || {};
  return data;
}

export function listArtifacts(task) {
  if (!task || task.status !== "SUCCESS") return [];
  const data = artifactData(task);
  if (imageTask(task) || Array.isArray(data.data)) {
    return imageURLEntries(data).map(function (item, index) {
      const artifact = { key: "image-" + (index + 1), type: "image" };
      if (item.output_format === "png") artifact.mimeType = "image/png";
      else if (item.output_format === "jpeg") artifact.mimeType = "image/jpeg";
      return artifact;
    });
  }
  const content = data.content || {};
  const artifacts = [];
  if (trimmed(content.video_url)) artifacts.push({ key: "video", type: "video", mimeType: "video/mp4" });
  if (trimmed(content.last_frame_url)) artifacts.push({ key: "last_frame", type: "image", mimeType: "image/png" });
  return artifacts;
}

// Ark result links are signed: downloads go there without credentials.
// Through another New API gateway, video artifacts come from that gateway's
// artifact endpoint with the token; images (never stored there) keep Ark's links.
export function buildContentRequest(ctx) {
  const method = (ctx.clientRequest && ctx.clientRequest.method) || "GET";
  const key = trimmed(ctx.artifactKey);
  if (viaGateway(ctx) && !key.startsWith("image-")) {
    if (!trimmed(ctx.upstreamTaskId)) fail("artifact_not_found");
    return {
      url: trimmed(ctx.baseUrl).replace(/\/+$/, "") + "/v1/tasks/" + encodeURIComponent(ctx.upstreamTaskId) + "/artifacts/" + encodeURIComponent(key) + "/content",
      method: method,
      headers: { Authorization: bearer(ctx) },
    };
  }
  let data = artifactData(ctx);
  if (!key.startsWith("image-") && ctx.upstreamTaskId && typeof utils !== "undefined" && typeof utils.fetch === "function") {
    try {
      const fresh = utils.fetch({ url: mediaRoot(ctx) + "/api/v3/contents/generations/tasks/" + encodeURIComponent(ctx.upstreamTaskId), method: "GET", headers: { Authorization: bearer(ctx) } });
      const reply = typeof fresh.body === "string" ? parseJSON(fresh.body) : fresh.body;
      if (fresh.status >= 200 && fresh.status < 300 && isObject(reply) && reply.id === ctx.upstreamTaskId && isObject(reply.content)) data = reply;
    } catch (e) {
      // A failed refresh keeps the stored signed URL.
    }
  }
  let url = "";
  if (key.startsWith("image-")) {
    const entries = imageURLEntries(data);
    const index = Number(key.slice(6)) - 1;
    url = index >= 0 && index < entries.length ? trimmed(entries[index].url) : "";
  } else {
    if (ctx.upstreamTaskId && data.id !== undefined && data.id !== ctx.upstreamTaskId) fail("artifact_not_found");
    const content = data.content || {};
    const urls = { video: content.video_url, last_frame: content.last_frame_url };
    url = trimmed(urls[key]);
  }
  if (!url) fail("artifact_not_found");
  return { url: url, method: method, credentialless: true };
}

export function extractUsageOnComplete(task, taskResult, body) {
  if (imageTask(task)) {
    if (!body) return null;
    return imageUsage(body, imageProfile(task));
  }
  if (!isObject(body) || body.status !== "succeeded" || (task.taskId && body.id !== task.taskId)) return null;
  const receipt = videoReceipt(task, body);
  if (!receipt) return null;
  // Completion facts overlay the original pricing snapshot in New API.
  if (receipt.resolution === undefined) return { tokens: receipt.tokens };
  return { tokens: receipt.tokens, resolution: receipt.resolution };
}

// ---------------------------------------------------------------------------
// OpenAI images and videos

export const protocols = {
  openai_image: {
    decodeRequest: function (ctx) {
      const model = trimmed(ctx.model);
      if (!model) fail("model is required");
      let req = {};
      const uploads = [];
      if (ctx.body && ctx.body.kind === "json") {
        if (!isObject(ctx.body.value)) fail("request body must be an object");
        req = ctx.body.value;
      } else if (ctx.body && ctx.body.kind === "multipart") {
        const fields = ctx.body.fields || {};
        for (const name of Object.keys(fields)) {
          if (fields[name].length > 1) fail(name + " must be provided once");
          req[name] = fields[name][0];
        }
        for (const key of ["n", "seed", "guidance_scale"]) if (req[key] !== undefined) req[key] = Number(req[key]);
        for (const key of ["stream", "watermark", "optimize_prompt", "layer_decomposition"]) {
          if (req[key] === undefined) continue;
          if (req[key] !== "true" && req[key] !== "false") fail(key + " must be true or false");
          req[key] = req[key] === "true";
        }
        for (const key of ["optimize_prompt_options", "sequential_image_generation_options", "layer_decomposition_options", "tools"]) {
          if (req[key] === undefined) continue;
          try {
            req[key] = JSON.parse(req[key]);
          } catch (e) {
            fail(key + " must be a JSON string");
          }
        }
        for (const file of ctx.body.files || []) {
          if (!/^image(\[\d*\])?$/.test(file.field)) fail(file.field + " is not supported");
          const mimeType = trimmed(file.mimeType).toLowerCase();
          uploads.push({ __fileRef: file.ref, encoding: "dataUrl", mimeType: /^image\/[a-z0-9.+-]+$/.test(mimeType) ? mimeType : "image/png", maxBytes: MAX_INPUT_IMAGE_BYTES });
        }
      } else fail("JSON or multipart body required");
      allowedFields(req, IMAGE_REQUEST_KEYS.concat(["model", "prompt", "image", "background", "tools", "stream", "n", "mask", "user"]));
      if (req.stream !== undefined && req.stream !== false) fail("stream is not supported; the complete image response is returned once all images are generated");
      if (req.response_format !== undefined && req.response_format !== "url" && req.response_format !== "b64_json") fail("response_format must be url or b64_json");
      if (req.n !== undefined && req.n !== null && req.n !== 1) fail("n must be 1; use sequential_image_generation for multiple images");
      if (req.mask !== undefined) fail("mask is not supported");
      const requestBody = { model: model };
      for (const key of IMAGE_REQUEST_KEYS.concat(["prompt", "image", "background", "tools"])) {
        if (key !== "response_format" && Object.prototype.hasOwnProperty.call(req, key)) requestBody[key] = req[key];
      }
      if (uploads.length) requestBody.image = [].concat(requestBody.image === undefined ? [] : requestBody.image, uploads);
      const converted = convertImage({ model: model, requestBody: requestBody });
      if (ctx.operation === "edit" && converted.action !== "image_to_image") fail("image is required");
      return { kind: "submit", model: model, action: converted.action, requestBody: requestBody };
    },
    render: function (ctx, task) {
      return {
        created: task.created_at,
        data: imageURLEntries(artifactData(task)).map(function (item) {
          return { url: trimmed(item.url) };
        }),
      };
    },
  },
  openai_video: {
    decodeRequest: function (ctx) {
      if (!ctx.body || (ctx.body.kind !== "json" && ctx.body.kind !== "multipart")) fail("JSON or multipart body required");
      let req;
      if (ctx.body.kind === "json") {
        if (!isObject(ctx.body.value)) fail("JSON object required");
        req = Object.assign({}, ctx.body.value);
      } else {
        if ((ctx.body.files || []).length) fail("image and video references must be URLs (image, images or metadata.content)");
        req = {};
        const fields = ctx.body.fields || {};
        for (const name of Object.keys(fields)) {
          if (fields[name].length > 1) fail(name + " must be provided once");
          req[name] = fields[name][0];
        }
        if (req.metadata !== undefined) {
          let parsed = null;
          try {
            parsed = JSON.parse(req.metadata);
          } catch (e) {
            parsed = null;
          }
          if (!isObject(parsed)) fail("metadata must be a JSON object string");
          req.metadata = parsed;
        }
      }
      allowedFields(req, ["model", "prompt", "seconds", "duration", "size", "resolution", "ratio", "image", "images", "input_reference", "generate_audio", "watermark", "seed", "return_last_frame", "camera_fixed", "metadata"]);
      if (req.prompt !== undefined && typeof req.prompt !== "string") fail("prompt must be a string");
      if (req.metadata !== undefined && !isObject(req.metadata)) fail("metadata must be an object");
      const seconds = req.seconds === undefined ? req.duration : req.seconds;
      if (seconds !== undefined && !["number", "string"].includes(typeof seconds)) fail("seconds must be a number or numeric string");
      if (seconds !== undefined && Number(seconds) !== -1 && (!Number.isInteger(Number(seconds)) || Number(seconds) < 4 || Number(seconds) > 30)) fail("seconds must be -1 or between 4 and 30");
      if (req.images !== undefined && !Array.isArray(req.images)) fail("images must be an array");
      const images = [];
      for (const image of [req.input_reference, req.image].concat(Array.isArray(req.images) ? req.images : [])) {
        if (image === undefined || image === null) continue;
        if (typeof image !== "string" || !trimmed(image)) fail("image references must be URL strings");
        if (images.indexOf(trimmed(image)) < 0) images.push(trimmed(image));
      }
      const requestBody = { model: ctx.model };
      if (req.prompt !== undefined) requestBody.prompt = req.prompt;
      if (seconds !== undefined) requestBody.seconds = String(seconds);
      if (images.length) requestBody.images = images;
      const metadata = Object.assign({}, req.metadata || {});
      if (req.resolution !== undefined) metadata.resolution = req.resolution;
      else if (req.size !== undefined && metadata.resolution === undefined) metadata.resolution = normalizeResolution(req.size);
      requestBody.metadata = metadata;
      for (const key of ["ratio", "watermark", "seed", "camera_fixed", "generate_audio", "return_last_frame"]) if (req[key] !== undefined) requestBody[key] = req[key];
      if (!trimmed(req.prompt) && !images.length && !(metadata.content || []).length) fail("prompt is required");
      const intent = { kind: "submit", model: ctx.model, action: images.length ? "image_to_video" : "text_to_video", requestBody: requestBody };
      const originTaskIds = draftTaskIds(metadata.content);
      if (originTaskIds.length) intent.originTaskIds = originTaskIds;
      return intent;
    },
    render: function (ctx, task) {
      const data = isObject(task.data) ? task.data : {};
      const statusMap = { NOT_START: "queued", SUBMITTED: "queued", QUEUED: "queued", IN_PROGRESS: "in_progress", SUCCESS: "completed", FAILURE: "failed" };
      const output = {
        id: task.task_id,
        object: "video",
        model: task.properties ? task.properties.origin_model_name || "" : "",
        status: statusMap[task.status] || "queued",
        progress: Number(String(task.progress || "0").replace("%", "")) || 0,
        created_at: task.created_at,
      };
      if (task.status === "SUCCESS") output.completed_at = task.updated_at;
      // The public task omits the submitted tier. A nested hint may differ from it.
      const resolution = typeof data.resolution === "string" ? data.resolution.trim().toLowerCase() : "";
      if (SEEDANCE_RESOLUTIONS.includes(resolution)) output.resolution = resolution;
      const usage = settledVideoUsage(task);
      if (usage) output.usage = usage;
      if (task.status === "FAILURE") output.error = { message: (isObject(data.error) && data.error.message) || task.fail_reason || "task failed", code: (isObject(data.error) && data.error.code) || "task_failed" };
      return output;
    },
  },
};

// ---------------------------------------------------------------------------
// Provider part: text routes, embeddings and the model list

function convertError(status, message, code) {
  const error = { status: status, message: message, type: "upstream_error" };
  if (code) error.code = code;
  return { error: error };
}

function parseJSON(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function upstreamMessage(parsed, text) {
  if (isObject(parsed) && isObject(parsed.error) && parsed.error.message) return String(parsed.error.message);
  if (isObject(parsed) && parsed.message) return String(parsed.message);
  return String(text || "").slice(0, 512) || "upstream error";
}

function upstreamCode(parsed) {
  return isObject(parsed) && isObject(parsed.error) && parsed.error.code ? String(parsed.error.code) : undefined;
}

// Every text request goes to the address of its route for this Base URL; on
// a relay, to the same OpenAI path under the relay root.
export function prepareRequest(ctx, request) {
  if (viaRelay(ctx)) {
    if (!TEXT_PATHS[request.path]) fail("this plugin has no relay address for " + request.path);
    return { url: relayUrl(ctx.baseUrl, request.path) };
  }
  return { url: textUrl(ctx.baseUrl, request.path) };
}

const TEXT_APIS = ["chat/completions", "responses", "messages", "embeddings", "embeddings/multimodal"];

// Upstream ids the channel's model fetch keeps: everything this plugin
// declares, plus other models Ark lists for a text or embedding API.
export function servedModel(item) {
  const id = isObject(item) && typeof item.id === "string" ? item.id.trim() : "";
  if (!id) return false;
  if (MODEL_IDS.indexOf(id) >= 0) return true;
  if (!isObject(item.api_supported)) return !/seedream|seedance|3d|translation|router/i.test(id);
  return TEXT_APIS.some((api) => item.api_supported[api] === true);
}

export function modelListReply(response, baseUrl) {
  const parsed = typeof response.body === "string" ? parseJSON(response.body) : null;
  if (!isObject(parsed) || !Array.isArray(parsed.data)) return convertError(502, "Ark returned an unreadable model list");
  const ids = [];
  for (const item of parsed.data) {
    if ((apiPrefix(baseUrl) ? isObject(item) && typeof item.id === "string" && item.id.trim() : servedModel(item)) && ids.indexOf(item.id.trim()) < 0) ids.push(item.id.trim());
  }
  // On the default API every image and video model of the plugin is served.
  if (!apiPrefix(baseUrl)) for (const id of Object.keys(IMAGE_MODELS).concat(Object.keys(VIDEO_MODELS))) if (ids.indexOf(id) < 0) ids.push(id);
  return { body: { object: "list", data: ids.map((id) => ({ id: id, object: "model", owned_by: "volcengine" })) }, contentType: "application/json" };
}

// A relay's OpenAI model list, kept as it is.
export function relayModelListReply(response) {
  const parsed = typeof response.body === "string" ? parseJSON(response.body) : null;
  const list = isObject(parsed) && Array.isArray(parsed.data) ? parsed.data : null;
  if (!list) return convertError(502, "the relay returned an unreadable model list");
  const ids = [];
  for (const item of list) {
    const id = isObject(item) && typeof item.id === "string" ? item.id.trim() : "";
    if (id && ids.indexOf(id) < 0) ids.push(id);
  }
  return { body: { object: "list", data: ids.map((id) => ({ id: id, object: "model", owned_by: "openai-compatible" })) }, contentType: "application/json" };
}

const MAX_EMBEDDING_INPUTS = 33;

// OpenAI embeddings -> Ark multimodal embeddings, which return one vector per
// request: a list of strings becomes one request per string (chained).
export function buildEmbeddingRequests(body, model) {
  if (!isObject(body)) fail("request body must be an object");
  const input = body.input;
  let inputs;
  if (typeof input === "string") inputs = [[{ type: "text", text: input }]];
  else if (Array.isArray(input) && input.length && input.every((item) => typeof item === "string")) inputs = input.map((text) => [{ type: "text", text: text }]);
  else if (Array.isArray(input) && input.length && input.every((item) => isObject(item) && typeof item.type === "string")) inputs = [input];
  else fail("input must be a string, an array of strings, or an array of Ark multimodal input objects");
  if (inputs.length > MAX_EMBEDDING_INPUTS) fail("at most " + MAX_EMBEDDING_INPUTS + " inputs per request");
  if (inputs.some((parts) => parts.some((part) => part.type === "text" && typeof part.text !== "string"))) fail("text inputs must be strings");
  const format = body.encoding_format === undefined || body.encoding_format === null ? "float" : body.encoding_format;
  if (format !== "float" && format !== "base64") fail("encoding_format must be float or base64");
  const shared = { model: model, encoding_format: format };
  if (body.dimensions !== undefined) {
    if (body.dimensions !== 1024 && body.dimensions !== 2048) fail("dimensions must be 1024 or 2048");
    shared.dimensions = body.dimensions;
  }
  for (const key of ["instructions", "sparse_embedding", "multi_embedding"]) if (body[key] !== undefined) shared[key] = body[key];
  return inputs.map((parts) => Object.assign({}, shared, { input: parts }));
}

export function convertRequest(ctx, request) {
  const model = trimmed(request && request.model) || trimmed(request && request.body && request.body.model);
  if (!model) fail("model is required");
  if (ctx.path === EMBEDDINGS_PATH && viaRelay(ctx)) {
    // OpenAI embeddings pass to the relay as sent; its usage bills the request.
    if (!isObject(request.body)) fail("request body must be an object");
    return { url: relayUrl(ctx.baseUrl, EMBEDDINGS_PATH), method: "POST", body: Object.assign({}, request.body, { model: model }), stream: false, state: { kind: "relay" } };
  }
  if (ctx.path === EMBEDDINGS_PATH) {
    const bodies = buildEmbeddingRequests(request.body, model);
    return { url: textUrl(ctx.baseUrl, EMBEDDINGS_PATH), method: "POST", body: bodies[0], stream: false, state: { kind: "embeddings", model: model, pending: bodies.slice(1), data: [], tokens: 0 } };
  }
  fail("this plugin does not convert " + ctx.path);
}

function embeddingStep(ctx, state, parsed) {
  const data = isObject(parsed.data) ? parsed.data : Array.isArray(parsed.data) && isObject(parsed.data[0]) ? parsed.data[0] : null;
  if (!data || (data.embedding === undefined && data.sparse_embedding === undefined)) return convertError(502, "Ark returned no embedding");
  const usage = isObject(parsed.usage) ? parsed.usage : {};
  const tokens = Number(usage.total_tokens || usage.prompt_tokens || 0);
  const item = { object: "embedding", index: state.data.length, embedding: data.embedding };
  if (data.sparse_embedding !== undefined) item.sparse_embedding = data.sparse_embedding;
  if (data.multi_embedding !== undefined) item.multi_embedding = data.multi_embedding;
  const next = { kind: "embeddings", model: state.model, pending: state.pending.slice(1), data: state.data.concat([item]), tokens: state.tokens + (Number.isFinite(tokens) && tokens > 0 ? tokens : 0) };
  if (state.pending.length) return { next: { url: textUrl(ctx.baseUrl, EMBEDDINGS_PATH), method: "POST", body: state.pending[0], stream: false }, state: next };
  return {
    body: { object: "list", data: next.data, model: parsed.model || state.model, usage: { prompt_tokens: next.tokens, total_tokens: next.tokens } },
    contentType: "application/json",
  };
}

export function convertResponse(ctx, response) {
  const state = ctx.state || {};
  const status = response.status;
  const text = response.body !== undefined ? response.body : "";
  const parsed = typeof text === "string" ? parseJSON(text) : null;
  if (ctx.path === MODELS_PATH && viaRelay(ctx)) {
    // The host fetches <Base URL>/api/v3/models; the relay's list is at /v1/models.
    if (state.kind !== "models") return { next: { url: relayUrl(ctx.baseUrl, MODELS_PATH), method: "GET" }, state: { kind: "models" } };
    if (status < 200 || status >= 300) return convertError(status >= 400 && status <= 599 ? status : 502, "relay model list request failed with status " + status + ": " + upstreamMessage(parsed, text), upstreamCode(parsed));
    return relayModelListReply(response);
  }
  if (state.kind === "relay") {
    if (status < 200 || status >= 300) return convertError(status >= 400 && status <= 599 ? status : 502, "relay: " + upstreamMessage(parsed, text), upstreamCode(parsed));
    if (!isObject(parsed)) return convertError(502, "the relay returned an unreadable reply");
    if (isObject(parsed.error)) return convertError(502, "relay: " + upstreamMessage(parsed, text), upstreamCode(parsed));
    return { body: parsed, contentType: "application/json" };
  }
  if (ctx.path === MODELS_PATH) {
    // The host fetches <Base URL>/api/v3/models; any other Base URL takes the
    // list from the address of its own prefix instead.
    const target = textUrl(ctx.baseUrl, MODELS_PATH);
    const first = trimmed(ctx.baseUrl).replace(/\/+$/, "") + TEXT_PATHS[MODELS_PATH][0];
    if (state.kind !== "models" && target !== first) return { next: { url: target, method: "GET" }, state: { kind: "models" } };
    if (status < 200 || status >= 300) return convertError(status >= 400 && status <= 599 ? status : 502, "Ark model list request failed with status " + status + ": " + upstreamMessage(parsed, text), upstreamCode(parsed));
    return modelListReply(response, ctx.baseUrl);
  }
  if (status < 200 || status >= 300) return convertError(status >= 400 && status <= 599 ? status : 502, "Ark: " + upstreamMessage(parsed, text), upstreamCode(parsed));
  if (!isObject(parsed)) return convertError(502, "Ark returned an unreadable reply");
  if (isObject(parsed.error)) return convertError(502, "Ark: " + upstreamMessage(parsed, text), upstreamCode(parsed));
  if (state.kind === "embeddings") return embeddingStep(ctx, state, parsed);
  return convertError(502, "unexpected reply for " + ctx.path);
}

export function convertStreamEvent(ctx, input) {
  return convertError(502, "this plugin does not stream " + ctx.path);
}

export function checkKey(ctx, key) {
  const value = String(key || "").trim();
  if (!value) return { error: { en: "The key is empty.", zh: "Key 为空。" } };
  if (/\s/.test(value)) return { error: { en: "The key must not contain spaces.", zh: "Key 不能包含空格。" } };
  if (!/^https?:\/\/[^/?#]+[^?#]*$/i.test(String((ctx && ctx.baseUrl) || "").trim()))
    return { error: { en: "The Base URL must be an http(s) address without query.", zh: "Base URL 必须是不带查询参数的 http(s) 地址。" } };
  if (upstreamType(ctx) === "openai") {
    const host = splitBase(ctx.baseUrl).origin.replace(/^https?:\/\//i, "").replace(/:\d+$/, "").toLowerCase();
    if (host === "volces.com" || /\.volces\.com$/.test(host))
      return {
        error: {
          en: "Upstream type is OpenAI-compatible relay: set the channel Base URL to the relay's address, not " + host + ".",
          zh: "上游类型为 OpenAI 兼容中转：请把渠道 Base URL 填为中转地址，而不是 " + host + "。",
        },
      };
  }
  return undefined;
}
