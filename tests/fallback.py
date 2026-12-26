"""Opt-in routing/tiles outage recovery. No third-party traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
html=Path(__file__).resolve().parents[1]/'index.html'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':760,'height':375},has_touch=True)
 page.set_default_timeout(60000)
 requests=[];errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)[:200]))
 def route(r):
  if r.request.url.startswith('https://localhost/ride/'):return r.fulfill(path=html,content_type='text/html;charset=utf-8')
  requests.append(r.request.url[:150])
  r.abort()
 page.route('**/*',route)
 page.add_init_script("localStorage.setItem('michiBeta.online','1')")
 page.goto('https://localhost/ride/')
 page.wait_for_selector('#boot',state='hidden')
 assert '未接続' in page.inner_text('#cnote')
 assert page.is_enabled('#ride') and not errors,errors
 assert len(requests)==1 and 'cyberjapandata.gsi.go.jp' in requests[0],requests[:5]
 page.locator('#mapSwitch').evaluate('e=>e.click()')
 assert page.is_checked('#allowMap')
 page.locator('#policy summary').evaluate('e=>e.click()')
 assert 'GPX' in page.inner_text('#policy')
 print('PASS: blocked map server / local fallback / privacy notice')
 b.close()
