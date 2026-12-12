"""用同源接口显示昭和巴士定位。依赖 gtfs-realtime-bindings。"""
import json
import math
import time
from functools import lru_cache
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.request import urlopen
from google.transit import gtfs_realtime_pb2

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = "https://s3.ap-northeast-1.amazonaws.com/opendata.sagabus.info/vehicle.pb"
lock = Lock()
cached = (0, [])


@lru_cache(maxsize=1)
def trip_ids():
    with (ROOT / "data/showa-trips.json").open(encoding="utf-8") as file:
        return {t[0] for t in json.load(file)["trips"]}


def position_rows(feed, now):
    data = []
    has_positions = False
    has_recent_position = False
    for entity in feed.entity:
        vehicle = entity.vehicle
        if entity.is_deleted or not vehicle.HasField("position"):
            continue
        has_positions = True
        stamp = vehicle.timestamp or feed.header.timestamp
        if not -10 <= now - stamp <= 120:
            continue
        has_recent_position = True
        point = vehicle.position
        if (vehicle.trip.trip_id not in trip_ids()
                or not (33.56 <= point.latitude <= 33.62 and 130.17 <= point.longitude <= 130.30)):
            continue
        bearing = point.bearing if point.HasField("bearing") and math.isfinite(point.bearing) else None
        data.append(dict(tripId=vehicle.trip.trip_id, date=vehicle.trip.start_date,
                         lat=point.latitude, lon=point.longitude, heading=bearing, stamp=stamp))

    # 空批次按发布时间判断。有车辆时按报告本身判断，校区外的有效报告同样可证明上游正常。
    fresh = has_recent_position if has_positions else -10 <= now - feed.header.timestamp <= 120
    if not fresh:
        raise ValueError("Stale Showa vehicle feed")
    return data


def positions():
    global cached
    with lock:
        now = time.time()
        if now - cached[0] >= 20:
            feed = gtfs_realtime_pb2.FeedMessage()
            with urlopen(UPSTREAM, timeout=5) as response:
                feed.ParseFromString(response.read(4 * 1024 * 1024))
            cached = (now, position_rows(feed, time.time()))
        return cached[1]


class MapHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/showa-positions":
            try:
                body = json.dumps(positions(), allow_nan=False).encode()
            except Exception:
                self.send_error(503, "Vehicle positions unavailable")
                return
            self.reply(body, "application/json")
        elif path in ("/", "/index.html"):
            page = (ROOT / "index.html").read_bytes().replace(b'<script src="showa-fleet.js">',
                b'<meta name="showa-position-feed" content="./api/showa-positions"><script src="showa-fleet.js">')
            self.reply(page, "text/html; charset=utf-8")
        else:
            super().do_GET()

    def reply(self, body, mime):
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8123), MapHandler).serve_forever()
