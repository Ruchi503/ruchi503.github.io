"""Saves the newest videos from the ArtSense YouTube channel in videos.json."""
import datetime, json, re, time, urllib.request
import xml.etree.ElementTree as ET

# "UULF" plus the channel's ID is YouTube's own list of full videos, without Shorts.
FEED = "https://www.youtube.com/feeds/videos.xml?playlist_id=UULFKkry8XhQsgDyUPTx8WExNA"
NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}


def tidy(title):
    title = re.sub(r"\s*[|♥]\s*(ArtSense|Drawmas)\s*$", "", title.strip())
    return re.sub(r"\s+", " ", title)


def read():
    for wait in (0, 10, 30, 60):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(FEED, timeout=30) as reply:
                return ET.fromstring(reply.read())
        except Exception as problem:
            print("YouTube didn't answer:", problem)
    return None


feed = read()
videos = [
    {
        "link": "https://www.youtube.com/watch?v=" + e.findtext("yt:videoId", namespaces=NS),
        "title": tidy(e.findtext("a:title", namespaces=NS)),
    }
    for e in (feed.findall("a:entry", NS) if feed is not None else [])
][:9]

if videos:
    # The month changes the file at least once a month, so GitHub keeps this helper running.
    data = {"month": datetime.date.today().strftime("%Y-%m"), "videos": videos}
    with open("videos.json", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("Newest:", videos[0]["title"])
else:
    print("Nothing new to save. The website keeps the list it has.")
