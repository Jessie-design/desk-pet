"""Extract frames from video using FFmpeg."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path


def _find_ffmpeg() -> str:
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError(
            "FFmpeg not found. Install it: scoop install ffmpeg (Windows) or brew install ffmpeg (macOS)"
        )
    return ffmpeg


def extract_frames(
    input_path: str | Path,
    output_dir: str | Path,
    fps: int = 12,
    max_frames: int = 48,
) -> list[Path]:
    input_path = Path(input_path)
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    for existing in output_dir.glob("raw_*.png"):
        existing.unlink()

    ffmpeg = _find_ffmpeg()
    pattern = str(output_dir / "raw_%04d.png")

    cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(input_path),
        "-vf",
        f"fps={fps}",
        "-frames:v",
        str(max_frames),
        pattern,
    ]

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"FFmpeg failed: {result.stderr}")

    frames = sorted(output_dir.glob("raw_*.png"))
    if not frames:
        raise RuntimeError(f"No frames extracted from {input_path}")

    return frames


def emit_progress(stage: str, current: int, total: int, message: str) -> None:
    payload = {
        "stage": stage,
        "current": current,
        "total": total,
        "message": message,
    }
    print(json.dumps(payload), flush=True)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python -m processor.extract_frames <input> <output_dir> [fps] [max_frames]")
        sys.exit(1)

    inp = sys.argv[1]
    out = sys.argv[2]
    frame_fps = int(sys.argv[3]) if len(sys.argv) > 3 else 12
    max_f = int(sys.argv[4]) if len(sys.argv) > 4 else 48
    paths = extract_frames(inp, out, frame_fps, max_f)
    print(f"Extracted {len(paths)} frames")
