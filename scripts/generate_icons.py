"""Иконки сайта/PWA и заставка из логотипа frontend/src/brand/logo.svg.
Запуск из корня репозитория: python3 scripts/generate_icons.py   (нужно: pip install cairosvg pillow)"""
import io, re, sys
from pathlib import Path
import cairosvg
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SVG = (ROOT / 'frontend/src/brand/logo.svg').read_text(encoding='utf-8')
OUT = ROOT / 'frontend/public/icons'
GREEN = (5, 150, 105)
NAME = 'Тыйын'

def render(svg: str, size: int) -> Image.Image:
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(), output_width=size, output_height=size))).convert('RGBA')

def mark_only() -> str:
    """Логотип без зелёной плашки — для иконок, где фон рисует система."""
    return re.sub(r'<rect width="64" height="64"[^>]*/>', '', SVG, count=1)

def font(size: int):
    for f in ('/usr/share/fonts/opentype/inter/Inter-Bold.otf', '/Library/Fonts/Arial Bold.ttf', 'C:/Windows/Fonts/arialbd.ttf'):
        try: return ImageFont.truetype(f, size)
        except OSError: pass
    return ImageFont.load_default()

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for n in (192, 512):
        render(SVG, n).save(OUT / f'icon-{n}.png')
    # maskable: фон на всю площадь, знак в безопасной зоне (центральные ~70%)
    m = Image.new('RGBA', (512, 512), GREEN + (255,))
    inner = render(mark_only(), 400); m.alpha_composite(inner, (56, 56)); m.save(OUT / 'icon-maskable-512.png')
    # заставка 2732×2732
    S = 2732
    sp = Image.new('RGBA', (S, S), GREEN + (255,))
    tile = render(SVG, 560); sp.alpha_composite(tile, ((S - 560) // 2, S // 2 - 420))
    ImageDraw.Draw(sp).text((S / 2, S / 2 + 290), NAME, font=font(170), fill='white', anchor='mm')
    sp.convert('RGB').save(OUT / 'splash.png')
    print('ok:', OUT)

if __name__ == '__main__':
    main()
