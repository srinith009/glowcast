import glob, os, sys
import numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session
from scipy import ndimage
sess = new_session('isnet-general-use')
out = '/tmp/cut'
for f in sorted(glob.glob('/tmp/full/*.jpg')):
    sid = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGB')
    rgba = remove(im, session=sess, post_process_mask=True)
    a = np.array(rgba.split()[-1])
    m = a > 40
    lab, n = ndimage.label(m)
    if n == 0: print('empty', sid); continue
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= sizes.max() * 0.15])
    a = np.where(keep, a, 0).astype(np.uint8)
    ys, xs = np.where(a > 40)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    rgba.putalpha(Image.fromarray(a))
    obj = rgba.crop((x0, y0, x1 + 1, y1 + 1))
    S = 600; pad = 0.12
    scale = min(S * (1 - 2 * pad) / obj.width, S * (1 - 2 * pad) / obj.height)
    obj = obj.resize((max(1, int(obj.width * scale)), max(1, int(obj.height * scale))), Image.LANCZOS)
    canvas = Image.new('RGBA', (S, S), (255, 255, 255, 255))
    # soft contact shadow
    sh = Image.new('L', (S, S), 0)
    shadow_w = int(obj.width * 0.8); shadow_h = max(6, int(S * 0.03))
    from PIL import ImageDraw
    d = ImageDraw.Draw(sh); cx = S // 2; by = (S + obj.height) // 2
    d.ellipse((cx - shadow_w // 2, by - shadow_h // 2, cx + shadow_w // 2, by + shadow_h // 2), fill=60)
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    canvas.paste(Image.new('RGBA', (S, S), (0, 0, 0, 255)), (0, 0), sh)
    canvas.alpha_composite(obj, ((S - obj.width) // 2, (S - obj.height) // 2))
    canvas.convert('RGB').save(f'{out}/{sid}.jpg', quality=82, optimize=True)
    print('ok', sid, flush=True)
