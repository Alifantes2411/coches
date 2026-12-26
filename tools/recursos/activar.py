# Pone en el juego las ciudades terminadas: python3 -I tools/recursos/activar.py <pistas.json de ciudades.py> <ciudad…>
import sys,json,re
N={t['id']:t for t in json.load(open(sys.argv[1]))}; F='engine/data/tracks/urbanos.json'; U=json.load(open(F)); s=open('src/urbes.js').read()
for c in sys.argv[2:]:
    i='urb'+c; U=[N[i] if t['id']==i else t for t in U]
    if f"real: 'r_{c}'" not in s: s=s.replace(f"  {i}: {{ mix",f"  {i}: {{ real: 'r_{c}', mix")
json.dump(U,open(F,'w'),ensure_ascii=False,separators=(',',':')); open('src/urbes.js','w').write(s)
