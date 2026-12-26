"""End-to-end Chromium with synthetic FTMS, no network, no real trainer."""
from map_fixture import MapFixture, SITE, open_gpx
from playwright.sync_api import sync_playwright
import os, xml.etree.ElementTree as ET
mock="""
const link=new EventTarget(),bike=new EventTarget(),cp=new EventTarget();
const emit=(ch,b)=>{ch.value=new DataView(Uint8Array.from(b).buffer);ch.dispatchEvent(new Event('characteristicvaluechanged'))}
window.calls=[];
cp.startNotifications=async()=>cp;
cp.writeValueWithResponse=async b=>{calls.push([...b]);emit(cp,[128,b[0],1])};
const push=()=>emit(bike,[64,0,0,0,121,0]);
let send;
bike.startNotifications=async()=>{push();clearInterval(send);send=setInterval(push,250);return bike};
link.name='TEST DEVICE';
link.gatt={connect:async()=>({getPrimaryService:async k=>{
 if(k!==0x1826)throw Error();
 return {getCharacteristic:async c=>{if(c===0x2ad2)return bike;if(c===0x2ad9)return cp;throw Error()}}
}}),disconnect(){clearInterval(send);link.dispatchEvent(new Event('gattserverdisconnected'))}};
window.drop=()=>link.gatt.disconnect();
Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>link}});
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 def make():
  tab=b.new_page(viewport={'width':680,'height':350},has_touch=True)
  tab.set_default_timeout(60000)
  tab.add_init_script("localStorage.setItem('michiBeta.online','0')")
  return tab
 no=make();MapFixture(no)
 no.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
 no.goto(SITE)
 no.wait_for_selector('#tryBoot')
 assert 'WebGL 2' in no.inner_text('#bootHint')
 print('PASS: WebGL failure + retry')
 no.close()
 t=make();fixture=MapFixture(t)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)[:160]))
 t.add_init_script(mock)
 t.goto(SITE+'?light=1')
 t.wait_for_selector('#boot',state='hidden')
 t.wait_for_selector('#mapEnable')
 open_gpx(t)
 assert not fixture.requests,fixture.requests[:3]
 print('PASS: explicit map opt-out and offline GPX')
 def click(k):t.locator(k).evaluate('(e)=>e.click()')
 def out():print(t.locator('body').inner_text()[:240],errors)
 click('#conn');t.wait_for_function("document.querySelector('#ride').textContent==='実機で走る'");out()
 assert not t.evaluate('calls')
 click('#ride')
 t.wait_for_selector('#hud')
 t.wait_for_function("document.querySelector('#nw').textContent==='121'")
 assert t.is_hidden('#demo') and not t.evaluate('calls')
 t.wait_for_timeout(1300)
 t.evaluate('drop()')
 t.wait_for_selector('#db button')
 out()
 assert t.inner_text('#nw')=='0' and t.is_hidden('#demo')
 click('#db button:first-child')
 t.wait_for_selector('#rh:enabled')
 assert '実機走行' in t.inner_text('#rs')
 assert '121 W' in t.inner_text('#rb')
 with t.expect_download() as dl:click('#rx')
 root=ET.parse(dl.value.path())
 values=[int(a.text) for a in root.findall('.//{*}Watts')]
 assert values and set(values)<={121,0} and 121 in values
 print('PASS: telemetry only, disconnect, TCX',values[:8])
 click('#rh')
 t.wait_for_function("document.querySelector('#ride').textContent==='実機で走る'")
 click('#setb');click('#loadCheck');click('#sets .x');click('#ride')
 t.wait_for_selector('#db button:nth-child(3)');click('#db button:nth-child(3)')
 t.wait_for_selector('#hud')
 t.wait_for_function('calls.some(c=>c[0]===17)')
 click('#pau')
 t.wait_for_selector('#db button')
 codes=[c[0] for c in t.evaluate('calls')]
 print('FTMS command codes',codes)
 assert codes[:2]==[0,7] and codes[-2:]==[8,1]
 assert not errors and not fixture.requests,(errors,fixture.requests[:3])
 print('PASS: opt-in FTMS and pause')
 b.close()
