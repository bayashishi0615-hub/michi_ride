"""Exercise the built HTML with no web requests or physical equipment."""
import os
from map_fixture import MapFixture, SITE
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 failures=[]; service=MapFixture(page)
 page.on('pageerror', lambda e:(print('ERROR',str(e)[:240],e.stack[:320]),failures.append(str(e))))
 def on_console(msg):
  # Aborting optional services is intentional. Do not hide rendering errors.
  if msg.type=='error' and 'net::ERR_FAILED' in msg.text:return
  if msg.type=='error' or '沿道描画' in msg.text:
   failures.append(msg.text[:160]);print(msg.type,msg.text[:170])
 page.on('console',on_console)
 page.goto(SITE+os.getenv('M_QUERY',''),wait_until='domcontentloaded',timeout=60000)
 page.set_default_timeout(45000)
 def wait():
  page.wait_for_function("document.getElementById('boot').hidden||!document.getElementById('bootButtons').hidden||document.getElementById('dlg').hidden===false")
  print(page.locator('body').inner_text()[:280])
  assert page.locator('#boot').is_hidden()
 def click(k): page.locator(k).evaluate('(el)=>el.click()')
 def shot(s):
  if os.getenv('SHOTS'):page.screenshot(path=os.environ['SHOTS']+'/'+s+'.png')
 service.ready();shot('map')
 service.select();page.wait_for_selector('#mg:enabled')
 assert len(service.routes)==1 and len(service.routes[0])==2
 assert page.locator('#leaf .leaflet-marker-icon').count()==2
 shot('route')
 page.locator('#mg').click()
 wait();shot('home')
 assert page.is_hidden('#mapv') and page.is_visible('#ride:enabled')
 assert any('/dem_png/' in url for url in service.requests)
 name=page.inner_text('#cname')
 assert name and name not in ('日本平','清水・平坦練習','日本平（下り）')
 print('PASS: map first, route selection, preview with optional services unavailable')
 click('#ride')
 for _ in range(3):
  page.wait_for_function("!document.querySelector('#dlg').hidden||document.querySelector('#nt').innerText!=='0:00'")
  if page.locator('#dlg').is_hidden():break
  print(page.inner_text('#dp'))
  assert '処理が長く' in page.inner_text('#dp')
  click('#db button:last-child')
 assert page.inner_text('#nt')!='0:00'
 print('Ride',page.locator('body').inner_text()[:200]);shot('ride')
 click('#pau');page.wait_for_selector('#db button')
 click('#db button:last-child')
 click('#pau');page.wait_for_selector('#db button')
 click('#db button:first-child');page.wait_for_selector('#rh:enabled')
 print(page.locator('body').inner_text()[:220]);assert page.locator('#rx').is_hidden()
 click('#rh');click('#histb');assert '体験' in page.inner_text('#histc')
 click('#histv .x');click('#shopb');assert '円' not in page.inner_text('#shopc')
 click('#shop .x');click('#mapb');page.wait_for_selector('#mapv')
 assert page.is_visible('#mapClose')
 assert page.locator('#saved .sv').count()==1 and name in page.inner_text('#saved')
 click('#mapClose');assert page.is_visible('#ride:enabled') and page.is_hidden('#mapv')
 assert not failures and not service.unexpected,(failures,service.unexpected)
 print('PASS: demo ride, resume, end, history, shop and return to map')
 b.close()
