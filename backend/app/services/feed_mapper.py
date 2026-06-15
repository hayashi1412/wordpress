"""FeedProduct への共通マッピング（ローカル DB / WooCommerce / MySQL 共通）"""

from __future__ import annotations

import re
from dataclasses import dataclass
from html import unescape

from app.core.config import settings
from app.schemas.feed import CategoryItem, FeedProduct, ShopItem, TagItem

HTML_TAG_RE = re.compile(r"<[^>]+>")
BR_TAG_RE = re.compile(r"<br\s*/?>", re.I)
BLOCK_END_TAG_RE = re.compile(
    r"</(?:p|div|h[1-6]|li|tr|blockquote|section|article|pre)>", re.I
)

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
    image_urls: list[str] | None = None
    video_url: str | None = None
    categories: str | None = None
    """表示用の子カテゴリ（WooCommerce 等で設定）"""
    primary_category: str | None = None
    tags: str | None = None
    shop_id: int = 1
    shop_name: str | None = None
    shop_logo_url: str | None = None
    in_stock: bool = True
    is_published: bool = True


def strip_html(text: str | None) -> str | None:
    if not text:
        return None
    cleaned = HTML_TAG_RE.sub("", text).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned or None


def normalize_product_description(text: str | None) -> str | None:
    """WordPress / WooCommerce の HTML 説明文を、改行を保ったプレーンテキストに変換する。"""
    if not text:
        return None

    raw = unescape(str(text))
    raw = BR_TAG_RE.sub("\n", raw)
    raw = BLOCK_END_TAG_RE.sub("\n", raw)
    raw = HTML_TAG_RE.sub("", raw)

    lines: list[str] = []
    blank_run = 0
    for line in raw.splitlines():
        normalized = re.sub(r"[ \t]+", " ", line).strip()
        if not normalized:
            blank_run += 1
            if blank_run <= 2:
                lines.append("")
            continue
        blank_run = 0
        lines.append(normalized)

    cleaned = "\n".join(lines).strip()
    return cleaned or None


def extract_category(categories: str | None) -> str | None:
    """表示用カテゴリ: 子カテゴリ（階層の末端）を優先"""
    if not categories:
        return None
    parts = [p.strip() for p in categories.replace("、", ",").split(",") if p.strip()]
    leaves: list[str] = []
    for part in parts:
        if ">" in part:
            leaves.append(part.split(">")[-1].strip())
        else:
            leaves.append(part)
    if not leaves:
        return None
    # 親カテゴリ名以外があれば子カテゴリとして採用
    child_names = [name for name in leaves if name not in NEVERS_CATEGORIES]
    if child_names:
        return child_names[0]
    return leaves[-1]


def parse_tag_names(tags: str | None) -> list[str]:
    """カンマ区切りタグ文字列を正規化した名前リストに分解"""
    if not tags:
        return []
    return [
        part.strip().lstrip("#")
        for part in tags.replace("、", ",").split(",")
        if part.strip()
    ]


def normalize_tag_key(value: str) -> str:
    return value.strip().lstrip("#").lower()


def product_has_tag(product: RawProduct, tag: str) -> bool:
    """タグ名の完全一致（大文字小文字・# 有無を無視）"""
    needle = normalize_tag_key(tag)
    if not needle:
        return False
    return any(normalize_tag_key(name) == needle for name in parse_tag_names(product.tags))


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


def collect_image_urls(raw: RawProduct) -> list[str]:
    urls: list[str] = []
    for candidate in raw.image_urls or []:
        url = candidate.strip()
        if url and url not in urls:
            urls.append(url)
    if raw.image_url and raw.image_url not in urls:
        urls.insert(0, raw.image_url)
    return urls


