from PIL import Image, ImageDraw
from pathlib import Path
root = Path(__file__).resolve().parent.parent / 'public'
for size in (192, 512):
    im = Image.new('RGB', (size, size), '#183e38')
    d = ImageDraw.Draw(im)
    s = size / 512
    def poly(points, fill): d.polygon([(round(x*s), round(y*s)) for x,y in points], fill=fill)
    poly([(128,352),(128,160),(175,160),(287,282),(287,160),(338,160),(338,352),(293,352),(179,229),(179,352)], '#f7f6f2')
    d.ellipse(tuple(round(v*s) for v in (343,311,395,363)), fill='#f3bb6c')
    im.save(root / f'icon-{size}.png')
