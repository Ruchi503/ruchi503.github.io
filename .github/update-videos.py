"""Saves the newest videos from the ArtSense YouTube channel in videos.json."""
import datetime, json, re, time, urllib.request
import xml.etree.ElementTree as ET

# YouTube keeps its own lists: "UULF" plus the channel's ID holds full videos, "UUSH" holds Shorts.
FEED = "https://www.youtube.com/feeds/videos.xml?playlist_id={}Kkry8XhQsgDyUPTx8WExNA"
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}


def tidy(title):
    title = re.sub(r"\s*[|♥]\s*(ArtSense|Drawmas)\s*$", "", title.strip())
    return re.sub(r"\s+", " ", title)


def read(kind):
    for wait in (0, 10, 30, 60):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(FEED.format(kind), timeout=30) as reply:
                return ET.fromstring(reply.read())
        except Exception as problem:
            print("YouTube didn't answer:", problem)
    return None


def newest(kind, page, many):
    feed = read(kind)
    return [
        {
            "link": page + e.findtext("yt:videoId", namespaces=NS),
            "title": tidy(e.findtext("a:title", namespaces=NS)),
        }
        for e in (feed.findall("a:entry", NS) if feed is not None else [])
    ][:many]


with open("videos.json", encoding="utf-8") as f:
    old = json.load(f)

# If YouTube doesn't answer, the website keeps the list it already has.
# The month changes the file at least once a month, so GitHub keeps this helper running.
data = {
    "month": datetime.date.today().strftime("%Y-%m"),
    "videos": newest("UULF", "https://www.youtube.com/watch?v=", 9) or old.get("videos", []),
    "shorts": newest("UUSH", "https://www.youtube.com/shorts/", 8) or old.get("shorts", []),
}
with open("videos.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(len(data["videos"]), "videos,", len(data["shorts"]), "Shorts")
