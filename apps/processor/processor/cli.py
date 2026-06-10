"""CLI entry point for DeskPet video processor."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .extract_frames import emit_progress
from .pack_animation import pack_animation, write_meta


def process_video(args: argparse.Namespace) -> int:
    input_path = Path(args.input)
    output_dir = Path(args.output)

    if not input_path.exists():
        emit_progress("error", 0, 0, f"Input not found: {input_path}")
        return 1

    try:
        meta = pack_animation(
            input_video=input_path,
            output_dir=output_dir,
            fps=args.fps,
            max_frames=args.max_frames,
            target_height=args.target_height,
        )
        write_meta(output_dir, meta)
        emit_progress("done", meta["frameCount"], meta["frameCount"], "Processing complete")
        return 0
    except Exception as exc:
        emit_progress("error", 0, 0, str(exc))
        return 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="DeskPet video processor")
    sub = parser.add_subparsers(dest="command", required=True)

    proc = sub.add_parser("process", help="Process a video into animation frames")
    proc.add_argument("--input", "-i", required=True, help="Input video path")
    proc.add_argument("--action", "-a", required=True, help="Action name (idle, walk, etc.)")
    proc.add_argument("--output", "-o", required=True, help="Output directory for frames")
    proc.add_argument("--fps", type=int, default=12, help="Target FPS")
    proc.add_argument("--max-frames", type=int, default=48, help="Max frames to extract")
    proc.add_argument("--target-height", type=int, default=200, help="Normalized frame height")
    proc.set_defaults(func=process_video)

    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
