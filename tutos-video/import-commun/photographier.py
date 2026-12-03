# Transforme une page rendue (PNG) en « photo prise au téléphone » : fond de plan de travail,
# perspective légère, courbure côté reliure, éclairage non uniforme, ombre, grain, flou léger.
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw
src, dst, seed, cote = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]  # cote : reliure 'g' ou 'd'
rng = np.random.default_rng(seed)
W, H = 1536, 2048
# Fond : plan de travail en bois clair (veines horizontales bruitées)
y = np.arange(H)[:, None]; x = np.arange(W)[None, :]
def bruit_lisse(f):
    b = rng.normal(0, 1, (max(2, H // f), max(2, W // f))).astype(np.float32)
    return np.array(Image.fromarray(b).resize((W, H), Image.BICUBIC))
deforme = bruit_lisse(256) * 6 + bruit_lisse(64) * 1.2
veines = np.sin(y * 0.045 + deforme) * 0.6 + np.sin(y * 0.011 + deforme * 0.5) * 0.4
bruit = bruit_lisse(4) * 0.5 + bruit_lisse(32)
t = 0.5 + 0.18 * veines + 0.08 * bruit
fond = np.stack([150 + 50 * t, 112 + 40 * t, 78 + 30 * t], -1).clip(0, 255)
img = Image.fromarray(fond.astype(np.uint8))
# Page : courbure côté reliure (la page descend et s'assombrit près du pli)
page = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
ph, pw = page.shape[:2]
u = np.linspace(0, 1, pw)[None, :] if cote == 'g' else np.linspace(1, 0, pw)[None, :]
pli = np.exp(-u / 0.06)                        # 1 au pli, 0 ailleurs
page *= (1 - 0.35 * pli)[..., None]
pageI = Image.fromarray(page.clip(0, 255).astype(np.uint8))
# Placement en perspective : quatre coins de destination
m = 110
coins = np.array([[m + 40, m + 20], [W - m + 10, m + 70], [W - m - 30, H - m - 10], [m - 10, H - m + 30]], float)
coins += rng.normal(0, 18, coins.shape)
def coeffs(dst_pts, src_pts):
    A = []; B = []
    for (xd, yd), (xs, ys) in zip(dst_pts, src_pts):
        A += [[xd, yd, 1, 0, 0, 0, -xs * xd, -xs * yd], [0, 0, 0, xd, yd, 1, -ys * xd, -ys * yd]]; B += [xs, ys]
    return np.linalg.solve(np.array(A), np.array(B))
src_pts = [(0, 0), (pw, 0), (pw, ph), (0, ph)]
c = coeffs(coins, src_pts)
warp = pageI.transform((W, H), Image.PERSPECTIVE, c, Image.BICUBIC)
masque = Image.new('L', (pw, ph), 255).transform((W, H), Image.PERSPECTIVE, c, Image.BICUBIC)
# Ombre portée
ombre = Image.new('L', (W, H), 0); ombre.paste(masque.point(lambda v: int(v * 0.55)), (14, 22))
ombre = ombre.filter(ImageFilter.GaussianBlur(28))
base = np.asarray(img).astype(np.float32) * (1 - np.asarray(ombre)[..., None] / 255 * 0.6)
img = Image.fromarray(base.clip(0, 255).astype(np.uint8)); img.paste(warp, (0, 0), masque)
# Éclairage : lumière venant d'un coin, vignettage
a = np.asarray(img).astype(np.float32)
lx, ly = (0.2, 0.1) if seed % 2 else (0.85, 0.15)
d = np.sqrt((x / W - lx) ** 2 + (y / H - ly) ** 2)
lum = 1.08 - 0.32 * d
a *= lum[..., None]
a[..., 2] *= 0.96   # léger ton chaud (lampe de cuisine)
# Grain du capteur
a += rng.normal(0, 4.5, a.shape)
out = Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
out.save(dst, quality=86)
