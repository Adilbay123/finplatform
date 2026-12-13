"""Иконки и заставка Android из frontend/src/brand/logo.svg и frontend/public/icons/splash.png.
Запуск из корня репозитория после generate_icons.py: python3 scripts/generate_android_res.py"""
import glob
from pathlib import Path
from PIL import Image, ImageDraw
from generate_icons import SVG, mark_only, render

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / 'android/app/src/main/res'
GREEN = (5, 150, 105)

def main():
    for k, m in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
        d = RES / f'mipmap-{k}'
        n = int(48 * m)
        render(SVG, n).save(d / 'ic_launcher.png')
        # круглая иконка: зелёный круг + знак
        r = Image.new('RGBA', (n, n), (0, 0, 0, 0)); ImageDraw.Draw(r).ellipse([0, 0, n - 1, n - 1], fill=GREEN + (255,))
        inner = render(mark_only(), int(n * 0.86)); r.alpha_composite(inner, ((n - inner.width) // 2, (n - inner.height) // 2))
        r.save(d / 'ic_launcher_round.png')
        # адаптивная иконка: передний план 108dp, видимая область ~72dp по центру
        f = int(108 * m); fg = Image.new('RGBA', (f, f), (0, 0, 0, 0))
        inner = render(mark_only(), int(f * 0.62)); fg.alpha_composite(inner, ((f - inner.width) // 2, (f - inner.height) // 2))
        fg.save(d / 'ic_launcher_foreground.png')
    src = Image.open(ROOT / 'frontend/public/icons/splash.png').convert('RGB')
    for p in glob.glob(str(RES / 'drawable*/splash.png')):
        w, h = Image.open(p).size; side = max(w, h)
        big = src.resize((side, side), Image.LANCZOS)
        big.crop(((side - w) // 2, (side - h) // 2, (side - w) // 2 + w, (side - h) // 2 + h)).save(p)
    print('ok:', RES)

if __name__ == '__main__':
    main()
