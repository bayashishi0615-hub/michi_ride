"""Exercise opposite-side goals in the built map, with only local fixtures."""
import os
from math import cos, hypot, radians
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import sync_playwright

from map_fixture import CORS, SITE, MapFixture


def metres(a, b):
    return 111195 * hypot((b[0] - a[0]) * cos(radians(a[1])), b[1] - a[1])


class FinishFixture(MapFixture):
    def handle(self, route):
        url = urlsplit(route.request.url)
        if url.hostname != "routing.openstreetmap.de":
            return super().handle(route)
        a, b = [list(map(float, p.split(","))) for p in unquote(url.path.split("/")[-1]).split(";")]
        query = parse_qs(url.query)
        self.routes.append((a, b, query))
        if "bearings" in query:
            if self.case == "unavailable":
                return route.abort()
            points = [a, [b[0], a[1]]]
        elif self.case == "reverse":
            points = [a, b]
        else:
            # Eastbound at the start, westbound on arrival. In the second
            # scenario a block diversion prevents passing the goal directly.
            turn = b[0] + .0008
            if self.case == "pass":
                points = [a, [turn, a[1]], [turn, b[1]], b]
            else:
                north = b[1] + .00065
                points = [a, [a[0], north], [turn, north], [turn, b[1]], b]
            self.original = sum(metres(p, q) for p, q in zip(points, points[1:]))
        data = {"distance": sum(metres(p, q) for p, q in zip(points, points[1:])),
                "geometry": {"type": "LineString", "coordinates": points}}
        return route.fulfill(json={"code": "Ok", "routes": [data],
                                   "waypoints": [{"name": "駅前通り"}] * 2}, headers=CORS)


def check(page, service, case):
    service.case = case
    service.routes.clear()
    box = page.locator("#leaf").bounding_box()
    x = round(box["x"] + box["width"] / 2)
    y = round(box["y"] + box["height"] / 2)
    # At zoom 17 the north lane is roughly 14 metres above the south lane.
    page.touchscreen.tap(x - 120, y - 14)
    page.touchscreen.tap(x + 120, y)
    page.wait_for_selector("#mg:enabled")
    assert len(service.routes) == (1 if case == "pass" else 2), service.routes
    start, target, query = service.routes[0]
    assert "bearings" not in query and "radiuses" not in query
    if case != "pass":
        a, b, query = service.routes[1]
        assert (a, b) == (start, target)
        assert query["bearings"] == [";90,38"] and query["radiuses"] == [";32"], query

    adjusted = case != "unavailable"
    finish = [target[0], start[1]] if adjusted else target
    expected = metres(start, finish) if adjusted else service.original
    displayed = page.inner_text("#mi")
    assert abs(float(displayed.split()[0]) - expected) <= 1, (case, displayed, expected)
    assert ("折り返さず" in page.inner_text("#mapDetail")) == adjusted
    # Read the actual Leaflet marker, not just the distance in the panel.
    goal = page.locator("#leaf .leaflet-marker-icon[title='ゴール']").bounding_box()
    assert abs(goal["x"] + goal["width"] / 2 - (x + 120)) <= 1, goal
    assert abs(goal["y"] + goal["height"] / 2 - (y - 14 if adjusted else y)) <= 1, goal
    if adjusted:
        # Reversing must use the moved coordinate, not the original tap.
        service.case = "reverse"
        page.locator("#mr").click()
        page.wait_for_selector("#mg:enabled")
        assert service.routes[-1][:2] == (finish, start), service.routes
    page.locator("#clearPath").click()
    print("PASS", case, displayed)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    try:
        page = browser.new_page(viewport={"width": 900, "height": 550}, has_touch=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        fixture = FinishFixture(page)
        page.goto(SITE + "?light=1#map=17/35/138", wait_until="domcontentloaded", timeout=60000)
        fixture.ready()
        for scenario in ("pass", "alternate", "unavailable"):
            check(page, fixture, scenario)
        assert not errors and not fixture.unexpected, (errors, fixture.unexpected)
    finally:
        browser.close()
