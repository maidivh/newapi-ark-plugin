---
changelogVersion: 1
plugin: "byaiden_ark"
version: "1.2.1-local.4"
locale: "zh-CN"
---

# Changelog

## [1.2.1-local.4]

### Added

- 新增 Seedance 2.6（720p、1080p、4K）和 2.6 Flash（480p、720p、1080p）。方舟原生接口和 OpenAI 视频接口均可使用这两个模型。请按 README 配置各模型的分辨率与参考视频单价。

### Fixed

- 校验视频回执与下载链接的上游任务 ID。两项有效用量冲突时重查，原生和 OpenAI 视频查询均返回结算用量。
- Seedance 请求带参考视频且省略时长时，插件按实际发送的自动时长预留最大输出时长，并在完成后按方舟回执结算。指定宽高比时预估使用对应像素数，方形和 4:3 等预设尺寸匹配对应分辨率。
- Seedance 回执缺少视频链接、用量超出任务范围或顶层分辨率与提交档位不符时重试查询。嵌套分辨率无法覆盖方舟顶层档位。
- 预设尺寸按完整宽高匹配，兼容横竖屏。Seedance 2.0、Fast 和 Mini 的 480p 宽屏预扣及价格示例改用 864×496，竖屏使用对应尺寸。

## [1.2.0]

### Added

- `doubao-seedream-5-5-261028` 自定义尺寸上限提高到 8,294,400 像素（例如 `2880x2880`、`3840x2160`；原为 4,624,220）。预设仍为 `1K`、`1.5K`、`2K`；Seedream 5.0 pro / flash 和 4.0 的限制不变。
- Seedream 5.5 新增计费字段 `images_above_4_63m`：交付图片中超过 4.63M 像素的张数（图层拆分时按每个图层计），按返回的图片尺寸结算。这些图片仍计入 `images_above_1_5k`，因此 `images_above_4_63m` 只计第三档的加价。README 新表达式：`tier("base", u("images_up_to_1_5k") * 0.13 + u("images_above_1_5k") * 0.23 + u("images_above_4_63m") * 0.29 + u("input_images") * 0.05)`（超过 4.63M 像素的图片每张 0.23 + 0.29 = 0.52 元）。

### Migration

- 请把 Seedream 5.5 的价格换成新表达式，并保存为本插件单独设置的价格（new-api 内置的 `doubao` 插件也声明了该模型，模型级价格会拒绝 `images_above_4_63m`）。更换前，1.1.x 版表达式对超过 4.63M 像素的图片按 0.23 元计费（每张比刊例价少 0.29 元），不会按 0 计费。
