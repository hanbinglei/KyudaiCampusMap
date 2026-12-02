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


def positions():
    global cached
    with lock:
        now = time.time()
        if now - cached[0] >= 20:
            feed = gtfs_realtime_pb2.FeedMessage()
            with urlopen(UPSTREAM, timeout=5) as response:
                feed.ParseFromString(response.read(4 * 1024 * 1024))
            data = []
            for entity in feed.entity:
                vehicle = entity.vehicle
                point = vehicle.position
                stamp = vehicle.timestamp or feed.header.timestamp
                if (not entity.HasField("vehicle") or vehicle.trip.trip_id not in trip_ids()
                        or not -10 <= now - stamp <= 120 or not vehicle.HasField("position")
                        or not (33.56 <= point.latitude <= 33.62 and 130.17 <= point.longitude <= 130.30)):
                    continue
                bearing = point.bearing if point.HasField("bearing") and math.isfinite(point.bearing) else None
                data.append(dict(tripId=vehicle.trip.trip_id, date=vehicle.trip.start_date,
                                 lat=point.latitude, lon=point.longitude, heading=bearing, stamp=stamp))
            cached = (now, data)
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
