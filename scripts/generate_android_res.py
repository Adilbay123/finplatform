import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
res = sys.argv[1]; splash_src = sys.argv[2]
FONT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
BLUE = (5, 150, 105)
def legacy(size, round_=False):
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    if round_: d.ellipse([0, 0, s - 1, s - 1], fill=BLUE)
    else: d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.22), fill=BLUE)
    d.text((s / 2, s / 2 + s * 0.02), '₽', font=ImageFont.truetype(FONT, int(s * 0.56)), fill='white', anchor='mm')
    return img.resize((size, size), Image.LANCZOS)
def foreground(size):
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.text((s / 2, s / 2 + s * 0.015), '₽', font=ImageFont.truetype(FONT, int(s * 0.36)), fill='white', anchor='mm')
    return img.resize((size, size), Image.LANCZOS)
dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for k, m in dens.items():
    dd = f'{res}/mipmap-{k}'
    legacy(int(48 * m)).save(f'{dd}/ic_launcher.png')
    legacy(int(48 * m), True).save(f'{dd}/ic_launcher_round.png')
    foreground(int(108 * m)).save(f'{dd}/ic_launcher_foreground.png')
src = Image.open(splash_src).convert('RGB')
for f in glob.glob(f'{res}/drawable*/splash.png'):
    w, h = Image.open(f).size
    side = max(w, h)
    big = src.resize((side, side), Image.LANCZOS)
    big.crop(((side - w) // 2, (side - h) // 2, (side - w) // 2 + w, (side - h) // 2 + h)).save(f)
print('ok')
