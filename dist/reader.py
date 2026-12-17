"""Decode only supported inputs, normalize pages and optionally read local text."""
import base64
import io
import json
import shutil
import subprocess
import sys

import pypdfium2 as pdfium
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 25_000_000


def pages(raw, kind):
    if kind == "application/pdf":
        with pdfium.PdfDocument(raw) as document:
            if not 1 <= len(document) <= 3:
                raise ValueError("Use a PDF with one to three pages.")
            for page in document:
                width, height = page.get_size()
                if min(width, height) <= 0:
                    raise ValueError("Invalid PDF dimensions.")
                bitmap = page.render(scale=min(3, 1700 / max(width, height)))
                yield bitmap.to_pil().copy(), page.get_textpage().get_text_bounded()[:20000]
    else:
        image = Image.open(io.BytesIO(raw), formats=["JPEG", "PNG"])
        if image.width * image.height > Image.MAX_IMAGE_PIXELS or Image.MIME[image.format] != kind:
            raise ValueError("Use a matching JPG or PNG image under 25 megapixels.")
        yield ImageOps.exif_transpose(image), ""


def read(raw, kind, local):
    images, text, previews = [], [], []
    for page, embedded in pages(raw, kind):
        page.thumbnail((1700, 1700))
        rgba = page.convert("RGBA")
        white = Image.new("RGB", page.size, "white")
        white.paste(rgba, mask=rgba.getchannel("A"))
        out = io.BytesIO()
        white.save(out, "JPEG", quality=86, optimize=True)
        if kind == "application/pdf":
            white.thumbnail((900, 1150))
            preview = io.BytesIO()
            white.save(preview, "JPEG", quality=83)
            previews.append(base64.b64encode(preview.getvalue()).decode("ascii"))
        if local:
            if len(embedded.strip()) < 20 and shutil.which("tesseract"):
                ocr = subprocess.run(
                    ["tesseract", "stdin", "stdout", "-l", "eng"],
                    input=out.getvalue(), capture_output=True, timeout=12, check=True,
                )
                embedded = ocr.stdout.decode("utf-8", errors="replace")
            text.append(embedded[:20000])
        else:
            images.append(base64.b64encode(out.getvalue()).decode("ascii"))
    return {"text": "\n".join(text), "images": images, "previews": previews}


if __name__ == "__main__":
    if sys.platform.startswith("linux"):
        import resource
        # Bound memory for native document decoders in the short-lived process.
        cap = 512 * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (cap, cap))
    try:
        print(json.dumps(read(sys.stdin.buffer.read(), sys.argv[1], sys.argv[2] == "local")))
    except Exception:
        print(json.dumps({"error": "Use a readable, unencrypted PDF (1–3 pages) or a valid JPG/PNG under 25 megapixels."}))

