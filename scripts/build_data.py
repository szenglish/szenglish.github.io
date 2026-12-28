"""把 content/ 裡的內容檔合併成網站讀取的 data/site.json，
並替每篇文章產生 news/<id>/ 分享頁，讓 LINE、Facebook 貼連結時有標題和預覽圖。

用法：python scripts/build_data.py
部署時 GitHub Actions 會自動執行，平常不用手動跑。
"""
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OUTPUT = ROOT / "data" / "site.json"
SHARE_DIR = ROOT / "news"
SITE_URL = "https://szenglish.github.io"
SITE_NAME = "樹人醫專應用英語科學會"
DEFAULT_SHARE_IMAGE = "assets/images/share.jpg"
EXCERPT_LENGTH = 90

# 部門的顯示順序與英文名稱。新增部門時，這裡和 admin/config.yml 都要加。
DEPARTMENTS = {
    "指導老師": "Supervisor",
    "正副會長": "President & Vice President",
    "執行長": "Chief Executive Officer",
    "顧問": "Consultant",
    "秘書處": "Secretary Department",
    "企劃部": "Planning Department",
    "廣宣部": "Advertising Department",
    "公關部": "PR Department",
    "財務部": "Finance Department",
    "器材部": "Equipment Department",
}


def load_entries(folder):
    entries = []
    for path in sorted((CONTENT / folder).glob("*.json")):
        try:
            entry = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as error:
            # 一個壞掉的檔案不該讓整個網站發布失敗。
            print(f"略過 {path.name}：{error}", file=sys.stderr)
            continue
        entry["id"] = path.stem
        entries.append(entry)
    return entries


def asset_path(value):
    """後台存的是 /assets/...，改成相對路徑，網站放在子路徑時才找得到。"""
    value = str(value or "").strip()
    return value[1:] if value.startswith("/assets/") else value


def body_paths(body):
    text = re.sub(r"(\]\(|src=\")/assets/", r"\1assets/", str(body or ""))
    # 編輯器可能留下沒有文字的小標題，顯示出來會是一段空白。
    return re.sub(r"^#{1,6}[ \t]*$\n?", "", text, flags=re.MULTILINE)


def photo_groups(photos):
    """照片組：幾張照片搭一段說明。"""
    groups = []
    for group in photos or []:
        images = [asset_path(image) for image in group.get("images") or []]
        if images:
            groups.append({"images": images, "caption": str(group.get("caption") or "").strip()})
    return groups


def excerpt_from(body):
    for block in re.split(r"\n\s*\n", str(body or "")):
        text = block.strip()
        if not text or text.startswith("#"):
            continue
        text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)
        text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
        text = re.sub(r"[*_`>]", "", text)
        text = re.sub(r"\s+", " ", text).strip()
        if text:
            return text[:EXCERPT_LENGTH] + ("…" if len(text) > EXCERPT_LENGTH else "")
    return ""


def build_news():
    news = []
    for entry in load_entries("news"):
        visibility = entry.get("visibility") or ("draft" if entry.get("published") is False else "public")
        if visibility == "draft":
            continue
        if not entry.get("title") or not entry.get("date"):
            print(f"略過新聞 {entry['id']}：缺少標題或日期", file=sys.stderr)
            continue
        body = body_paths(entry.get("body"))
        news.append({
            "id": entry["id"],
            "date": entry["date"],
            "title": entry["title"],
            "author": entry.get("author", ""),
            "excerpt": entry.get("excerpt") or excerpt_from(body),
            "body": body,
            "cover": asset_path(entry.get("cover")),
            "photos": photo_groups(entry.get("photos")),
            # 沒設定過的舊文章預設顯示照片編號。
            "photoNumbers": entry.get("photoNumbers") is not False,
            "sourceUrl": entry.get("sourceUrl", ""),
            "unlisted": visibility == "unlisted",
        })
    return sorted(news, key=lambda item: item["date"], reverse=True)


def build_events():
    events = []
    for entry in load_entries("events"):
        if not entry.get("title") or not entry.get("date"):
            print(f"略過活動 {entry['id']}：缺少名稱或日期", file=sys.stderr)
            continue
        events.append({
            "title": entry["title"],
            "date": entry["date"],
            "endDate": entry.get("endDate", ""),
            "place": entry.get("place", ""),
            "link": entry.get("link", ""),
            "report": str(entry.get("report") or "").strip(),
        })
    return events


