"""Exercise the built HTML with no web requests or physical equipment."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
file=Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 failures=[]; external=[]
 page.on('pageerror', lambda e:(print('ERROR',str(e)[:240],e.stack[:320]),failures.append(str(e))))
 page.on('console',lambda c:print(c.type,c.text[:170]) if c.type=='error' or (c.type=='warning' and 'GPU' not in c.text) else None)
 page.on('console',lambda c:failures.append(c.text[:160]) if c.type=='error' or '沿道描画' in c.text else None)
 def handle(route):
  if route.request.url.startswith('http://localhost/ride'):route.fulfill(path=file,content_type='text/html;charset=utf-8')
  else:external.append(route.request.url[:120]);route.abort()
 page.route('**/*',handle)
 page.goto('http://localhost/ride/'+os.getenv('M_QUERY',''),wait_until='domcontentloaded',timeout=60000)
 page.set_default_timeout(45000)
 def wait():
  page.wait_for_function("document.getElementById('boot').hidden||!document.getElementById('bootButtons').hidden||document.getElementById('dlg').hidden===false")
  print(page.locator('body').inner_text()[:280])
  assert page.locator('#boot').is_hidden()
 def click(k): page.locator(k).evaluate('(el)=>el.click()')
 def shot(s):
  if os.getenv('SHOTS'):page.screenshot(path=os.environ['SHOTS']+'/'+s+'.png')
 wait();shot('home')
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
 click('#shop .x');click('#mapb');click('#saved button:first-child');wait()
 assert '平坦' in page.inner_text('#cname')
 print('External requests',external)
 assert not failures and not external
 b.close()
