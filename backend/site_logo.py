"""Person 4: find a business's logo on its own homepage.

Browsers cannot read another site's HTML, so the frontend asks us. We read the
homepage's <link rel="apple-touch-icon"> and <link rel="icon"> tags and return the
best one as an absolute URL. No third-party icon service is used.
"""
import ipaddress
import socket
import subprocess
from functools import lru_cache
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse



class _IconLinks(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.found: list[tuple[int, str]] = []  # (score, href)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "link":
            return
        a = {k.lower(): (v or "") for k, v in attrs}
        rel = a.get("rel", "").lower().split()
        href = a.get("href", "").strip()
        if not href or not ({"icon", "apple-touch-icon", "apple-touch-icon-precomposed"} & set(rel)):
            return
        size = 0
        for s in a.get("sizes", "").lower().split():
            w = s.split("x")[0]
            if w.isdigit():
                size = max(size, int(w))
        if a.get("type", "").endswith("svg") or href.lower().split("?")[0].endswith(".svg"):
            size = max(size, 512)  # vector scales cleanly
        touch = 1000 if "apple-touch-icon" in rel or "apple-touch-icon-precomposed" in rel else 0
        self.found.append((touch + size, href))


def pick_icon(html: str, base_url: str) -> str | None:
    """Best icon in the page: a touch icon first, then the largest declared icon."""
    p = _IconLinks()
    p.feed(html)
    if not p.found:
        return None
    href = max(p.found, key=lambda f: f[0])[1]
    url = urljoin(base_url, href)
    return url if urlparse(url).scheme in ("http", "https") else None


def _public_host(host: str) -> bool:
    try:
        infos = socket.getaddrinfo(host, None)
    except OSError:
        return False
    return all(ipaddress.ip_address(i[4][0]).is_global for i in infos)


@lru_cache(maxsize=256)
def find_logo(website: str) -> str | None:
    url = website if website.startswith(("http://", "https://")) else f"https://{website}"
    html, final_url = _fetch_html(url)
    return pick_icon(html, final_url) if html else None


def _fetch_html(url: str, hops: int = 4) -> tuple[str | None, str]:
    """GET a page with the system curl, following redirects by hand so each hop is checked.

    curl, not httpx: some small-business hosts (DeSano's, for one) refuse Python clients
    but serve curl. We send curl's own User-Agent, so nothing is disguised.
    """
    for _ in range(hops):
        host = urlparse(url).hostname
        if not host or not _public_host(host):
            return None, url
        try:
            out = subprocess.run(
                ["curl", "-s", "--max-time", "6", "--max-filesize", "2000000", "-o", "-",
                 "-w", "\n%{http_code} %{content_type}\n%{redirect_url}", "--proto", "=http,https", url],
                capture_output=True, timeout=8, check=False,
            ).stdout.decode("utf-8", "replace")
        except (OSError, subprocess.TimeoutExpired):
            return None, url
        if out.count("\n") < 2:
            return None, url
        body, status_line, redirect = out.rsplit("\n", 2)
        code, _, ctype = status_line.partition(" ")
        if code.startswith("3") and redirect:
            url = redirect
            continue
        if code != "200" or "html" not in ctype:
            return None, url
        return body[:500_000], url
    return None, url
