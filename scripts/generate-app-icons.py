"""从选定的 C 方案导出平台图标；运行依赖 Pillow：python3 scripts/generate-app-icons.py。"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
source = Image.open(ROOT / 'assets/app-icon/source.png').convert('RGB')
resample = Image.Resampling.LANCZOS

def export(image, relative, size):
    target = ROOT / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    image.resize((size, size), resample).save(target)

export(source, 'public/icons/app-icon.png', 1024)
export(source, 'public/icons/favicon-32.png', 32)
export(source, 'public/icons/apple-touch-icon.png', 180)
# iOS 交由系统裁切圆角，源图保持不透明，避免资产编译拒绝 alpha。
export(source, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', 1024)

# macOS Dock 不会替 PNG 加圆角；保留外部透明边距，使视觉尺寸与系统应用一致。
plate = source.resize((824, 824), resample).convert('RGBA')
mask = Image.new('L', plate.size)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, 823, 823), radius=184, fill=255)
plate.putalpha(mask)
desktop = Image.new('RGBA', (1024, 1024))
desktop.alpha_composite(plate, (100, 100))
export(desktop, 'assets/app-icon/desktop.png', 1024)
desktop.save(ROOT / 'assets/app-icon/app.icns', format='ICNS')
source.save(ROOT / 'assets/app-icon/app.ico', format='ICO', sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])

background = source.getpixel((0, 0))
for density, scale in [('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)]:
    folder = f'android/app/src/main/res/mipmap-{density}'
    legacy = source.resize((int(48 * scale),) * 2, resample).convert('RGBA')
    export(legacy, f'{folder}/ic_launcher.png', legacy.width)
    circle = Image.new('L', (1024, 1024))
    ImageDraw.Draw(circle).ellipse((0, 0, 1023, 1023), fill=255)
    rounded = source.resize((1024, 1024), resample).convert('RGBA')
    rounded.putalpha(circle)
    export(rounded, f'{folder}/ic_launcher_round.png', legacy.width)
    # Adaptive Icon 使用 108dp 画布；原图缩到 84dp，主体落在安全区内，避免圆形遮罩裁掉题卡。
    foreground = Image.new('RGBA', (int(108 * scale),) * 2)
    inset = source.resize((int(84 * scale),) * 2, resample).convert('RGBA')
    foreground.alpha_composite(inset, (int(12 * scale), int(12 * scale)))
    export(foreground, f'{folder}/ic_launcher_foreground.png', foreground.width)
color = '#%02X%02X%02X' % background
(ROOT / 'android/app/src/main/res/values/ic_launcher_background.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
    f'    <color name="ic_launcher_background">{color}</color>\n</resources>\n')
print('Exported Electron, iOS, Android and browser icons')
