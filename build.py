"""Builds index.html from the data files.

1. Puts data/ads.json, data/notes.json and data/creators.json into the page.
2. Writes the default view (summary, ad grid, creators table) as plain HTML,
   so the page reads fine even where scripts do not run (previews, snapshots).
   app.js then takes over and adds filters, ad details and notes.

Run after any change to the data files:  python3 build.py
"""
import html
import json
import re
import unicodedata
from datetime import date
from pathlib import Path

ROOT = Path(__file__).parent
ads_doc = json.loads((ROOT / "data" / "ads.json").read_text())
notes_doc = json.loads((ROOT / "data" / "notes.json").read_text())
creators_path = ROOT / "data" / "creators.json"
creators_doc = json.loads(creators_path.read_text()) if creators_path.exists() else {"creators": {}}

ADS = ads_doc["ads"]
SNAP = date.fromisoformat(ads_doc["snapshot_date"])
NOTES = notes_doc.get("notes", [])
TYPE = {"creator": "Creator", "brand": "Brand", "sub-brand": "Sub-brand", "partner": "Partner", "unknown": "Other"}
# Same as RETRY in app.js: one retry for a missing image, then the placeholder shows.
RETRY = "if(!this.dataset.r){this.dataset.r=1;this.src+='?r'}else{this.remove()}"
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def esc(s):
    return html.escape("" if s is None else str(s), quote=True)


def fmt_date(iso):
    d = date.fromisoformat(iso)
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def days_live(iso):
    return max(0, (SNAP - date.fromisoformat(iso)).days)


def live_text(d):
    return "Started today" if d == 0 else f'{d} {"day" if d == 1 else "days"} live'


def slug(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def media_text(a):
    if a["media"] == "video":
        return "Video" + (" " + a["video_length"] if a.get("video_length") else "")
    return "Image"


def name_of(a):
    return a["partner"] if a["partner_type"] == "creator" else a["advertiser"]


notes_count = {}
for n in NOTES:
    notes_count[n["library_id"]] = notes_count.get(n["library_id"], 0) + 1


def card_html(a):
    video = a["media"] == "video"
    n = notes_count.get(a["library_id"], 0)
    return (
        f'<article class="card" data-id="{esc(a["library_id"])}" tabindex="0">'
        '<div class="cthumb">'
        f'<span class="ph"><b>{"▶" if video else "▢"}</b>{esc(media_text(a))}</span>'
        f'<img src="data/thumbs/{esc(a["library_id"])}.jpg" alt="" loading="lazy" onerror="{RETRY}">'
        f'<span class="cbadge {esc(a["partner_type"])}">{esc(TYPE.get(a["partner_type"], a["partner_type"]))}</span>'
        + (f'<span class="len">{esc(a["video_length"])}</span>' if video and a.get("video_length") else "")
        + (f'<span class="nbadge">{n} {"note" if n == 1 else "notes"}</span>' if n else "")
        + "</div>"
        f'<div class="cname">{esc(name_of(a))}</div>'
        f'<div class="cmeta">{fmt_date(a["started"])} · {"Video" if video else "Image"}</div>'
        f'<div class="cmeta">{live_text(days_live(a["started"]))} · #{a["rank"]}</div>'
        "</article>"
    )


# summary tiles
creator_ads = [a for a in ADS if a["partner_type"] == "creator"]
creator_names = list(dict.fromkeys(a["partner"] for a in creator_ads))
video_n = sum(a["media"] == "video" for a in ADS)
tiles = [
    (len(ADS), "Active ads", "United States"),
    (len(creator_ads), "Creator ads", f"from {len(creator_names)} creators"),
    (f"{round(video_n / len(ADS) * 100)}%", "Video", f"{video_n} of {len(ADS)} ads"),
    (sum(days_live(a["started"]) <= 7 for a in ADS), "Started in the last 7 days", f"before {fmt_date(SNAP.isoformat())}"),
]
tiles_html = "".join(f'<div class="tile"><div class="num">{esc(n)}</div><div class="label">{esc(l)}</div><div class="sub">{esc(s)}</div></div>' for n, l, s in tiles)

# type chips
counts = {"all": len(ADS)}
for a in ADS:
    counts[a["partner_type"]] = counts.get(a["partner_type"], 0) + 1
types_html = "".join(
    f'<button class="chip" data-type="{k}" aria-pressed="{"true" if k == "all" else "false"}">{label} <span>{counts[k]}</span></button>'
    for k, label in [("all", "All"), ("creator", "Creator"), ("brand", "Brand"), ("sub-brand", "Sub-brand")] if counts.get(k)
)

# creators table
rows = []
for name in creator_names:
    lst = [a for a in creator_ads if a["partner"] == name]
    s = slug(name)
    rows.append({
        "name": name, "ads": len(lst),
        "video": sum(a["media"] == "video" for a in lst), "image": sum(a["media"] == "image" for a in lst),
        "best": min(a["rank"] for a in lst), "first": min(a["started"] for a in lst),
        "own": sum(s in a["landing_page"] for a in lst),
        "notes": sum(notes_count.get(a["library_id"], 0) for a in lst),
    })
rows.sort(key=lambda c: (-c["ads"], c["best"]))
creators_html = "".join(
    f'<tr data-creator="{esc(c["name"])}" tabindex="0"><td>{esc(c["name"])}</td>'
    f'<td class="num">{c["ads"]}</td><td class="num">{c["video"]}</td><td class="num">{c["image"]}</td>'
    f'<td class="num">#{c["best"]}</td><td>{fmt_date(c["first"])}</td><td class="num">{days_live(c["first"])} days</td>'
    "<td>" + (f'<span class="yes">Yes, {c["own"]} of {c["ads"]} ads</span>' if c["own"] else '<span style="color:var(--text-3)">No</span>') + "</td>"
    f'<td class="num">{c["notes"]}</td></tr>'
    for c in rows
)

static = {
    "source": esc(f"Source: Meta Ad Library, United States, active ads only. Snapshot: {fmt_date(SNAP.isoformat())}. Brand: Grüns (concept, not affiliated)."),
    "tiles": tiles_html,
    "types": types_html,
    "count": f"Showing {len(ADS)} of {len(ADS)} ads",
    "grid": "".join(card_html(a) for a in sorted(ADS, key=lambda a: a["rank"])),
    "creators": creators_html,
    "footer": ("Concept project built on public data. Not affiliated with Grüns or the creators shown. Ad text is cut at about 260 characters. "
               "The Ad Library shows only ads that are running now, so this is one moment in time. "
               "Ad images are not stored in this repo; open an ad in the Ad Library to see it."),
}

page = ROOT / "index.html"
out = page.read_text()
for key, value in static.items():
    pat = re.compile(r"(<!--S:" + key + r"-->).*?(<!--/S-->)", re.S)
    if not pat.search(out):
        raise SystemExit(f"index.html: marker S:{key} not found")
    out = pat.sub(lambda m: m.group(1) + value + m.group(2), out, count=1)

payload = json.dumps({"ads": ads_doc, "notes": notes_doc, "creators": creators_doc}, ensure_ascii=False).replace("</", "<\\/")
data_pat = re.compile(r'(<script id="panel-data" type="application/json">)(.*?)(</script>)', re.S)
if not data_pat.search(out):
    raise SystemExit("index.html: panel-data block not found")
out = data_pat.sub(lambda m: m.group(1) + payload + m.group(3), out, count=1)

page.write_text(out)
print(f"index.html updated: {len(ADS)} ads, {len(NOTES)} notes, {len(rows)} creators")
