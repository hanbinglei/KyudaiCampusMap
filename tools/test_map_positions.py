"""验证昭和巴士定位源的时效判定，使用合成报告。"""
import unittest
from unittest.mock import patch

import serve_map


class PositionFeedTests(unittest.TestCase):
    now = 1000

    def feed(self, header_stamp, vehicles=()):
        feed = serve_map.gtfs_realtime_pb2.FeedMessage()
        feed.header.gtfs_realtime_version = "2.0"
        feed.header.timestamp = header_stamp
        for trip, stamp in vehicles:
            entity = feed.entity.add(id=str(len(feed.entity)))
            vehicle = entity.vehicle
            vehicle.trip.trip_id = trip
            vehicle.position.latitude = 33.6
            vehicle.position.longitude = 130.22
            if stamp is not None:
                vehicle.timestamp = stamp
        return feed

    def rows(self, feed):
        with patch.object(serve_map, "trip_ids", return_value={"campus"}):
            return serve_map.position_rows(feed, self.now)

    def test_current_empty_feed_and_expired_empty_feed(self):
        self.assertEqual(self.rows(self.feed(1000)), [])
        with self.assertRaises(ValueError):
            self.rows(self.feed(879))

    def test_republished_stale_vehicle_batch(self):
        with self.assertRaises(ValueError):
            self.rows(self.feed(1000, [("campus", 879)]))

    def test_current_outside_vehicle_and_expired_campus_report(self):
        self.assertEqual(self.rows(self.feed(879, [("outside", 997), ("campus", 879)])), [])

    def test_vehicle_timestamp_and_header_fallback_at_boundary(self):
        rows = self.rows(self.feed(880, [("campus", None), ("campus", 998)]))
        self.assertEqual([row["stamp"] for row in rows], [880, 998])

    def test_future_or_deleted_reports_do_not_prove_freshness(self):
        feed = self.feed(879, [("campus", 1011), ("outside", 1000)])
        feed.entity[1].is_deleted = True
        with self.assertRaises(ValueError):
            self.rows(feed)


if __name__ == "__main__":
    unittest.main()
