import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
FONT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
BLUE = (5, 150, 105)
def icon(size, radius_ratio=0.22, path=None, bg_full=False):
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg_full: d.rectangle([0, 0, s, s], fill=BLUE)
    else: d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * radius_ratio), fill=BLUE)
    f = ImageFont.truetype(FONT, int(s * 0.56))
    d.text((s / 2, s / 2 + s * 0.02), '₽', font=f, fill='white', anchor='mm')
    img = img.resize((size, size), Image.LANCZOS)
    img.save(path)
for n in (192, 512): icon(n, path=f'{out}/icon-{n}.png')
icon(512, path=f'{out}/icon-maskable-512.png', bg_full=True)
# splash 2732x2732: brand background, white logo tile in centre
S = 2732
sp = Image.new('RGB', (S, S), BLUE)
d = ImageDraw.Draw(sp)
t = 520
d.rounded_rectangle([(S - t) // 2, (S - t) // 2 - 80, (S + t) // 2, (S + t) // 2 - 80], radius=120, fill='white')
d.text((S / 2, S / 2 - 80 + 10), '₽', font=ImageFont.truetype(FONT, 300), fill=BLUE, anchor='mm')
d.text((S / 2, S / 2 + 300), 'ФинПлатформа', font=ImageFont.truetype(FONT, 150), fill='white', anchor='mm')
sp.save(f'{out}/splash.png')
