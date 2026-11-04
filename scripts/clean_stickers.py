"""Clean the ChatGPT stickers and write web-ready copies.

- assets/layers        -> public/scene        (desktop and phones held sideways)
- assets/phone-assets  -> public/scene/phone  (phones held upright)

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
PHONE_SRC = ROOT / "assets" / "phone-assets"
PHONE_OUT = OUT / "phone"

STICKERS = ["calendar", "clock", "coffee_mug", "leaves", "leaves_old", "leaves2", "leaves3", "pinboard"]
PHONE_STICKERS = ["calendar", "clock", "coffee_mug", "leaves", "leaves_old", "leaves2", "leaves3"]
# Phone stickers drawn as plain rectangles on a solid black background: just crop them.
PHONE_RECT_STICKERS = ["bookshelf", "pinboard"]

MIN_CHANNEL = 226     # checkerboard pixels are ~248-255
MAX_SPREAD = 16       # ...and nearly grey (low saturation)
WINDOW_AREA = (0.15, 0.85)  # fraction of width, height that contains the window
PHONE_WINDOW_AREA = (0.15, 0.88)
# Alternative backgrounds (background2, chosen per layout in arrange mode) are resized to
# match the first. Any sticker or background exported with real transparency is used as-is
# (only cropped/resized); the cut-out below is only for baked-in checkerboards and paint.
BACKGROUND_SIZE = (1670, 941)
PHONE_BACKGROUND_SIZE = (941, 1672)
BLACK_GLASS = 18     # max channel value of painted-black glass
WHITE_GLASS = 240    # min channel value of painted-white glass
POCKET_AREA = 1500    # enclosed background pockets bigger than this are removed too
# The vine has many tiny gaps between leaves and no white details to protect.
VINES = {"leaves", "leaves_old", "leaves2", "leaves3"}
POCKET_AREA_OVERRIDES = {name: 0 for name in VINES}  # every enclosed gap between leaves
# Vines: the pixels along each leaf edge are a blend of leaf and white checkerboard and come
# out as a light outline. Within FRINGE_PX of the background, lightness sets transparency
# (leaves and stems have a dark blue channel; the checkerboard is near white).
FRINGE_PX = 3
FRINGE_CLEAR = 225  # min channel at or above this: fully transparent
FRINGE_SOLID = 120  # min channel at or below this: fully solid
# Some stickers come with a darker checkerboard (grey squares down to ~195).
MIN_CHANNEL_OVERRIDES = {"leaves2": 188, "leaves3": 188}
# Stickers drawn with a soft grey drop shadow: keep the shadow as real (dark, translucent)
# shadow instead of leaving a grey smudge.
SHADOW_STICKERS = {"calendar"}
SHADOW_MAX_SPREAD = 12  # shadow pixels are neutral grey
SHADOW_MAX_ALPHA = 0.45

MAX_WIDTH = {"calendar": 460, "clock": 500, "coffee_mug": 470}
# Phone stickers are shown at most ~700 design px wide, about 1000 screen px on a phone.
PHONE_MAX_WIDTH = {"bookshelf": 1100, "pinboard": 1100, "coffee_mug": 470, "calendar": 460, "clock": 500}
RECT_DARK = 40  # max channel value of the black backdrop around rectangle stickers
RECT_INSET = 2  # px trimmed inside the detected edge, so no dark fringe survives
WEBP_QUALITY = 88


def save_web(img: Image.Image, name: str, out: Path = OUT, limits: dict = MAX_WIDTH) -> None:
    """Write <out>/<name>.webp, downscaled to its width limit if needed."""
    limit = limits.get(name)
    if limit and img.width > limit:
        img = img.resize((limit, round(img.height * limit / img.width)), Image.LANCZOS)
    img.save(out / f"{name}.webp", quality=WEBP_QUALITY, method=6)
    size_kb = (out / f"{name}.webp").stat().st_size // 1024
    print(f"{out.relative_to(ROOT)}/{name}: {img.width}x{img.height}, {size_kb} KB")


def clean_rect_sticker(name: str, src: Path = PHONE_SRC, out: Path = PHONE_OUT) -> None:
    """A rectangular sticker on solid black: crop to the object, no transparency needed."""
    img = Image.open(src / f"{name}.png").convert("RGB")
    ys, xs = np.nonzero(np.asarray(img).max(axis=2) > RECT_DARK)
    box = (xs.min() + RECT_INSET, ys.min() + RECT_INSET, xs.max() + 1 - RECT_INSET, ys.max() + 1 - RECT_INSET)
    cropped = img.crop(box)
    print(f"{name}: cropped to {cropped.size[0]}x{cropped.size[1]} from {box[0]},{box[1]}")
    save_web(cropped, name, out, PHONE_MAX_WIDTH)


def has_real_transparency(img: Image.Image) -> bool:
    """True for a sticker exported with genuine transparency (no cut-out needed)."""
    if "A" not in img.getbands():
        return False
    alpha = np.asarray(img.getchannel("A"))
    return (alpha < 128).mean() > 0.01


def clean_sticker(name: str, src: Path = SRC, out: Path = OUT, limits: dict = MAX_WIDTH) -> None:
    source = Image.open(src / f"{name}.png")
    if has_real_transparency(source):
        # Already a standalone sticker: just crop to its contents.
        rgba = source.convert("RGBA")
        cropped = rgba.crop(rgba.getchannel("A").point(lambda v: 255 if v > 5 else 0).getbbox())
        print(f"{name}: real transparency, cropped to {cropped.size[0]}x{cropped.size[1]}")
        save_web(cropped, name, out, limits)
        return
    img = np.asarray(source.convert("RGB")).astype(np.float32)
    lo, hi = img.min(axis=2), img.max(axis=2)
    bg_like = (lo >= MIN_CHANNEL_OVERRIDES.get(name, MIN_CHANNEL)) & (hi - lo <= MAX_SPREAD)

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
    backing = 255.0

    if name in VINES:
        # Both sides of the edge: leaf pixels mixed with white, and the white just outside
        # that the soft edge would otherwise leave faintly visible as dots.
        fringe = ndimage.binary_dilation(background, iterations=FRINGE_PX) & ndimage.binary_dilation(
            ~background, iterations=FRINGE_PX
        )
        by_lightness = np.clip((FRINGE_CLEAR - lo) / (FRINGE_CLEAR - FRINGE_SOLID), 0.0, 1.0)
        alpha = np.where(fringe, np.minimum(alpha, by_lightness), alpha)
        backing = 245.0  # the checkerboard's average grey

    # Un-blend from the backdrop so edges don't carry a light halo onto the wall.
    a = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((img - (1.0 - a) * backing) / a, 0, 255)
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
    cropped = Image.fromarray(rgba).crop(box)
    print(f"{name}: cropped to {cropped.size[0]}x{cropped.size[1]} from {box[0]},{box[1]}")
    save_web(cropped, name, out, limits)


def clean_background(
    src: Path = SRC,
    out: Path = OUT,
    window_area=WINDOW_AREA,
    checker: bool = False,
    name: str = "background",
    size=None,
) -> None:
    source = Image.open(src / f"{name}.png")
    precut = has_real_transparency(source)
    source = source.convert("RGBA")
    if size and source.size != size:
        source = source.resize(size, Image.LANCZOS)
    if precut:
        # Window glass already cut out by the owner: resize and convert only.
        save_web(source, name, out)
        return
    img = np.asarray(source).astype(np.float32)
    alpha = img[..., 3]
    # The wall is ~99% opaque everywhere; make it solid and keep the window glass clear.
    alpha = np.where(alpha > 128, 255.0, 0.0)

    # Some versions arrive without transparency, with the glass painted solid black or solid
    # white instead (or, on the phone background, a fake light-grey checkerboard). Key out
    # those panes (only inside the window area) with a soft edge, and un-blend the edge
    # pixels so no dark or white fringe is left on the frame.
    h, w = alpha.shape
    window = np.zeros_like(alpha, dtype=bool)
    window[: int(h * window_area[1]), : int(w * window_area[0])] = True
    rgb = img[..., :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)

    paints = [
        (hi < BLACK_GLASS, np.clip((hi - 6.0) / (BLACK_GLASS + 14.0 - 6.0), 0.0, 1.0), 0.0),
        ((lo >= WHITE_GLASS) & (hi - lo < 12), np.clip((250.0 - lo) / (250.0 - 170.0), 0.0, 1.0), 255.0),
    ]
    if checker:
        paints.append(((lo >= 200) & (hi - lo < 20), np.clip((225.0 - lo) / (225.0 - 160.0), 0.0, 1.0), 240.0))
    for painted, coverage, backing in paints:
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
    save_web(Image.fromarray(img.astype(np.uint8)), name, out)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    clean_background()
    clean_background(window_area=(0.2, 0.9), name="background2", size=BACKGROUND_SIZE)
    for name in STICKERS:
        clean_sticker(name)
    save_web(Image.open(SRC / "scenery.png").convert("RGB"), "scenery")

    # Phones held upright have their own set (the scenery is shared).
    PHONE_OUT.mkdir(parents=True, exist_ok=True)
    clean_background(PHONE_SRC, PHONE_OUT, PHONE_WINDOW_AREA, checker=True)
    # background2: wider window, glass also a fake checkerboard.
    clean_background(PHONE_SRC, PHONE_OUT, (0.3, 0.9), checker=True, name="background2", size=PHONE_BACKGROUND_SIZE)
    for name in PHONE_STICKERS:
        clean_sticker(name, PHONE_SRC, PHONE_OUT, PHONE_MAX_WIDTH)
    for name in PHONE_RECT_STICKERS:
        clean_rect_sticker(name)


if __name__ == "__main__":
    main()
