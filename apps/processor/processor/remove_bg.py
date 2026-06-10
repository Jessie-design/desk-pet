"""Remove background from frames using rembg."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image
from rembg import new_session, remove

from .extract_frames import emit_progress


def remove_background(
    input_frames: list[Path],
    output_dir: Path,
    model: str = "isnet-general-use",
) -> list[Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    session = new_session(model)
    results: list[Path] = []
    total = len(input_frames)

    for i, frame_path in enumerate(input_frames, start=1):
        emit_progress("remove_bg", i, total, f"Removing background {i}/{total}")

        with Image.open(frame_path) as img:
            rgba = remove(img.convert("RGBA"), session=session)
            out_path = output_dir / f"nobg_{frame_path.stem.split('_', 1)[-1]}.png"
            rgba.save(out_path, "PNG")
            results.append(out_path)

    return results


def feather_edges(image: Image.Image, radius: int = 1) -> Image.Image:
    """Light edge softening for cleaner transparency."""
    if radius <= 0:
        return image

    arr = np.array(image)
    alpha = arr[:, :, 3].astype(np.float32)

    from PIL import ImageFilter

    alpha_img = Image.fromarray(alpha.astype(np.uint8), mode="L")
    softened = alpha_img.filter(ImageFilter.GaussianBlur(radius=radius))
    arr[:, :, 3] = np.array(softened)
    return Image.fromarray(arr, mode="RGBA")
