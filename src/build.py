"""Build the standalone GitHub Pages site. No downloads or npm required."""
from pathlib import Path
import base64

root = Path(__file__).resolve().parent

def read(name):
    return (root / name).read_text(encoding="utf-8")

three = base64.b64encode((root / "vendor/three.module.min.js").read_bytes()).decode()
head = read("head.html").replace("<!-- MAP -->", read("map.html")).replace("<!-- INFO -->", read("info.html"))
head = head.replace("THREE_MODULE", "data:text/javascript;base64," + three)
head = head.replace("THREE_LICENSE", read("vendor/THREE-LICENSE.txt"))
head = head.replace("LEAFLET_LICENSE", read("vendor/LEAFLET-LICENSE.txt"))
head = head.replace("/*LEAFLET_STYLES*/", read("vendor/leaflet.css"))
head = head.replace("/*LEAFLET_JS*/", read("vendor/leaflet.js"))
modules = "world city street real net bridges water bridge_mesh junction plateau landmark sdf rider trainer mood tools storage physics finish app".split()
game = "\n".join(read(f + ".js") for f in modules).replace("/*MAP_PICKER*/", read("map.js"))
out = head + game + "\n</script></body></html>\n"
assert out.count('id="ride"') == out.count('id="leaf"') == 1
(root.parent / "index.html").write_bytes(out.encode())
print(len(out.encode()), "bytes")
