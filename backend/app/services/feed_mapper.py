"""FeedProduct への共通マッピング（ローカル DB / WooCommerce / MySQL 共通）"""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.schemas.feed import CategoryItem, FeedProduct

HTML_TAG_RE = re.compile(r"<[^>]+>")

DEFAULT_COLORS = ["ナチュラル", "ゴールド", "シルバー"]
DEFAULT_SIZES = ["フリーサイズ"]
PIERCE_SIZES = ["ピアス", "イヤリング", "樹脂ピアス", "ノンホール樹脂"]

NEVERS_CATEGORIES = [
    "ピアス",
    "イヤリング",
    "ヘアーアクセ",
    "インテリア雑貨",
    "アート",
    "ファッション",
    "アクセサリー",
]


@dataclass
class RawProduct:
    """各データソースから正規化した商品"""

    id: int
    name: str
    price: int
    description: str | None = None
    short_description: str | None = None
    image_url: str | None = None
    video_url: str | None = None
    categories: str | None = None
    tags: str | None = None
    in_stock: bool = True
    is_published: bool = True


def strip_html(text: str | None) -> str | None:
    if not text:
        return None
    cleaned = HTML_TAG_RE.sub("", text).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned or None


def extract_category(categories: str | None) -> str | None:
    if not categories:
        return None
    parts = [p.strip() for p in categories.replace("、", ",").split(",")]
    for part in parts:
        if ">" in part:
            segments = [s.strip() for s in part.split(">")]
            for seg in reversed(segments):
                if seg in NEVERS_CATEGORIES or len(seg) <= 12:
                    return seg
        elif part:
            return part.split(">")[-1].strip()
    return parts[0] if parts else None


def build_variations(categories: str | None, tags: str | None) -> tuple[list[str], list[str]]:
    colors = list(DEFAULT_COLORS)
    sizes = list(DEFAULT_SIZES)
    cat = categories or ""
    tag_str = tags or ""

    if any(k in cat for k in ("ピアス", "イヤリング")):
        sizes = list(PIERCE_SIZES)

    if tag_str:
        tag_parts = [
            t.strip().lstrip("#")
            for t in tag_str.replace("、", ",").split(",")
            if t.strip()
        ]
        color_candidates = [t for t in tag_parts if len(t) <= 12][:4]
        if color_candidates:
            colors = color_candidates

    return colors, sizes


def raw_to_feed(raw: RawProduct, default_video: str = "") -> FeedProduct:
    colors, sizes = build_variations(raw.categories, raw.tags)
    desc = raw.short_description or raw.description
    if desc and len(desc) > 300:
        desc = desc[:297] + "..."

    video = raw.video_url or default_video or raw.image_url

    return FeedProduct(
        id=raw.id,
        name=raw.name,
        price=raw.price,
        image_url=raw.image_url,
        video_url=video,
        description=desc,
        category=extract_category(raw.categories),
        in_stock=raw.in_stock,
        colors=colors,
        sizes=sizes,
    )


def filter_products(
    items: list[RawProduct],
    q: str | None = None,
    category: str | None = None,
) -> list[RawProduct]:
    published = [p for p in items if p.is_published and p.price > 0]
    if category:
        published = [p for p in published if p.categories and category in p.categories]
    if q:
        needle = q.lower()
        published = [
            p
            for p in published
            if needle in p.name.lower()
            or (p.categories and needle in p.categories.lower())
            or (p.tags and needle in p.tags.lower())
        ]
    return published


def build_categories(items: list[RawProduct]) -> list[CategoryItem]:
    result: list[CategoryItem] = []
    for name in NEVERS_CATEGORIES:
        count = sum(1 for p in items if p.is_published and p.categories and name in p.categories)
        if count > 0:
            result.append(CategoryItem(slug=name, name=name, count=count))
    return result
