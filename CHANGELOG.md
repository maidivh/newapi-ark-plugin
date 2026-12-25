---
changelogVersion: 1
plugin: "byaiden_ark"
version: "1.2.1-local.6"
locale: "en"
translations:
  zh-CN: CHANGELOG.zh-CN.md
---

# Changelog

## [1.2.1-local.6]

### Added

- Seedance 2.6 (720p, 1080p, 4K) and 2.6 Flash (480p, 720p, 1080p) on both native Ark and OpenAI video routes. Set each model's resolution and reference video rates using the README expressions.

### Fixed

- Reserve the duration and ratio sent for generic Ark tasks. Check older jobs against the same task’s progress reports. Without a known tier, require usage to fit all supported tiers.
- Verify upstream task IDs on video receipts and signed URL refreshes. Each gateway validates original counters independently. Ordinary queries omit disputed historical usage when the charge cannot be determined.
- Seedance requests with reference video and no duration reserve the maximum output duration sent as automatic, then settle on Ark usage. Estimates use the requested aspect ratio and recognize square and 4:3 preset sizes.
- Seedance retries receipts with a missing video link, out-of-range usage or a top-level resolution that conflicts with the submitted tier. Nested fields cannot override Ark's top-level resolution.
- Preset detection checks both dimensions in either orientation. Seedance 2.0, Fast and Mini use 864×496 for wide 480p estimates and the corresponding portrait size.

## [1.2.0]

### Added

- `doubao-seedream-5-5-261028` accepts custom sizes up to 8,294,400 pixels (for example `2880x2880` or `3840x2160`; previously 4,624,220). Presets stay `1K`, `1.5K`, `2K`; Seedream 5.0 pro / flash and 4.0 limits are unchanged.
- New usage fact `images_above_4_63m` for Seedream 5.5: delivered images (each layer, with layer decomposition) above 4.63 megapixels, settled on the returned image sizes. These images are still counted in `images_above_1_5k`, so `images_above_4_63m` prices only the surcharge of the third tier. New README expression: `tier("base", u("images_up_to_1_5k") * 0.13 + u("images_above_1_5k") * 0.23 + u("images_above_4_63m") * 0.29 + u("input_images") * 0.05)` (0.23 + 0.29 = CNY 0.52 per image above 4.63 MP).

### Migration

- Update the Seedream 5.5 price to the new expression, saved as this plugin's own price for the model (new-api's built-in `doubao` plugin also declares it, so the model-level price refuses `images_above_4_63m`). Until then, the 1.1.x expression bills images above 4.63 MP at CNY 0.23 (0.29 under the list price per image); it never bills them at 0.
