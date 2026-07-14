from __future__ import annotations

import argparse
import base64
import binascii
import html
import json
import mimetypes
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any


APP_DIR = Path(__file__).resolve().parent
MAX_RESPONSE_BYTES = 1_500_000
MAX_UPLOAD_BYTES = 8_000_000


def detect_source(url: str) -> str:
    normalized = url.strip().lower()
    if "instagram.com" in normalized:
        return "인스타그램"
    if "coupang.com" in normalized or "oasis.co.kr" in normalized:
        return "구매 링크"
    return "블로그"


def fetch_url(url: str) -> str:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("http 또는 https 링크만 지원합니다.")

    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.7,en;q=0.6",
        },
    )
    with urllib.request.urlopen(request, timeout=8) as response:
        content_type = response.headers.get_content_charset() or "utf-8"
        raw = response.read(MAX_RESPONSE_BYTES)
    return raw.decode(content_type, errors="replace")


def first_meta(content: str, *names: str) -> str:
    for name in names:
        patterns = [
            rf'<meta[^>]+property=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)["\']',
            rf'<meta[^>]+name=["\']{re.escape(name)}["\'][^>]+content=["\']([^"\']*)["\']',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+property=["\']{re.escape(name)}["\']',
            rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']{re.escape(name)}["\']',
        ]
        for pattern in patterns:
            match = re.search(pattern, content, flags=re.IGNORECASE)
            if match:
                return clean_text(match.group(1))
    return ""


def strip_html(content: str) -> str:
    content = re.sub(r"(?is)<(script|style|noscript|svg).*?</\1>", " ", content)
    content = re.sub(r"(?i)<br\s*/?>", "\n", content)
    content = re.sub(r"(?i)</(p|div|li|h[1-6]|section|article)>", "\n", content)
    content = re.sub(r"(?s)<[^>]+>", " ", content)
    return clean_text(content)


def clean_text(value: str) -> str:
    value = html.unescape(value or "")
    value = re.sub(r"\r", "\n", value)
    value = re.sub(r"[ \t]+", " ", value)
    value = re.sub(r"\n\s+", "\n", value)
    value = re.sub(r"\n{3,}", "\n\n", value)
    return value.strip()


def extract_text(content: str) -> tuple[str, str]:
    title = first_meta(content, "og:title", "twitter:title")
    description = first_meta(content, "og:description", "description", "twitter:description")
    body = strip_html(content)
    raw_parts = [part for part in [title, description, body] if part]
    raw_text = clean_text("\n".join(raw_parts))
    return title, raw_text[:8000]


def parse_recipe(raw_text: str) -> dict[str, Any]:
    lines = [line.strip() for line in re.split(r"\n+", raw_text) if line.strip()]
    ingredient_lines: list[str] = []
    step_lines: list[str] = []
    title_candidates: list[str] = []
    section = ""

    for line in lines:
        compact = re.sub(r"\s", "", line)
        if re.match(r"^(재료|준비물|ingredients?)[:：]?", compact, flags=re.IGNORECASE):
            section = "ingredients"
            continue
        if re.match(r"^(방법|만드는법|조리|레시피|steps?|recipe)[:：]?", compact, flags=re.IGNORECASE):
            section = "steps"
            continue

        looks_like_step = bool(
            re.search(r"^(\d+[\).]|[①-⑳]|-|•)", line)
            or re.search(r"(끓|볶|섞|데치|자르|다지|익히|굽|찜|넣|불|완성)", line)
        )
        looks_like_ingredient = bool(
            re.search(r"(\d+\s?(g|ml|개|큰술|작은술|스푼)|적당량|소량)", line, flags=re.IGNORECASE)
        )

        if section == "ingredients" or looks_like_ingredient:
            ingredient_lines.append(re.sub(r"^[-•]\s*", "", line))
            continue
        if section == "steps" or looks_like_step:
            step_lines.append(re.sub(r"^[-•]\s*", "", line))
            continue
        if len(line) <= 34 and len(title_candidates) < 2:
            title_candidates.append(re.sub(r"^#+\s*", "", line))
        elif len(step_lines) < 12:
            step_lines.append(line)

    normalized_steps = []
    for index, line in enumerate(step_lines):
        normalized_steps.append(line if re.match(r"^\d+[\).]", line) else f"{index + 1}. {line}")

    tags = []
    for keyword in ["소고기", "닭고기", "두부", "단호박", "브로콜리", "시판", "반찬", "한그릇"]:
        if keyword in raw_text:
            tags.append(keyword)

    return {
        "title": title_candidates[0] if title_candidates else "",
        "ingredients": "\n".join(ingredient_lines),
        "steps": "\n".join(normalized_steps),
        "tags": tags,
    }


def decode_data_url(data_url: str) -> bytes:
    if not data_url.startswith("data:image/"):
        raise ValueError("이미지 data URL만 지원합니다.")
    try:
        _, encoded = data_url.split(",", 1)
    except ValueError as error:
        raise ValueError("이미지 데이터 형식이 올바르지 않습니다.") from error
    image_bytes = base64.b64decode(encoded, validate=True)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise ValueError("업로드가 너무 큽니다. 8MB 이하 이미지를 사용해 주세요.")
    return image_bytes


def safe_image_suffix(filename: str) -> str:
    suffix = Path(filename).suffix.lower()
    if suffix in {".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".bmp", ".gif", ".heic"}:
        return suffix
    return ".png"


def run_tesseract(image_bytes: bytes, filename: str) -> str:
    suffix = safe_image_suffix(filename)
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(image_bytes)
        image_path = Path(tmp.name)
    try:
        command = ["tesseract", str(image_path), "stdout", "-l", "kor+eng", "--psm", "6"]
        result = subprocess.run(command, check=True, capture_output=True, timeout=30)
        return clean_text(result.stdout.decode("utf-8", errors="replace"))
    except subprocess.CalledProcessError as error:
        stderr = clean_text((error.stderr or b"").decode("utf-8", errors="replace"))
        if "Failed loading language" in stderr or "Error opening data file" in stderr:
            raise ValueError("Tesseract 한글 언어 데이터가 없습니다. `brew install tesseract-lang`이 필요합니다.") from error
        raise ValueError(stderr or "Tesseract가 이미지를 읽지 못했습니다.") from error
    finally:
        image_path.unlink(missing_ok=True)


class BabyFoodHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        route = urllib.parse.urlparse(self.path).path
        if route == "/":
            route = "/index.html"
        target = (APP_DIR / route.lstrip("/")).resolve()
        if APP_DIR not in target.parents and target != APP_DIR:
            self.send_error(403)
            return
        if not target.exists() or not target.is_file():
            self.send_error(404)
            return
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.end_headers()
        self.wfile.write(target.read_bytes())

    def do_POST(self) -> None:
        route = urllib.parse.urlparse(self.path).path
        if route == "/api/import":
            self.handle_import()
            return
        if route == "/api/ocr":
            self.handle_ocr()
            return
        self.send_error(404)

    def read_json_payload(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length > MAX_UPLOAD_BYTES:
            raise ValueError("업로드가 너무 큽니다. 8MB 이하 이미지를 사용해 주세요.")
        return json.loads(self.rfile.read(length) or b"{}")

    def handle_import(self) -> None:
        try:
            payload = self.read_json_payload()
            url = str(payload.get("url", "")).strip()
            if not url:
                raise ValueError("링크가 비어 있습니다.")

            source = detect_source(url)
            content = fetch_url(url)
            page_title, raw_text = extract_text(content)
            recipe = parse_recipe(raw_text)
            if page_title and not recipe["title"]:
                recipe["title"] = page_title[:60]

            has_structured = bool(recipe["ingredients"] or recipe["steps"])
            self.send_json(
                {
                    "source": source,
                    "rawText": raw_text,
                    "recipe": recipe,
                    "message": (
                        "링크에서 찾은 내용을 정리했습니다."
                        if has_structured
                        else "링크는 읽었지만 재료/방법을 확실히 찾지 못했습니다."
                    ),
                }
            )
        except (ValueError, urllib.error.URLError, TimeoutError, socket.timeout) as error:
            self.send_json({"error": f"링크를 읽지 못했습니다: {error}"}, status=400)
        except Exception as error:  # noqa: BLE001
            self.send_json({"error": f"정리 중 오류가 발생했습니다: {error}"}, status=500)

    def handle_ocr(self) -> None:
        try:
            if not shutil.which("tesseract"):
                self.send_json(
                    {
                        "error": (
                            "OCR 엔진이 설치되어 있지 않습니다. "
                            "로컬에서 `brew install tesseract tesseract-lang` 후 서버를 다시 실행해 주세요."
                        )
                    },
                    status=501,
                )
                return

            payload = self.read_json_payload()
            data_url = str(payload.get("image", ""))
            filename = str(payload.get("filename", "capture.png")) or "capture.png"
            image_bytes = decode_data_url(data_url)
            raw_text = run_tesseract(image_bytes, filename)
            recipe = parse_recipe(raw_text)
            self.send_json(
                {
                    "rawText": raw_text,
                    "recipe": recipe,
                    "message": "캡처에서 텍스트를 추출하고 레시피 후보를 채웠습니다.",
                }
            )
        except (ValueError, subprocess.SubprocessError, binascii.Error) as error:
            self.send_json({"error": f"OCR을 실행하지 못했습니다: {error}"}, status=400)
        except Exception as error:  # noqa: BLE001
            self.send_json({"error": f"OCR 처리 중 오류가 발생했습니다: {error}"}, status=500)

    def send_json(self, payload: dict[str, Any], status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: Any) -> None:
        sys.stderr.write("[baby-food-app] " + format % args + "\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default=8765, type=int)
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), BabyFoodHandler)
    print(f"Serving 유아식 아카이브 at http://{args.host}:{args.port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
