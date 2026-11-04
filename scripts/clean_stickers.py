"""Clean the ChatGPT stickers in assets/layers and write web-ready copies to public/scene.

Output is WebP (about a tenth of the PNG size, which matters on phones), and stickers are
scaled down to at most MAX_WIDTH: roughly 2.5x the largest size they are ever shown at, so
they stay sharp on high-density and 4K screens without wasting data.

The object stickers have a light checkerboard baked into the pixels instead of real
transparency. We treat near-white, low-saturation pixels connected to the image border
(plus large enclosed pockets like the mug handle hole) as background, feather the edge,
and remove the white halo by un-blending against white. Originals are never modified.
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "layers"
OUT = ROOT / "public" / "scene"

STICKERS = ["calendar", "clock", "coffee_mug", "leaves", "pinboard"]

MIN_CHANNEL = 226     # checkerboard pixels are ~248-255
MAX_SPREAD = 16       # ...and nearly grey (low saturation)
WINDOW_AREA = (0.15, 0.85)  # fraction of width, height that contains the window
BLACK_GLASS = 18     # max channel value of painted-black glass
WHITE_GLASS = 240    # min channel value of painted-white glass
POCKET_AREA = 1500    # enclosed background pockets bigger than this are removed too
# The vine has many tiny gaps between leaves and no white details to protect.
POCKET_AREA_OVERRIDES = {"leaves": 20}
# Stickers drawn with a soft grey drop shadow: keep the shadow as real (dark, translucent)
# shadow instead of leaving a grey smudge.
SHADOW_STICKERS = {"calendar"}
SHADOW_MAX_SPREAD = 12  # shadow pixels are neutral grey
SHADOW_MAX_ALPHA = 0.45

MAX_WIDTH = {"calendar": 460, "clock": 500, "coffee_mug": 470}
WEBP_QUALITY = 88


def save_web(img: Image.Image, name: str) -> None:
    """Write public/scene/<name>.webp, downscaled to MAX_WIDTH if needed."""
    limit = MAX_WIDTH.get(name)
    if limit and img.width > limit:
        img = img.resize((limit, round(img.height * limit / img.width)), Image.LANCZOS)
    img.save(OUT / f"{name}.webp", quality=WEBP_QUALITY, method=6)
    size_kb = (OUT / f"{name}.webp").stat().st_size // 1024
    print(f"{name}: {img.width}x{img.height}, {size_kb} KB")


def clean_sticker(name: str) -> None:
    img = np.asarray(Image.open(SRC / f"{name}.png").convert("RGB")).astype(np.float32)
    lo, hi = img.min(axis=2), img.max(axis=2)
    bg_like = (lo >= MIN_CHANNEL) & (hi - lo <= MAX_SPREAD)

    labels, count = ndimage.label(bg_like)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    sizes = ndimage.sum(bg_like, labels, range(count + 1))
    keep = set(border[border > 0]) | {i for i in range(1, count + 1) if sizes[i] > POCKET_AREA_OVERRIDES.get(name, POCKET_AREA)}
    background = np.isin(labels, list(keep))

    # Close tiny specks left inside the background, then feather the edge.
    background = ndimage.binary_closing(background, iterations=2) | background
    alpha = 1.0 - ndimage.gaussian_filter(background.astype(np.float32), sigma=0.9)
    alpha[background & (ndimage.binary_erosion(background, iterations=2))] = 0.0
    alpha = np.clip(alpha, 0.0, 1.0)

    # Un-blend from white so edges don't carry a light halo onto the wall.
    a = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((img - (1.0 - a) * 255.0) / a, 0, 255)
    rgb[alpha < 0.02] = 0

    if name in SHADOW_STICKERS:
        # Grey pixels reachable from the background are the drop shadow: redraw them as a
        # translucent warm-dark shadow whose strength follows how grey they were.
        neutral = (hi - lo <= SHADOW_MAX_SPREAD) & (lo >= 90)
        slabels, _ = ndimage.label(neutral | background)
        touching = np.unique(slabels[background & (slabels > 0)])
        shadow = np.isin(slabels, touching) & ~background & neutral
        strength = np.clip((250.0 - img.mean(axis=2)) / 250.0 * 1.8, 0.0, SHADOW_MAX_ALPHA)
        alpha = np.where(shadow, strength, alpha)
        rgb[shadow] = (40, 22, 10)

    rgba = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    ys, xs = np.nonzero(alpha > 0.02)
    pad = 4
    box = (max(xs.min() - pad, 0), max(ys.min() - pad, 0),
           min(xs.max() + pad + 1, rgba.shape[1]), min(ys.max() + pad + 1, rgba.shape[0]))
    out = Image.fromarray(rgba).crop(box)
    print(f"{name}: cropped to {out.size[0]}x{out.size[1]} from {box[0]},{box[1]}")
    save_web(out, name)


def clean_background() -> None:
    img = np.asarray(Image.open(SRC / "background.png").convert("RGBA")).astype(np.float32)
    alpha = img[..., 3]
    # The wall is ~99% opaque everywhere; make it solid and keep the window glass clear.
    alpha = np.where(alpha > 128, 255.0, 0.0)

    # Some versions arrive without transparency, with the glass painted solid black or
    # solid white instead. Key out those panes (only inside the window area) with a soft
    # edge, and un-blend the edge pixels so no dark or white fringe is left on the frame.
    h, w = alpha.shape
    window = np.zeros_like(alpha, dtype=bool)
    window[: int(h * WINDOW_AREA[1]), : int(w * WINDOW_AREA[0])] = True
    rgb = img[..., :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)

    for painted, coverage, backing in (
        (hi < BLACK_GLASS, np.clip((hi - 6.0) / (BLACK_GLASS + 14.0 - 6.0), 0.0, 1.0), 0.0),
        ((lo >= WHITE_GLASS) & (hi - lo < 12), np.clip((250.0 - lo) / (250.0 - 170.0), 0.0, 1.0), 255.0),
    ):
        glass = ndimage.binary_opening(window & painted, iterations=2)  # ignore stray specks
        if glass.sum() < 2000:
            continue
        near = ndimage.binary_dilation(glass, iterations=2) & window
        a = np.where(near, coverage, 1.0)
        alpha = np.minimum(alpha, a * 255.0)
        edge = near & (a > 0.02) & (a < 1.0)
        rgb[edge] = np.clip((rgb[edge] - (1.0 - a[edge, None]) * backing) / a[edge, None], 0, 255)

    img[..., 3] = alpha
    img[alpha == 0, :3] = 0  # drop the stray red specks hiding in the glass
    save_web(Image.fromarray(img.astype(np.uint8)), "background")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    clean_background()
    for name in STICKERS:
        clean_sticker(name)
    save_web(Image.open(SRC / "scenery.png").convert("RGB"), "scenery")


if __name__ == "__main__":
    main()
