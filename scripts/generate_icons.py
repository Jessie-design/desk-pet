"""Generate simple tray and app icons."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RESOURCES = ROOT / "apps" / "desktop" / "resources"


def make_icon(size: int, outfile: Path) -> None:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    margin = size // 8
    draw.ellipse([margin, margin, size - margin, size - margin], fill=(99, 102, 241, 255))
    ear = size // 5
    draw.polygon(
        [(size // 3, margin + 4), (size // 3 + ear // 2, margin - ear // 2), (size // 3 + ear, margin + 6)],
        fill=(79, 70, 229, 255),
    )
    draw.polygon(
        [(2 * size // 3 - ear, margin + 6), (2 * size // 3 - ear // 2, margin - ear // 2), (2 * size // 3, margin + 4)],
        fill=(79, 70, 229, 255),
    )
    eye = size // 16
    cx = size // 2
    cy = size // 2
    draw.ellipse([cx - size // 5, cy - eye, cx - size // 10, cy + eye], fill=(255, 255, 255, 255))
    draw.ellipse([cx + size // 10, cy - eye, cx + size // 5, cy + eye], fill=(255, 255, 255, 255))
    img.save(outfile, "PNG")


def main() -> None:
    RESOURCES.mkdir(parents=True, exist_ok=True)
    make_icon(256, RESOURCES / "icon.png")
    make_icon(32, RESOURCES / "tray-icon.png")
    print(f"Icons written to {RESOURCES}")


if __name__ == "__main__":
    main()