def build_members():
    departments = list(DEPARTMENTS)
    members = []
    for entry in load_entries("members"):
        if not entry.get("name") or not entry.get("term"):
            print(f"略過幹部 {entry['id']}：缺少姓名或屆數", file=sys.stderr)
            continue
        dept = entry.get("dept", "")
        members.append({
            "id": entry["id"],
            "term": int(entry["term"]),
            "dept": dept,
            "deptEn": DEPARTMENTS.get(dept, ""),
            "name": entry["name"],
            "title": entry.get("title", ""),
            "order": entry.get("order", 1),
            "history": [line.strip() for line in str(entry.get("history", "")).splitlines() if line.strip()],
            "photo": asset_path(entry.get("photo")),
        })
    members.sort(key=lambda m: (
        -m["term"],
        departments.index(m["dept"]) if m["dept"] in departments else len(departments),
        m["order"],
    ))
    return members


def build_documents():
    categories = ["法規", "會議紀錄", "財務報表", "器材部", "表單下載", "其他"]
    documents = []
    for entry in load_entries("documents"):
        if not entry.get("title") or not entry.get("file"):
            print(f"略過文件 {entry['id']}：缺少名稱或檔案", file=sys.stderr)
            continue
        documents.append({
            "category": entry.get("category", "其他"),
            "name": entry["title"],
            "url": asset_path(entry["file"]),
            "order": entry.get("order", 1),
        })
    documents.sort(key=lambda d: (
        categories.index(d["category"]) if d["category"] in categories else len(categories),
        d["order"],
        d["name"],
    ))
    return documents


def share_image(item, folder):
    """把封面裁成 1200×630 的 JPG（LINE 和 Facebook 預覽圖的標準比例）。
    沒有安裝 Pillow 或封面讀不到時，改用網站預設分享圖。"""
    cover = ROOT / item["cover"] if item["cover"] and not item["cover"].startswith("http") else None
    if cover and cover.is_file():
        try:
            from PIL import Image, ImageOps
            with Image.open(cover) as image:
                image = ImageOps.fit(image.convert("RGB"), (1200, 630), Image.LANCZOS, centering=(0.5, 0.4))
                image.save(folder / "share.jpg", "JPEG", quality=82, optimize=True, progressive=True)
            return f"news/{item['id']}/share.jpg"
        except ImportError:
            pass
        except OSError as error:
            print(f"分享圖產生失敗 {item['id']}：{error}", file=sys.stderr)
    return DEFAULT_SHARE_IMAGE


def share_tags(title, description, url, image, extra=""):
    attr = lambda value: html.escape(value, quote=True)
    return (
        f'  <meta name="description" content="{attr(description)}">\n'
        f'  <link rel="canonical" href="{attr(url)}">\n'
        f'  <meta property="og:site_name" content="{SITE_NAME}">\n'
        f'  <meta property="og:locale" content="zh_TW">\n'
        f'  <meta property="og:type" content="article">\n'
        f'  <meta property="og:title" content="{attr(title)}">\n'
        f'  <meta property="og:description" content="{attr(description)}">\n'
        f'  <meta property="og:url" content="{attr(url)}">\n'
        f'  <meta property="og:image" content="{attr(SITE_URL + "/" + image)}">\n'
        f'  <meta property="og:image:width" content="1200">\n'
        f'  <meta property="og:image:height" content="630">\n'
        f'  <meta name="twitter:card" content="summary_large_image">\n'
        + extra
    )


def instagram_link(value):
    """後台可以填 @帳號、帳號或完整網址，統一成網址和顯示用的 @帳號。"""
    value = str(value or "").strip()
    if not value:
        return None
    match = re.search(r"instagram\.com/([A-Za-z0-9._]+)", value)
    handle = match.group(1) if match else value.lstrip("@").strip("/")
    if not re.fullmatch(r"[A-Za-z0-9._]{1,30}", handle):
        print(f"聖誕市集：看不懂的 IG 帳號「{value}」，已略過", file=sys.stderr)
        return None
    return {"url": f"https://www.instagram.com/{handle}/", "handle": "@" + handle}


def image_link(value):
    """攤位照片：Google 雲端硬碟的分享連結不能直接當圖片顯示，轉成圖片網址。
    檔案要設成「知道連結的任何人都能查看」才看得到。"""
    value = str(value or "").strip()
    match = re.search(r"drive\.google\.com/(?:file/d/|open\?id=|uc\?(?:export=\w+&)?id=)([A-Za-z0-9_-]{10,})", value)
    if match:
        return f"https://drive.google.com/thumbnail?id={match.group(1)}&sz=w1200"
    return asset_path(value)


def spot_number(value):
    """配置圖位置：正整數才算，其他當作沒填。"""
    try:
        number = int(value)
    except (TypeError, ValueError):
        return None
    return number if number > 0 else None


