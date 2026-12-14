# Prints metadata tags from a TIFF image.
import sys
from pathlib import Path
import tifffile

def ask(prompt, count, extra=()):
    while True:
        answer = input(prompt).strip().lower()
        if answer in extra:
            return answer
        if answer.isdigit() and 1 <= int(answer) <= count:
            return int(answer) - 1
        print(f"Please enter a number from 1 to {count}" + (f" or {', '.join(extra)}" if extra else "") + ".")

def main():
    images = sorted(f for f in (Path(__file__).parent / "images").iterdir() if f.suffix.lower() in {".tif", ".tiff"})
    if not images:
        sys.exit("\nNo images found... Exiting.")
    print("\nImage(s) found:", *(f"{i}. {f.name}" for i, f in enumerate(images, 1)), sep="\n")
    image = images[ask("\nWhich image would you like to scrape? Please enter a number: ", len(images))]

    with tifffile.TiffFile(image) as tif:
        tags = list(tif.pages[0].tags)
        print("\nLabel(s) found:", *(f"{i}. {t.name}" for i, t in enumerate(tags, 1)), sep="\n")
        choice = ask("\nWhich label would you like to scrape? Please enter a number, 'all', or 'none': ", len(tags), ("all", "none"))
        selected = tags if choice == "all" else [] if choice == "none" else [tags[choice]]
        for tag in selected:
            print(f"{tag.name}: {tag.value}", sep='\n')
        print()

if __name__ == "__main__":
    main()
