from backend.site_logo import find_logo, pick_icon

PAGE = """<html><head>
<link rel="icon" href="/img/logo?w=32" sizes="32x32" type="image/png">
<link rel="icon" href="/img/logo?w=192" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/img/logo?w=180" sizes="180x180">
<link rel="stylesheet" href="/site.css">
</head></html>"""


def test_prefers_touch_icon_and_makes_it_absolute():
    assert pick_icon(PAGE, "https://shop.example/menu") == "https://shop.example/img/logo?w=180"


def test_falls_back_to_largest_icon():
    page = PAGE.replace('rel="apple-touch-icon"', 'rel="preload"')
    assert pick_icon(page, "https://shop.example/") == "https://shop.example/img/logo?w=192"


def test_no_icon_links():
    assert pick_icon("<html><head></head></html>", "https://shop.example/") is None


def test_refuses_private_hosts():
    assert find_logo("http://127.0.0.1:8000") is None
    assert find_logo("localhost") is None
