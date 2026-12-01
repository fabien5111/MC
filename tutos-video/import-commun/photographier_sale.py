# Version « vraie cuisine » de photographier.py : page gondolée, prise de biais et rognée,
# ombre de la main et du téléphone, taches (café, beurre, farine),
# lumière jaune de cuisine, mise au point inégale, compression JPEG.
# Usage : python3 photographier_sale.py page.png sortie.jpg <graine> <reliure g|d>
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw

src, dst, seed, cote = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
rng = np.random.default_rng(seed)
FORCE = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0   # 1 = salissure normale, 1.5 = plus abîmée
W, H = 1536, 2048
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)


def bruit_lisse(f, h=H, w=W):
    b = rng.normal(0, 1, (max(2, h // f), max(2, w // f))).astype(np.float32)
    return np.array(Image.fromarray(b).resize((w, h), Image.BICUBIC))


# ── Fond : plan de travail en bois, un peu usé ──
deforme = bruit_lisse(256) * 6 + bruit_lisse(64) * 1.2
veines = np.sin(yy * 0.05 + deforme) * 0.6 + np.sin(yy * 0.012 + deforme * 0.5) * 0.4
t = 0.5 + 0.18 * veines + 0.1 * bruit_lisse(16)
fond = np.stack([140 + 55 * t, 100 + 42 * t, 68 + 30 * t], -1)

# ── Page : texture papier, taches ──
page = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
ph, pw = page.shape[:2]
py, px = np.mgrid[0:ph, 0:pw].astype(np.float32)
papier = np.array(Image.fromarray(rng.normal(0, 1, (ph // 3, pw // 3)).astype(np.float32)).resize((pw, ph), Image.BICUBIC))
page += (papier * 3)[..., None]
calque = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
d = ImageDraw.Draw(calque)
# Rond de tasse de café
cx, cy, r = rng.uniform(0.55, 0.85) * pw, rng.uniform(0.62, 0.88) * ph, rng.uniform(95, 130)
for k in range(14):
    rr = r + rng.normal(0, 2.5)
    d.ellipse([cx - rr, cy - rr * 0.97, cx + rr, cy + rr * 0.97], outline=(120, 72, 30, int(rng.uniform(25, 60))), width=int(rng.uniform(3, 9)))
d.ellipse([cx - r * 0.95, cy - r * 0.92, cx + r * 0.95, cy + r * 0.92], fill=(150, 100, 50, 14))
# Taches de beurre (papier translucide, plus sombre)
for _ in range(3):
    bx, by, br = rng.uniform(0.08, 0.9) * pw, rng.uniform(0.1, 0.9) * ph, rng.uniform(18, 45)
    d.ellipse([bx - br, by - br * 0.8, bx + br, by + br * 0.8], fill=(170, 140, 70, 38))
# Farine : poussière blanche dans un coin
fx, fy = rng.uniform(0.05, 0.3) * pw, rng.uniform(0.75, 0.95) * ph
for _ in range(900):
    a, rr = rng.uniform(0, 6.28), abs(rng.normal(0, 90))
    s = rng.uniform(1, 4)
    d.ellipse([fx + rr * np.cos(a) - s, fy + rr * np.sin(a) - s, fx + rr * np.cos(a) + s, fy + rr * np.sin(a) + s], fill=(255, 253, 245, int(rng.uniform(60, 160))))
calque = calque.filter(ImageFilter.GaussianBlur(1.6))
pageI = Image.alpha_composite(Image.fromarray(page.clip(0, 255).astype(np.uint8)).convert('RGBA'), calque).convert('RGB')
page = np.asarray(pageI).astype(np.float32)

# Côté reliure : le papier plonge et s'assombrit sur une bande large
u = px / pw if cote == 'g' else 1 - px / pw
pli = np.exp(-u / 0.1)
page *= (1 - 0.5 * pli)[..., None]

# ── Géométrie : perspective marquée + gondolage, la page déborde du cadre ──
def coeffs(dst_pts, src_pts):
    A, B = [], []
    for (xd, yd), (xs, ys) in zip(dst_pts, src_pts):
        A += [[xd, yd, 1, 0, 0, 0, -xs * xd, -xs * yd], [0, 0, 0, xd, yd, 1, -ys * xd, -ys * yd]]
        B += [xs, ys]
    return np.linalg.solve(np.array(A), np.array(B))

coins = np.array([[70, 140], [W + 60, 40], [W - 20, H + 50], [-40, H - 120]], float)  # rognée à droite et en bas
coins += rng.normal(0, 25, coins.shape)
if seed % 2:
    coins[:, 0] = W - coins[:, 0]; coins = coins[[1, 0, 3, 2]]
a, b, c, dd, e, f, g, h = coeffs(coins, [(0, 0), (pw, 0), (pw, ph), (0, ph)])
den = g * xx + h * yy + 1
sx = (a * xx + b * yy + c) / den
sy = (dd * xx + e * yy + f) / den
# Gondolage : la page se soulève près de la reliure et ondule légèrement
uu = (sx / pw) if cote == 'g' else (1 - sx / pw)
sy = sy + 38 * np.exp(-uu / 0.12) * np.sin(np.pi * sy / ph) + 9 * np.sin(sx / pw * 5 + seed) * np.sin(np.pi * sy / ph)
sx = sx + 14 * np.sin(sy / ph * 3.1 + seed)

def bilineaire(img, x, y):
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
    fx = (x - x0)[..., None]; fy = (y - y0)[..., None]
    x0c = x0.clip(0, img.shape[1] - 2); y0c = y0.clip(0, img.shape[0] - 2)
    p00 = img[y0c, x0c]; p01 = img[y0c, x0c + 1]; p10 = img[y0c + 1, x0c]; p11 = img[y0c + 1, x0c + 1]
    return (p00 * (1 - fx) + p01 * fx) * (1 - fy) + (p10 * (1 - fx) + p11 * fx) * fy

dedans = ((sx >= 0) & (sx < pw - 1) & (sy >= 0) & (sy < ph - 1)).astype(np.float32)
dedans = np.array(Image.fromarray((dedans * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
ech = bilineaire(page, sx, sy)
# Ombre portée de la page sur le plan de travail
ombre = np.array(Image.fromarray((dedans * 255).astype(np.uint8)).transform((W, H), Image.AFFINE, (1, 0, -18, 0, 1, -26)).filter(ImageFilter.GaussianBlur(30))).astype(np.float32) / 255
img = fond * (1 - 0.55 * ombre)[..., None]
img = img * (1 - dedans[..., None]) + ech * dedans[..., None]

# ── Lumière : plafonnier jaune d'un côté, ombre du téléphone et de la main de l'autre ──
lx, ly = (0.15, 0.05) if seed % 2 == 0 else (0.85, 0.05)
dist = np.sqrt((xx / W - lx) ** 2 + (yy / H - ly) ** 2)
img *= (1.12 - 0.42 * dist)[..., None]
om = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(om)
ox = W * (0.75 if seed % 2 == 0 else 0.1)
dm.ellipse([ox - 380, H * 0.55, ox + 520, H * 1.25], fill=int(min(170, 107 * FORCE)))
img *= (1 - np.array(om.filter(ImageFilter.GaussianBlur(120))).astype(np.float32) / 255)[..., None]
img[..., 0] *= 1.04; img[..., 2] *= 0.86   # dominante jaune
img = (img - 128) * 0.9 + 128 + 6           # contraste écrasé

base = Image.fromarray(img.clip(0, 255).astype(np.uint8))

# ── Mise au point inégale + bougé, bruit de capteur ──
flou = np.asarray(base.filter(ImageFilter.GaussianBlur(2.6))).astype(np.float32)
net = np.asarray(base.filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32)
poids = ((yy / H) ** 1.6 * min(0.95, 0.9 * FORCE))[..., None]   # le bas, plus près de l'objectif, est flou
img = net * (1 - poids) + flou * poids
img += rng.normal(0, 7 * FORCE, img.shape) + bruit_lisse(3)[..., None] * 3
out = Image.fromarray(img.clip(0, 255).astype(np.uint8)).rotate(rng.uniform(-2.5, 2.5), Image.BICUBIC, fillcolor=(90, 70, 50))
out.save(dst, quality=68)
