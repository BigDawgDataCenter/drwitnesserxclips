"""Local pages point at files that exist. No clock wait: each check finishes when the file read ends."""
import pathlib
import re
import struct
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
PAGES = ["index.html", "privacy.html", "terms.html", "404.html"]
HREF_SRC = re.compile(r"""(?:href|src)=["']([^"']+)["']""", re.I)
CSS_URL = re.compile(r"""url\((['"]?)([^'")]+)\1\)""")


def jpeg_size(path):
    data = path.read_bytes()
    if data[:3] != b"\xff\xd8\xff":
        raise AssertionError(f"{path} is not a JPEG")
    i = 2
    while i < len(data) - 8:
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            height, width = struct.unpack(">HH", data[i + 5 : i + 9])
            return width, height
        if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        seglen = struct.unpack(">H", data[i + 2 : i + 4])[0]
        i += 2 + seglen
    raise AssertionError(f"{path} has no JPEG size")


class LocalLinksTest(unittest.TestCase):
    def test_local_hrefs_and_sources_exist(self):
        missing = []
        for name in PAGES:
            page = ROOT / name
            text = page.read_text(encoding="utf-8")
            for raw in HREF_SRC.findall(text):
                target = raw.split("?", 1)[0].split("#", 1)[0]
                if not target or target.startswith(("http://", "https://", "mailto:", "data:")):
                    continue
                if target.startswith("/"):
                    path = ROOT / target.lstrip("/")
                else:
                    path = (page.parent / target).resolve()
                if target in ("./", "/"):
                    path = ROOT / "index.html"
                if not path.exists():
                    missing.append(f"{name} -> {raw}")
        self.assertEqual(missing, [])

    def test_stylesheet_fonts_exist(self):
        missing = []
        for css in (ROOT / "assets").glob("*.css"):
            text = css.read_text(encoding="utf-8")
            for _, raw in CSS_URL.findall(text):
                if raw.startswith(("data:", "#", "%23")):
                    continue
                path = (css.parent / raw.split("?", 1)[0]).resolve()
                if not path.exists():
                    missing.append(f"{css.name} -> {raw}")
        self.assertEqual(missing, [])

    def test_share_picture_is_1200_by_630(self):
        width, height = jpeg_size(ROOT / "og-image.jpg")
        self.assertEqual((width, height), (1200, 630))


if __name__ == "__main__":
    unittest.main()
