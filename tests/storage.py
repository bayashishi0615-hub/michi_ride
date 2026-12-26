"""Run with python tests/storage.py (Playwright for Python, Chromium). No network or real devices."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

src = Path(__file__).resolve().parents[1] / 'src'
files = ['storage.js','tools.js']
source = '\n'.join((src/name).read_text(encoding='utf-8') for name in files)
page_html = """<!doctype html><meta charset="utf-8"><body><div id="histc"></div><script>
const $=id=>document.getElementById(id),esc=String,fmt=String;
const assert=(x,s)=>{if(!x) throw Error(s)};
const opts={weight:65,bike:8.5,diff:50,time:'day',wx:'clear',snd:1,q:1,proj:'car',mode:'sim',erg:150,ap:1,est:1};
const owned={gems:1200,items:['j.white','f.white','s.now'],j:'white',f:'white',s:'now'};
const ride={d:Date.now(),id:'nihon-flat',name:'テスト',t:180,km:1,up:1,w:137,kj:25,hr:133,full:1};
const course={id:'gabc',ll:[[35,138],[35.01,138.01]],hw:3.1,name:'日本平',note:'テスト'};
""" + source + '</script></body>'

def open_test(context):
    tab = context.new_page()
    tab.route('**/*', lambda route: route.fulfill(content_type='text/html;charset=utf-8',body=page_html))
    tab.goto('http://127.0.0.1/michi-tests/')
    return tab

def run():
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'), headless=True)
        ctx=b.new_context()
        tab=open_test(ctx)
        tab.evaluate("""async () => {
          const old={'michi.set':opts,'michi.own':owned,'michi.hist':[ride],'michi.best.nihondaira':{t:2,p:[8,9,10]},'michi.osm3.x':[]};
          for(const [k,v] of Object.entries(old))localStorage.setItem(k,JSON.stringify(v));
          localStorage.setItem('unrelated','other');localStorage.setItem('michiBeta.online','true');
          await store.init();
          assert(store.parse(JSON.stringify(Object.fromEntries(Object.entries(old).map(([k,v])=>[k,JSON.stringify(v)])))).get('hist')[0].w===137,'legacy import');
          assert(!localStorage.getItem('michi.own'),'migration');
          assert(store.get('best.legacy.nihondaira').t===2,'legacy isolation');
          assert(!store.get('best.trainer.nihondaira'),'legacy not used');
          assert(store.get('set').weight===65,'setting');
          assert(addHist({...ride,source:'trainer'}),'trainer');
          assert(addHist({...ride,source:'demo'}),'demo');
          assert(store.set('courses',[course]),'course');
          store.set('resume.trainer.gabc',40);store.set('best.demo.gabc',{t:2,p:[8,9,10]});
          for(let i=0;i<6;i++)store.set('osm3.'+i,[]);
          assert(!store.get('osm3.0')&&store.get('osm3.5'),'bounded cache');
          assert(!store.backup().includes('osm3.'),'no cache in backup');
          assert(await store.flush(),'save');
          assert(store.parse(store.backup()).has('hist'),'parse');
          for(const input of [{...opts,erg:800},{...opts,mode:'?'},{...opts,weight:0}]){
            const doc=JSON.parse(store.backup());doc.data.set=input;
            let ok=false;try{store.parse(JSON.stringify(doc))}catch(_){ok=true}
            assert(ok,'bad settings');
          }
          const doc=JSON.parse(store.backup());doc.data.courses=[{...course,ll:[[35,138],[0,0]]}];
          let ok=false;try{store.parse(JSON.stringify(doc))}catch(_){ok=true}
          assert(ok,'bad backup');
          assert(store.get('set').erg===150,'aborted restore');
        }""")
        tab.reload()
        tab.evaluate("""async () => {
          await store.init();history_();
          assert(hist().length===3&&store.get('hist.demo').length===1,'reload');
          assert($('histc').innerText.includes('実機の保存記録 ・ 1回'),'totals exclude demo');
          store.set('courses',[]);
          assert(!store.get('best.demo.gabc')&&!store.get('resume.trainer.gabc'),'course cleanup');
          assert(await store.flush(),'persist cleanup');
          const input=(ele,lat=35)=>'<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="'+lat+'" lon="138">'+ele+'</trkpt><trkpt lat="35" lon="138.01">'+ele+'</trkpt></trkseg></trk></gpx>';
          assert(gpxCourse(input('<ele>12</ele>'),'a.gpx',false).eles[0]===12,'GPX elevation');
          assert(!gpxCourse(input(''),'a.gpx',true).eles,'GPX DEM');
          for(const text of [input(''),input('<ele>1</ele>',93),'<oops>','<!DOCTYPE gpx>'+input('<ele>12</ele>')]){
            let fail=false;try{gpxCourse(text,'x.gpx',false)}catch(_){fail=true}
            assert(fail,'GPX invalid');
          }
          const dv=(...nums)=>new DataView(Uint8Array.of(...nums).buffer);
          SN.hr.on=SN.cad.on=true;hrData(dv(0,145));assert(senVal('hr')===145,'HR');
          SN.hr.t-=8000;assert(senVal('hr')===null,'stale HR');
          cadData(dv(2,255,255,0,252));cadData(dv(2,0,0,0,0));assert(senVal('cad')===60,'cadence wrap');
          SN.cad.t-=3000;assert(senVal('cad')===0,'cadence stopped');
          SN.cad.t-=4000;assert(senVal('cad')===null,'stale cadence');
          hrData(dv(1));cadData(dv(2,1));
        }""")
        other=open_test(ctx)
        other.evaluate("() => store.init()")
        tab.evaluate("""async () => {
          const backup=store.parse(store.backup());store.set('hist',[]);
          assert(await store.flush(),'cleared');
          assert(await store.replace(backup),'restore');
        }""")
        other.evaluate("""async () => {
          store.set('hist',[]);
          assert(!await store.flush()&&$('saveWarning'),'stale tab protection');
        }""")
        tab.reload()
        tab.evaluate("""async () => {
          await store.init();assert(hist().length===3,'restored');
          assert(await store.replace(new Map()),'delete');
          assert(!localStorage.getItem('michiBeta.online'),'online reset');
          assert(localStorage.getItem('unrelated')==='other','other tabs untouched');
        }""")
        tab.reload()
        tab.evaluate("async () => {await store.init();assert(hist().length===0,'deletion persisted')}")
        disabled=open_test(b.new_context())
        disabled.evaluate("""async () => {
          Object.defineProperty(window,'indexedDB',{value:null});
          await store.init();store.set('set',opts);store.set('own',owned);addHist({...ride,source:'trainer'});
          assert(!await store.flush()&&$('saveWarning'),'storage warning');
          assert(store.parse(store.backup()).get('hist').length===1,'backup without IDB');
        }""")
        quota=open_test(b.new_context())
        quota.evaluate('''async () => {
          await store.init();store.set('set',opts);store.set('own',owned);await store.flush();
          const realPut=IDBObjectStore.prototype.put;
          IDBObjectStore.prototype.put=function(){throw new DOMException('quota simulation','QuotaExceededError')};
          addHist({...ride,source:'trainer'});
          assert(!await store.flush()&&$('saveWarning'),'quota warning');
          assert(store.parse(store.backup()).get('hist').length===1,'backup on quota error');
          IDBObjectStore.prototype.put=realPut;
          assert(await store.flush(),'retry');
        }''')
        quota.reload()
        quota.evaluate("async () => {await store.init();assert(hist().length===1,'retry persisted')}")
        b.close()
    print('OK: migration, history isolation, cache limits, persistence, restore, deletion, GPX, sensors, conflict, quota rollback and unavailable storage')

if __name__=='__main__':
    run()
