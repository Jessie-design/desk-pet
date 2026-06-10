"""Normalize and pack animation frames."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image

from .extract_frames import emit_progress
from .remove_bg import feather_edges


def _content_bbox(image: Image.Image) -> tuple[int, int, int, int]:
    arr = np.array(image)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 10)
    if len(xs) == 0:
        return 0, 0, image.width, image.height
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def normalize_frames(
    input_frames: list[Path],
    output_dir: Path,
    target_height: int = 200,
) -> list[Path]:
    output_dir.mkdir(parents=True, exist_ok=True)

    for existing in output_dir.glob("*.png"):
        existing.unlink()

    bboxes = []
    images: list[Image.Image] = []

    for frame_path in input_frames:
        img = Image.open(frame_path).convert("RGBA")
        img = feather_edges(img, radius=1)
        images.append(img)
        bboxes.append(_content_bbox(img))

    if not images:
        return []

    max_w = max(b[2] - b[0] for b in bboxes)
    max_h = max(b[3] - b[1] for b in bboxes)
    scale = target_height / max(max_h, 1)
    canvas_w = int(max_w * scale) + 20
    canvas_h = target_height + 10

    results: list[Path] = []
    total = len(images)

    for i, (img, bbox) in enumerate(zip(images, bboxes), start=1):
        emit_progress("normalize", i, total, f"Normalizing frame {i}/{total}")

        x0, y0, x1, y1 = bbox
        cropped = img.crop((x0, y0, x1, y1))
        new_w = max(1, int(cropped.width * scale))
        new_h = max(1, int(cropped.height * scale))
        resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        paste_x = (canvas_w - new_w) // 2
        paste_y = canvas_h - new_h - 5
        canvas.paste(resized, (paste_x, paste_y), resized)

        out_path = output_dir / f"{i:04d}.png"
        canvas.save(out_path, "PNG")
        results.append(out_path)

    return results


def pack_animation(
    input_video: Path,
    output_dir: Path,
    fps: int = 12,
    max_frames: int = 48,
    target_height: int = 200,
    temp_dir: Path | None = None,
) -> dict:
    from .extract_frames import extract_frames
    from .remove_bg import remove_background

    output_dir = Path(output_dir)
    work_dir = temp_dir or output_dir.parent / ".tmp"
    raw_dir = work_dir / "raw"
    nobg_dir = work_dir / "nobg"

    if work_dir.exists():
        shutil.rmtree(work_dir, ignore_errors=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    emit_progress("extract", 0, max_frames, "Extracting frames...")
    raw_frames = extract_frames(input_video, raw_dir, fps=fps, max_frames=max_frames)
    emit_progress("extract", len(raw_frames), len(raw_frames), f"Extracted {len(raw_frames)} frames")

    nobg_frames = remove_background(raw_frames, nobg_dir)
    final_frames = normalize_frames(nobg_frames, output_dir, target_height=target_height)

    shutil.rmtree(work_dir, ignore_errors=True)

    meta = {
        "frameCount": len(final_frames),
        "fps": fps,
        "width": 0,
        "height": target_height,
    }

    if final_frames:
        with Image.open(final_frames[0]) as sample:
            meta["width"] = sample.width
            meta["height"] = sample.height

    emit_progress("pack", len(final_frames), len(final_frames), "Animation packed")
    return meta


def write_meta(output_dir: Path, meta: dict) -> None:
    with open(output_dir / "meta.json", "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
