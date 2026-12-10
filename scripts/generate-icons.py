"""Generate matching web/Android icons with Pillow (optional design utility)."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
def cubic(a, b, c, d):
    return [tuple((1-t)**3*a[j]+3*(1-t)**2*t*b[j]+3*(1-t)*t*t*c[j]+t**3*d[j] for j in range(2)) for t in [i/60 for i in range(61)]]
def icon(size):
    im = Image.new('RGB', (512, 512), '#7560a5')
    draw = ImageDraw.Draw(im)
    leaf = cubic((142,292),(142,209),(204,147),(329,132)) + cubic((329,132),(344,258),(299,345),(216,345)) + cubic((216,345),(173,345),(142,328),(142,292))
    draw.polygon(leaf, fill='#f6f0df')
    draw.line([(157,365),(274,214)], fill='#7560a5', width=18)
    draw.ellipse((147,355,167,375), fill='#7560a5')
    draw.ellipse((347,110,379,142), fill='#ded2ef')
    return im.resize((size,size), Image.Resampling.LANCZOS)

for size in (192,512):
    icon(size).save(ROOT / 'public' / f'icon-{size}.png')
res = ROOT / 'android/app/src/main/res'
if res.exists():
    for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
        folder = res / f'mipmap-{density}'
        folder.mkdir(exist_ok=True)
        for name in ('ic_launcher','ic_launcher_round','ic_launcher_foreground'):
            icon(size if name != 'ic_launcher_foreground' else round(size*2.25)).save(folder/f'{name}.png')
    for splash in res.glob('drawable*/splash.png'):
        with Image.open(splash) as original:
            width, height = original.size
        canvas = Image.new('RGB', (width,height), '#f7f6f2')
        size = max(48, round(min(width,height)*0.2))
        badge = icon(size)
        mask = Image.new('L', (size,size))
        ImageDraw.Draw(mask).rounded_rectangle((0,0,size,size), radius=round(size*.25), fill=255)
        canvas.paste(badge, ((width-size)//2,(height-size)//2), mask)
        canvas.save(splash)
print('Icons generated.')
