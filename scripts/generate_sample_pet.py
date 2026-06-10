"""Generate sample pet animation frames for development."""

from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_DIR = ROOT / "assets" / "sample-pet"
CANVAS_W, CANVAS_H = 140, 160
BODY = (220, 140, 80)
EAR = (190, 110, 60)
EYE = (30, 30, 30)
NOSE = (80, 50, 50)


def draw_cat_frame(t: float, action: str) -> Image.Image:
    img = Image.new("RGBA", (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    bounce = 0
    tail_angle = 0
    eye_closed = False
    tongue = False
    offset_x = 0

    if action == "idle":
        bounce = math.sin(t * math.pi * 2) * 2
    elif action == "walk":
        bounce = abs(math.sin(t * math.pi * 2)) * 4
        offset_x = math.sin(t * math.pi * 2) * 3
    elif action == "groom":
        tongue = (int(t * 4) % 2) == 0
        tail_angle = math.sin(t * math.pi * 2) * 0.2
    elif action == "sleep":
        eye_closed = True
        bounce = math.sin(t * math.pi) * 1
    elif action == "happy":
        bounce = abs(math.sin(t * math.pi * 2)) * 5
        tongue = True

    cx = CANVAS_W // 2 + int(offset_x)
    cy = 95 + int(bounce)

    # tail
    tx = cx - 38
    ty = cy - 10
    tail_end = (
        int(tx - 28 * math.cos(tail_angle)),
        int(ty - 18 * math.sin(tail_angle + 0.5)),
    )
    draw.line([(tx, ty), tail_end], fill=EAR, width=8)

    # body
    draw.ellipse([cx - 42, cy - 35, cx + 42, cy + 35], fill=BODY)
    # head
    draw.ellipse([cx - 30, cy - 70, cx + 30, cy - 10], fill=BODY)
    # ears
    draw.polygon([(cx - 24, cy - 58), (cx - 10, cy - 88), (cx - 2, cy - 56)], fill=EAR)
    draw.polygon([(cx + 24, cy - 58), (cx + 10, cy - 88), (cx + 2, cy - 56)], fill=EAR)

    if eye_closed:
        draw.arc([cx - 18, cy - 42, cx - 6, cy - 34], 0, 180, fill=EYE, width=2)
        draw.arc([cx + 6, cy - 42, cx + 18, cy - 34], 0, 180, fill=EYE, width=2)
    else:
        draw.ellipse([cx - 16, cy - 40, cx - 8, cy - 32], fill=EYE)
        draw.ellipse([cx + 8, cy - 40, cx + 16, cy - 32], fill=EYE)

    draw.ellipse([cx - 4, cy - 28, cx + 4, cy - 20], fill=NOSE)

    if tongue:
        draw.ellipse([cx - 6, cy - 16, cx + 6, cy - 6], fill=(230, 120, 120))

    # paws
    paw_y = cy + 28 + int(bounce * 0.5)
    if action == "walk":
        phase = math.sin(t * math.pi * 2)
        draw.ellipse([cx - 28, paw_y - int(phase * 4), cx - 16, paw_y + 8 - int(phase * 4)], fill=EAR)
        draw.ellipse([cx + 16, paw_y + int(phase * 4), cx + 28, paw_y + 8 + int(phase * 4)], fill=EAR)
    else:
        draw.ellipse([cx - 28, paw_y, cx - 16, paw_y + 8], fill=EAR)
        draw.ellipse([cx + 16, paw_y, cx + 28, paw_y + 8], fill=EAR)

    return img


def generate_action(action: str, frame_count: int, fps: int, loop: bool, flip_x: bool = False) -> dict:
    out_dir = SAMPLE_DIR / "animations" / action
    out_dir.mkdir(parents=True, exist_ok=True)

    for i in range(frame_count):
        t = i / frame_count
        frame = draw_cat_frame(t, action)
        frame.save(out_dir / f"{i + 1:04d}.png", "PNG")

    return {
        "fps": fps,
        "loop": loop,
        "framesDir": f"animations/{action}",
        "flipX": flip_x,
        "frameCount": frame_count,
    }


def main() -> None:
    SAMPLE_DIR.mkdir(parents=True, exist_ok=True)

    animations = {
        "idle": generate_action("idle", 8, 8, True),
        "walk": generate_action("walk", 12, 12, True, flip_x=True),
        "groom": generate_action("groom", 10, 10, True),
        "sleep": generate_action("sleep", 6, 6, True),
        "happy": generate_action("happy", 8, 12, False),
    }

    profile = {
        "id": "sample-momo",
        "name": "Momo",
        "createdAt": "2026-06-09",
        "scale": 0.9,
        "animations": animations,
        "behavior": {
            "walkSpeed": 80,
            "idleWeight": 40,
            "walkWeight": 30,
            "groomWeight": 15,
            "sleepWeight": 15,
        },
    }

    with open(SAMPLE_DIR / "pet.json", "w", encoding="utf-8") as f:
        json.dump(profile, f, indent=2, ensure_ascii=False)

    print(f"Sample pet generated at {SAMPLE_DIR}")


if __name__ == "__main__":
    main()
