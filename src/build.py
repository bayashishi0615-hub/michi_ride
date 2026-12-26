"""Build the single-file GitHub Pages site. No downloads or Node tools needed."""
from pathlib import Path
import base64, json, os
root=Path(__file__).resolve().parent
def read(name):
    return (root / name).read_text(encoding="utf-8")
def uri(name, kind):
    return 'data:'+kind+';base64,'+base64.b64encode((root/name).read_bytes()).decode()
data={key:uri(key+ext,mime) for key,ext,mime in
      [(k,'.jpg','image/jpeg') for k in ('near','mid','far')]+[(k,'.png','image/png') for k in ('d14','d10')]}
data['route']=json.loads(read('route.json'))
head=read('head.html').replace('/*DATA*/','const DATA='+json.dumps(data,separators=(',',':'))+';')
head=head.replace('<!-- INFO -->',read('info.html')).replace('THREE_MODULE',uri('vendor/three.module.min.js','text/javascript')).replace('THREE_LICENSE',read('vendor/THREE-LICENSE.txt'))
modules='world city street real net junction plateau landmark sdf rider trainer mood tools storage physics app'.split()
out=head+'\n'.join(read(f+'.js') for f in modules)+'\n</script></body></html>\n'
assert out.count('id="ride"')==1
(root.parent/'index.html').write_bytes(out.encode())
print(len(out.encode()), 'bytes')
