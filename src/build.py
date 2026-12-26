import base64,json
b=lambda f,m:f'data:image/{m};base64,'+base64.b64encode(open(f,'rb').read()).decode()
D={'near':b('near.jpg','jpeg'),'mid':b('mid.jpg','jpeg'),'far':b('far.jpg','jpeg'),'d14':b('d14.png','png'),'d10':b('d10.png','png'),'route':json.load(open('route.json'))}
h=open('head.html').read().replace('/*DATA*/','const DATA='+json.dumps(D,separators=(',',':'))+';')
h+='\n'.join(open(f).read() for f in('world.js','city.js','street.js','real.js','net.js','junction.js','plateau.js','landmark.js','sdf.js','rider.js','trainer.js','mood.js','tools.js','app.js'))+'\n</script></body></html>\n'
open('../index.html','w').write(h);print(len(h)//1024,'KB')
