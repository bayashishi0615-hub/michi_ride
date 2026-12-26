"""Local, deterministic substitutes for map services. Use the real bundled Leaflet."""
from io import BytesIO
from math import cos, hypot, radians
from pathlib import Path
from urllib.parse import unquote, urlsplit

from PIL import Image

SITE = "https://localhost/michi_ride/"
HTML = Path(__file__).resolve().parents[1] / "index.html"


def tile(rgb):
    buf = BytesIO()
    Image.new("RGB", (256, 256), rgb).save(buf, format="PNG")
    return buf.getvalue()


MAP = tile((222, 235, 212))
DEM = tile((0, 4, 176))  # 1200 cm
PHOTO = tile((119, 133, 104))
CORS = {"Access-Control-Allow-Origin": "*"}


class MapFixture:
    """Intercept every HTTP request. Only the map, elevation and route are required."""

    def __init__(self, page):
        self.page = page
        self.requests = []
        self.unexpected = []
        self.routes = []
        self.tiles_ok = self.routes_ok = self.elevation_ok = True
        page.route("**/*", self.handle)

    def handle(self, route):
        url = route.request.url
        if url.split("?")[0] == SITE:
            return route.fulfill(path=HTML, content_type="text/html;charset=utf-8")
        self.requests.append(url)
        host, path = urlsplit(url).hostname, urlsplit(url).path

        def png(data):
            return route.fulfill(body=data, content_type="image/png", headers=CORS)

        if host == "cyberjapandata.gsi.go.jp":
            if path.startswith("/xyz/std/"):
                return png(MAP) if self.tiles_ok else route.abort()
            if path.startswith("/xyz/dem_png/"):
                return png(DEM) if self.elevation_ok else route.abort()
            if path.startswith("/xyz/seamlessphoto/"):
                return png(PHOTO)
            if path.startswith("/xyz/optimal_bvmap-v1/"):
                return route.abort()
        if host in ("mreversegeocoder.gsi.go.jp", "overpass.private.coffee", "overpass-api.de"):
            return route.abort()
        if host == "routing.openstreetmap.de":
            coords = [list(map(float, p.split(","))) for p in unquote(path.split("/")[-1]).split(";")]
            self.routes.append(coords)
            if not self.routes_ok:
                return route.abort()
            distance = sum(111320 * hypot((b[0]-a[0])*cos(radians(a[1])), b[1]-a[1])
                           for a, b in zip(coords, coords[1:]))
            data = {"distance": distance, "geometry": {"type": "LineString", "coordinates": coords}}
            return route.fulfill(json={"code": "Ok", "routes": [data]}, headers=CORS)
        self.unexpected.append(url)
        return route.abort()

    def ready(self):
        page = self.page
        page.wait_for_selector("#boot", state="hidden")
        page.wait_for_selector("#mapv #leaf img.leaflet-tile-loaded")
        assert page.is_hidden("#mapClose") and page.is_hidden("#ride")
        assert page.locator("#saved button").count() == 0
        assert page.is_disabled("#mg")
        assert not any("/dem_png/" in url for url in self.requests)
        assert not self.routes and not self.unexpected, self.unexpected

    def select(self):
        """Use two real taps, so invisible overlays or stale Leaflet dimensions fail the test."""
        page = self.page
        box = page.locator("#leaf").bounding_box()
        assert box and box["height"] > 80
        for fx, fy in ((0.29, 0.52), (0.73, 0.57)):
            page.touchscreen.tap(box["x"] + box["width"]*fx, box["y"] + box["height"]*fy)
            assert page.is_disabled("#mg")


def open_gpx(page):
    track = b"""<gpx version="1.1"><trk><name>Offline GPX</name><trkseg>
      <trkpt lat="35.00" lon="138.00"><ele>12</ele></trkpt>
      <trkpt lat="35.00" lon="138.01"><ele>12</ele></trkpt>
      </trkseg></trk></gpx>"""
    with page.expect_file_chooser() as fc:
        page.locator("#gpx").click()
    fc.value.set_files({"name": "test.gpx", "mimeType": "application/gpx+xml", "buffer": track})
    page.wait_for_function("document.querySelector('#cname').textContent === 'Offline GPX'")
    page.wait_for_selector("#ride:enabled")
    assert "Offline GPX" in page.inner_text("#cname")