def build_christmas():
    """聖誕市集專頁（christmas.html）的內容，後台「聖誕市集」只有這一份。"""
    path = CONTENT / "christmas.json"
    try:
        entry = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        print(f"略過聖誕市集：{error}", file=sys.stderr)
        return None

    def text(value):
        return str(value or "").strip()

    challenge = entry.get("challenge") or {}
    return {
        "title": text(entry.get("title")),
        "tagline": text(entry.get("tagline")),
        "subtitle": text(entry.get("subtitle")),
        "date": text(entry.get("date")),
        "startTime": text(entry.get("startTime")),
        "endTime": text(entry.get("endTime")),
        "place": text(entry.get("place")),
        "mapUrl": text(entry.get("mapUrl")),
        "cover": asset_path(entry.get("cover")),
        "intro": text(entry.get("intro")),
        "schedule": [
            {"time": text(item.get("time")), "title": text(item.get("title")), "desc": text(item.get("desc"))}
            for item in entry.get("schedule") or [] if text(item.get("title"))
        ],
        "booths": [
            {
                "name": text(item.get("name")),
                "group": text(item.get("group")) or "市集攤商",
                "host": text(item.get("host")),
                "image": image_link(item.get("image")),
                "instagram": instagram_link(item.get("instagram")),
                "spot": spot_number(item.get("spot")),
                "truck": item.get("truck") is True,
                "desc": text(item.get("desc")),
                "menu": [line.strip() for line in text(item.get("menu")).splitlines() if line.strip()],
            }
            for item in entry.get("booths") or [] if text(item.get("name"))
        ],
        "challenge": {
            "intro": text(challenge.get("intro")),
            "stations": [
                {"name": text(item.get("name")), "task": text(item.get("task"))}
                for item in challenge.get("stations") or [] if text(item.get("name"))
            ],
            "prize": text(challenge.get("prize")),
        },
        "memories": [
            {
                "year": text(item.get("year")),
                "title": text(item.get("title")),
                "summary": text(item.get("summary")),
                "photos": [asset_path(image) for image in item.get("photos") or [] if text(image)],
                "link": text(item.get("link")),
            }
            for item in entry.get("memories") or [] if item.get("photos")
        ],
    }


def build_share_pages(news):
    """每篇文章一個 news/<id>/index.html：內容和 article.html 相同，
    只是 <head> 先寫好標題、摘要和預覽圖，社群網站的爬蟲不用執行 JavaScript 就讀得到。"""
    template = (ROOT / "article.html").read_text(encoding="utf-8")
    if SHARE_DIR.exists():
        shutil.rmtree(SHARE_DIR)
    for item in news:
        folder = SHARE_DIR / item["id"]
        folder.mkdir(parents=True)
        url = f"{SITE_URL}/news/{item['id']}/"
        title = f"{item['title']}｜應用英語科學會"  # 和其他頁面的分頁標題格式一致
        robots = '  <meta name="robots" content="noindex">\n' if item["unlisted"] else ""
        tags = share_tags(item["title"], item["excerpt"] or SITE_NAME, url, share_image(item, folder), robots)
        page = template.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="/">', 1)
        page = re.sub(r"<title>.*?</title>\n", lambda m: f"<title>{html.escape(title)}</title>\n" + tags, page, count=1)
        (folder / "index.html").write_text(page, encoding="utf-8")
    return len(news)


def build_info():
    """頁尾的版本號：1.<部署次數>.0.<台灣日期>.<時間>，加上分支與 commit。
    在 GitHub Actions 以外執行（本機預覽）時標成 local。"""
    import os
    from datetime import datetime, timedelta, timezone
    now = datetime.now(timezone(timedelta(hours=8)))
    run = os.environ.get("GITHUB_RUN_NUMBER", "0")
    sha = os.environ.get("GITHUB_SHA", "")
    return {
        "version": f"1.{run}.0.{now:%Y%m%d}.{now:%H%M%S}",
        "branch": os.environ.get("GITHUB_REF_NAME", "local"),
        "commit": sha[:8],
    }


def main():
    site = {
        "news": build_news(),
        "events": build_events(),
        "members": build_members(),
        "documents": build_documents(),
        "christmas": build_christmas(),
        "build": build_info(),
    }
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(site, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    counts = "、".join(f"{key} {len(value)} 筆" for key, value in site.items() if isinstance(value, list))
    print(f"已產生 {OUTPUT.relative_to(ROOT)}：{counts}")
    print(f"已產生 {build_share_pages(site['news'])} 個文章分享頁")


if __name__ == "__main__":
    main()
