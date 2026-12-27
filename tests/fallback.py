"""No live services. Exercise map and routing retries on a landscape phone."""
import os
from playwright.sync_api import sync_playwright
from map_fixture import MapFixture, SITE

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = b.new_page(viewport={"width": 760, "height": 375}, has_touch=True)
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    service = MapFixture(page)
    service.tiles_ok = False
    page.goto(SITE+"?light=1#map=14/26.6876/128.0173")
    page.wait_for_selector("#retryMap")
    assert page.is_hidden("#ride") and page.is_disabled("#mg")
    assert not page.locator("#saved button").count()
    page.locator("#mapHelp").click()
    assert page.is_checked("#allowMap")
    page.locator("#policy summary").click()
    assert "GPX" in page.inner_text("#policy")
    page.locator("#aboutClose").click()

    service.tiles_ok = True
    page.locator("#retryMap").click()
    service.ready()
    # Opening history before any course has been prepared must return to the map.
    page.locator("#mapHistory").click()
    page.locator("#histv .x").click()
    page.wait_for_selector("#mapv")
    assert page.is_hidden("#ride")
    service.routes_ok = False
    service.select()
    page.wait_for_selector("#retryRoute")
    assert page.is_disabled("#mg") and page.is_hidden("#ride")
    assert len(service.routes) == 1
    selected = service.routes[0]
    assert all(abs(lon-128.0173)<.02 and abs(lat-26.6876)<.02 for lon,lat in selected)
    service.routes_ok = True
    page.locator("#retryRoute").click()
    page.wait_for_selector("#mg:enabled")
    assert service.routes[-1] == selected
    page.locator("#mr").click()
    page.wait_for_selector("#mg:enabled")
    assert service.routes[-1] == selected[::-1]
    page.locator("#mu").click()
    assert page.is_disabled("#mg") and page.is_hidden("#retryRoute")

    # The map must remain usable after a DEM outage. A failed attempt must not
    # save an unrideable course or substitute a different route.
    box = page.locator("#leaf").bounding_box()
    page.touchscreen.tap(box["x"] + box["width"]*.25, box["y"] + box["height"]*.45)
    page.wait_for_selector("#mg:enabled")
    service.elevation_ok = False
    page.locator("#mg").click()
    page.wait_for_selector("#dlg")
    assert any("/dem_png/" in url for url in service.requests)
    assert page.is_hidden("#ride") and page.is_hidden("#mapClose")
    assert not page.locator("#saved button").count()
    page.locator("#db button").first.click()
    page.wait_for_selector("#mapv #mg:enabled")
    assert page.locator("#leaf .leaflet-marker-icon").count() == 2
    assert not errors and not service.unexpected, (errors, service.unexpected)
    print("PASS: light mode, tile/route retries, privacy, reverse, undo and DEM failure recovery")
    b.close()