def raw_to_feed(
    raw: RawProduct, default_video: str = "", *, truncate_description: bool = True
) -> FeedProduct:
    colors, sizes = build_variations(raw.categories, raw.tags)
    if truncate_description:
        desc = normalize_product_description(raw.short_description) or normalize_product_description(
            raw.description
        )
        if desc and len(desc) > 300:
            desc = desc[:297] + "..."
    else:
        desc = normalize_product_description(raw.description) or normalize_product_description(
            raw.short_description
        )

    image_urls = collect_image_urls(raw)
    primary_image = image_urls[0] if image_urls else raw.image_url
    video = raw.video_url or default_video or primary_image

    return FeedProduct(
        id=raw.id,
        name=raw.name,
        price=raw.price,
        shop_id=raw.shop_id,
        shop_name=raw.shop_name,
        shop_logo_url=raw.shop_logo_url,
        image_url=primary_image,
        image_urls=image_urls,
        video_url=video,
        description=desc,
        category=raw.primary_category or extract_category(raw.categories),
        in_stock=raw.in_stock,
        colors=colors,
        sizes=sizes,
    )


def filter_products(
    items: list[RawProduct],
    q: str | None = None,
    category: str | None = None,
    tag: str | None = None,
    shop_id: int | None = None,
) -> list[RawProduct]:
    published = [p for p in items if p.is_published and p.price > 0]
    if shop_id is not None:
        published = [p for p in published if p.shop_id == shop_id]
    if category:
        published = [p for p in published if p.categories and category in p.categories]
    if tag:
        published = [p for p in published if product_has_tag(p, tag)]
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


def sort_recommended(items: list[RawProduct]) -> list[RawProduct]:
    """おすすめ順: 在庫・画像ありを優先し、日替わりの安定シャッフル"""
    import hashlib
    from datetime import date

    seed = date.today().isoformat()

    def sort_key(product: RawProduct) -> tuple[int, int, int]:
        in_stock = 1 if product.in_stock else 0
        has_image = 1 if product.image_url else 0
        tie = int(hashlib.md5(f"{seed}:{product.id}".encode()).hexdigest()[:8], 16)
        return (in_stock, has_image, tie)

    return sorted(items, key=sort_key, reverse=True)


def build_categories(items: list[RawProduct]) -> list[CategoryItem]:
    result: list[CategoryItem] = []
    for name in NEVERS_CATEGORIES:
        matching = [
            p for p in items if p.is_published and p.categories and name in p.categories
        ]
        if not matching:
            continue
        cover = next((p.image_url for p in matching if p.image_url), None)
        result.append(
            CategoryItem(
                slug=name,
                name=name,
                count=len(matching),
                image_url=cover,
            )
        )
    return result


def build_shops(items: list[RawProduct]) -> list[ShopItem]:
    """掲載商品からユニークなショップ一覧を構築"""
    buckets: dict[int, dict[str, object]] = {}
    for product in items:
        if not product.is_published:
            continue
        sid = product.shop_id
        if sid not in buckets:
            buckets[sid] = {
                "id": sid,
                "name": product.shop_name or f"Shop {sid}",
                "product_count": 0,
                "image_url": product.shop_logo_url,
            }
        entry = buckets[sid]
        entry["product_count"] = int(entry["product_count"]) + 1
        if product.shop_logo_url:
            entry["image_url"] = product.shop_logo_url
    ranked = sorted(buckets.values(), key=lambda v: (-int(v["product_count"]), int(v["id"])))
    return [ShopItem.model_validate(row) for row in ranked]


def build_tags(items: list[RawProduct], limit: int = 24) -> list[TagItem]:
    frequency: dict[str, int] = {}
    cover: dict[str, str | None] = {}
    display_names: dict[str, str] = {}

    for product in items:
        if not product.is_published or not product.tags:
            continue
        for name in parse_tag_names(product.tags):
            if not name or len(name) > 24:
                continue
            key = normalize_tag_key(name)
            frequency[key] = frequency.get(key, 0) + 1
            if key not in cover and product.image_url:
                cover[key] = product.image_url
            if key not in display_names:
                display_names[key] = name

    ranked = sorted(frequency.keys(), key=lambda k: (-frequency[k], display_names[k]))[:limit]
    return [
        TagItem(
            slug=display_names[key],
            name=f"#{display_names[key]}",
            image_url=cover.get(key),
        )
        for key in ranked
    ]
