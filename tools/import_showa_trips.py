"""从佐賀県バスのオープンデータ GTFS ZIP 提取昭和巴士的九州大学线路。"""
import argparse
import csv
import io
import json
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
LINES = {"九州大学線", "九州大学線（糸島）"}
WEEK = "sunday monday tuesday wednesday thursday friday saturday".split()


def seconds(value):
    h, m, s = map(int, value.split(":"))
    return 3600 * h + 60 * m + s


def extract(archive):
    def rows(name):
        with archive.open(name + ".txt") as raw:
            yield from csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig"))

    routes = {r["route_id"]: r["route_long_name"] for r in rows("routes")
              if r["route_long_name"] in LINES and r["agency_id"] == "9300001007204"}
    if set(routes.values()) != LINES:
        raise ValueError("未找到两条昭和巴士九大线路，请核对运营方和线路名称")
    trips = {t["trip_id"]: t for t in rows("trips") if t["route_id"] in routes}
    shapes = {t["shape_id"]: [] for t in trips.values()}
    for r in rows("shapes"):
        if r["shape_id"] in shapes:
            shapes[r["shape_id"]].append((int(r["shape_pt_sequence"]), float(r["shape_pt_lon"]), float(r["shape_pt_lat"])))
    shapes = {key: [[x, y] for _, x, y in sorted(points)] for key, points in shapes.items()}
    stops = {r["stop_id"]: (float(r["stop_lon"]), float(r["stop_lat"])) for r in rows("stops")}
    times = defaultdict(list)
    for r in rows("stop_times"):
        if r["trip_id"] in trips:
            times[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"],
                                        seconds(r["arrival_time"]), seconds(r["departure_time"])))
    # 站台偏离车道时投到最近线段；重复经过同一路口时保持单调站序。
    patterns = {}
    records = []
    for key, trip in trips.items():
        table = sorted(times[key])
        shape = trip["shape_id"]
        pattern = (shape, tuple(row[1] for row in table))
        if pattern not in patterns:
            points = shapes[shape]
            places = []
            start = 0
            for stop in pattern[1]:
                x, y = stops[stop]
                best = None
                for i in range(int(start), len(points)-1):
                    a, b = points[i:i+2]
                    dx, dy = (b[0]-a[0])*.833, b[1]-a[1]
                    sx, sy = (x-a[0])*.833, y-a[1]
                    den = dx*dx + dy*dy
                    f = max(0, start-i, min(1, (sx*dx+sy*dy)/den if den else 0))
                    candidate = ((sx-f*dx)**2+(sy-f*dy)**2, i+f)
                    if best is None or candidate < best:
                        best = candidate
                start = best[1] if best else len(points)-1
                places.append(round(start, 5))
            patterns[pattern] = (len(patterns), shape, places)
        records.append([key, trip["service_id"], patterns[pattern][0], routes[trip["route_id"]],
                        trip["trip_headsign"], [v for row in table for v in row[2:]]])
    services = {t["service_id"] for t in trips.values()}
    calendars = {r["service_id"]: [r["start_date"], r["end_date"], "".join(r[d] for d in WEEK)]
                 for r in rows("calendar") if r["service_id"] in services}
    exceptions = defaultdict(dict)
    for r in rows("calendar_dates"):
        if r["service_id"] in services:
            exceptions[r["service_id"]][r["date"]] = int(r["exception_type"])
    info = next(rows("feed_info"))
    return dict(version=info["feed_version"], start=info["feed_start_date"], end=info["feed_end_date"], shapes=shapes,
                patterns=[[s, p] for _, s, p in patterns.values()], calendars=calendars,
                exceptions=exceptions, trips=records)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    args = parser.parse_args()
    with ZipFile(args.zip) as archive:
        result = extract(archive)
    (ROOT / "data/showa-trips.json").write_text(json.dumps(result, ensure_ascii=False,
        separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(result["trips"]), "trips,", len(result["shapes"]), "shapes")
