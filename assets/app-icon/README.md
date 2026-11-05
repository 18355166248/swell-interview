# 应用图标

2026-11-05 用户选定 C「灵感卡片」：蓝紫叠放题卡、白色四角星、浅紫背景。

- `source.png`：内置 imagegen 生成的选定原图，保留原样。
- `desktop.png`：Electron 窗口及 macOS Dock 使用的透明边距圆角图。
- `app.icns` / `app.ico`：供后续 macOS / Windows 安装包使用；当前项目没有安装包打包配置。
- `python3 scripts/generate-app-icons.py`：依赖 Pillow，统一导出 iOS 1024px 不透明图标、Android 五档密度及自适应前景、网页图标和桌面格式。

原图来源：`exec-c4227f6c-5484-46b3-bc77-20362c38fef0.png`。生成用量未知。

生成提示词：
> Use case: logo-brand. Create one polished app icon candidate for Swell Interview / 面试拾光, a frontend interview study app. Square 1024x1024 image, full bleed opaque very pale lavender background, centered bold emblem occupying 65 percent width, generous safe margin. Blue-indigo #5263E8 and violet #8055D9 palette, white highlights. Sophisticated minimal vector-like geometry with subtle soft gradient only, crisp edges, instantly readable at 32 pixels. No text, letters other than implied symbol, labels, mockups, perspective, borders, device frame, tiny details or watermark. Do not round the outer image corners; platform masks will handle them. Symbol: two subtly offset rounded study flashcards, rear card violet, front card indigo with a single large white four-point inspiration spark inset at its center. Bold simple silhouette with a softly folded lower corner. Premium calm productivity brand.
