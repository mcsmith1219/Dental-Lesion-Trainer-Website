# Reports TIFF image sizes and stored resolution.
import sys
from collections import defaultdict
from pathlib import Path
import tifffile

MM_PER_UNIT = {2: 25.4, 3: 10.0}
DEFAULT_DPIS = {72, 96}

def read_resolution(tags):
    x, y = tags.get("XResolution"), tags.get("YResolution")
    if x is None or y is None:
        return None
    unit_tag = tags.get("ResolutionUnit")
    unit = int(unit_tag.value) if unit_tag is not None else 2
    if unit not in MM_PER_UNIT:
        return None
    (xn, xd), (yn, yd) = x.value, y.value
    if not (xn and xd and yn and yd):
        return None
    mm_x = MM_PER_UNIT[unit] / (xn / xd)
    mm_y = MM_PER_UNIT[unit] / (yn / yd)
    return 25.4 / mm_x, mm_x, mm_y

def main():
    folder = Path(__file__).parent / "images"
    if not folder.is_dir():
        sys.exit(f"\nFolder not found: {folder}... Exiting.")
    images = sorted(f for f in folder.iterdir() if f.suffix.lower() in {".tif", ".tiff"})
    if not images:
        sys.exit("\nNo images found... Exiting.")

    by_size = defaultdict(list)
    with_res = []
    for image in images:
        with tifffile.TiffFile(image) as tif:
            page = tif.pages[0]
            by_size[(page.imagewidth, page.imagelength)].append(image.name)
            res = read_resolution(page.tags)
            if res:
                with_res.append((image.name, *res))

    print(f"\nScanned {len(images)} image(s).\n\nImage sizes (width x height):")
    for (w, h), names in sorted(by_size.items(), key=lambda kv: -len(kv[1])):
        examples = ", ".join(names[:3]) + (", ..." if len(names) > 3 else "")
        print(f"  {w} x {h}: {len(names)} file(s)  [{examples}]")

    print("\nStored resolution:")
    if not with_res:
        print("  None of the images store a resolution.")
    for name, dpi, mm_x, mm_y in with_res:
        note = "  <- likely a software default, not a real scan" if round(dpi) in DEFAULT_DPIS else ""
        print(f"  {name}: {dpi:g} dpi = {mm_x:.4f} x {mm_y:.4f} mm/px{note}")
    print()

if __name__ == "__main__":
    main()
