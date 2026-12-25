"""Logo e icono de The Last Tenth: un cronómetro en diez partes con la última décima encendida.
   python3 tools/recursos/marca.py   (necesita fonttools, brotli y pillow; las fotos del icono las hace Chromium con playwright)
   Deja en src/assets/marca/: simbolo.svg, logo.svg, logo-apilado.svg, icono.svg, icono-pequeno.svg, icono.png e icono.ico"""
import math, os, subprocess, sys, tempfile
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = R + '/src/assets/marca/'; LETRA = R + '/src/assets/fuentes/barlow-condensed-latin-700-italic.woff2'
CLARO, AMBAR = '#f6f6f2', '#ffc73a'  # los mismos de los menús: --ink y --sel

def texto(t, x, y, tam, aire):
    """Las letras, ya como trazos: el logo no depende de ninguna fuente. Devuelve el trazo y sus límites a lo ancho."""
    f = TTFont(LETRA); g = f.getGlyphSet(); c = f.getBestCmap(); k = tam / f['head'].unitsPerEm; p = SVGPathPen(g, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); b = BoundsPen(g)
    for ch in t:
        n = c[ord(ch)]
        for q in (p, b): g[n].draw(TransformPen(q, (k, 0, 0, -k, x, y)))
        x += g[n].width * k + aire
    return p.getCommands(), b.bounds
def P(a, r): t = math.radians(a - 90); return f'{r * math.cos(t):.2f} {r * math.sin(t):.2f}'
def arco(a, b, r0, r1, s=5):
    """Trozo de anillo de a a b grados, con los cortes inclinados s grados como las letras."""
    L = int(b - a > 180); return f'M{P(a + s, r1)}A{r1} {r1} 0 {L} 1 {P(b + s, r1)}L{P(b, r0)}A{r0} {r0} 0 {L} 0 {P(a, r0)}Z'
def anillo(r0, r1, hueco=3, claro=CLARO, ambar=AMBAR): return f'<path fill="{claro}" d="{arco(hueco, 324 - hueco, r0, r1)}"/><path fill="{ambar}" d="{arco(324 + hueco, 360 - hueco, r0, r1)}"/>'
def svg(x0, y0, x1, y1, dentro): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.1f} {y0:.1f} {x1 - x0:.1f} {y1 - y0:.1f}" role="img" aria-label="The Last Tenth">{dentro}</svg>\n'

simbolo = svg(-88, -88, 88, 88, anillo(66, 86))
d, b = texto('THE LAST TENTH', 84, 35, 100, 3); logo = svg(-62, -62, b[2] + 2, 62, f'<g transform="scale(.7)">{anillo(66, 86)}</g><path fill="{CLARO}" d="{d}"/>')
d1, b1 = texto('THE LAST', 126, -28, 48, 9); d2, b2 = texto('TENTH', 118, 64, 116, 3); apilado = svg(-88, -88, b2[2] + 2, 88, anillo(66, 86) + f'<path fill="{CLARO}" d="{d1}{d2}"/>')
FONDO = '<linearGradient id="f" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#2b3439"/><stop offset=".55" stop-color="#141a1d"/><stop offset="1" stop-color="#090c0e"/></linearGradient>'
CAJA = '<rect x="-128" y="-128" width="256" height="256" rx="{r}" fill="url(#f)"/>'
aguja = lambda a, l, w: f'M{P(a, l)}L{P(a + 90, w)}L{P(a - 90, w)}Z'
icono = svg(-128, -128, 128, 128, f'''<defs>{FONDO}
<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#e3e7e8"/><stop offset="1" stop-color="#9aa5a9"/></linearGradient>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd769"/><stop offset="1" stop-color="#ffb51c"/></linearGradient>
<radialGradient id="l" gradientUnits="userSpaceOnUse" cx="{88 * math.sin(math.radians(-15.5)):.1f}" cy="{-88 * math.cos(math.radians(-15.5)):.1f}" r="86"><stop offset="0" stop-color="{AMBAR}" stop-opacity=".42"/><stop offset="1" stop-color="{AMBAR}" stop-opacity="0"/></radialGradient>
<clipPath id="c"><rect x="-128" y="-128" width="256" height="256" rx="58"/></clipPath></defs>
{CAJA.format(r=58)}<g clip-path="url(#c)"><rect x="-128" y="-128" width="256" height="256" fill="url(#l)"/></g><rect x="-126.5" y="-126.5" width="253" height="253" rx="56.5" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="3"/>
{anillo(74, 97, 3, 'url(#m)', 'url(#a)')}<path fill="url(#a)" d="{aguja(-15.5, 62, 5.5)}"/><circle r="11" fill="url(#a)"/><circle r="4.5" fill="#12171a"/>''')
# hasta 32 px: sin aguja ni brillos, anillo más grueso y la décima más separada
pequeno = svg(-128, -128, 128, 128, f'<defs>{FONDO}</defs>{CAJA.format(r=50)}' + f'<path fill="{CLARO}" d="{arco(6, 304, 62, 102)}"/><path fill="{AMBAR}" d="{arco(314, 356, 62, 102)}"/>')

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n, s in dict(simbolo=simbolo, logo=logo, icono=icono).items() | {('logo-apilado', apilado), ('icono-pequeno', pequeno)}: open(f'{OUT}{n}.svg', 'w').write(s)
    T = tempfile.mkdtemp(); L = [16, 24, 32, 48, 64, 128, 256]
    js = "const{chromium}=require('playwright');(async()=>{const b=await chromium.launch(),fs=require('fs');for(const n of %s){const p=await b.newPage({viewport:{width:n,height:n}});await p.setContent('<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>'+fs.readFileSync('%s'+(n>32?'icono':'icono-pequeno')+'.svg','utf8'));await p.screenshot({path:'%s/'+n+'.png',omitBackground:true});await p.close()}await b.close()})()" % (L, OUT, T)
    subprocess.run(['node', '-e', js], check=True); I = [Image.open(f'{T}/{n}.png').convert('RGBA') for n in L]
    I[-1].save(OUT + 'icono.png', optimize=True); I[-1].save(OUT + 'icono.ico', sizes=[(n, n) for n in L], append_images=I[:-1]); print(*sorted(os.listdir(OUT)))
