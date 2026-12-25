# Suelos, rocas y obra de cada zona del mundo (Poly Haven, CC0): python3 -I tools/recursos/zonas.py <carpeta con los originales> <salida>
# con un tercer argumento prepara además las láminas de los modelos bajados con bajar.py
# Cada lámina son dos archivos: color y relieve (normal en rojo y verde, altura en azul). `tono`: cuánto se acerca su color medio a ese albedo lineal.
import json,sys,numpy as np; from PIL import Image
src,out=sys.argv[1:3]
S={ # nombre: (original, lado, tono, cuánto)
 'musgo':('forrest_ground_01',1024,None,0),'selva':('brown_mud_leaves_01',1024,None,0),'secano':('dry_ground_rocks',1024,None,0),'pasto':('grass_path_3',1024,(.30,.235,.10),.75),'alpino':('aerial_grass_rock',1024,None,0),
 'duna':('aerial_beach_01',1024,None,0),'laterita':('red_sand',1024,None,0),'nieve':('snow_02',1024,None,0),'hojas':('leaves_forest_ground',1024,None,0),
 'caliza':('marble_cliff_03',1024,None,0),'arenisca':('cliff_side',1024,None,0),'basalto':('dark_rock_02',1024,(.075,.072,.070),.8),'musgosa':('aerial_rocks_02',1024,None,0),'blanca':('rock_boulder_dry',1024,None,0),'ocre':('worn_rock_natural_01',1024,None,0)}
O=['white_plaster_rough_01','clay_plaster','rustic_stone_wall','medieval_blocks_02','clay_roof_tiles_02','grey_roof_tiles','roof_slates_02','reed_roof_03','corrugated_iron','weathered_planks','japanese_stone_wall','sandstone_cracks']
def lee(n,k,m,s): return Image.open(f'{src}/{n}_{k}.jpg').convert(m).resize((s,s),Image.LANCZOS)
def hace(n,s,tono,k,o):
    c=np.power(np.asarray(lee(n,'c','RGB',s),np.float32)/255,2.2); m=c.mean((0,1))
    if tono: g=m*(1-k)+np.array(tono)*k; c=c*(1-k)+k*c.mean(2,keepdims=True)/c.mean()*np.array(tono); c*=g/c.mean((0,1))
    N=np.asarray(lee(n,'n','RGB',s),np.float32); D=np.asarray(lee(n,'d','L',s),np.float32); lo,hi=np.percentile(D,1),np.percentile(D,99); D=np.clip((D-lo)/max(1,hi-lo)*255,0,255)
    Image.fromarray((np.power(np.clip(c,0,1),1/2.2)*255+.5).astype(np.uint8)).save(f'{out}/{o}.webp',quality=82,method=6); Image.fromarray(np.dstack([N[...,0],N[...,1],D]).astype(np.uint8)).save(f'{out}/{o}_n.webp',quality=82,method=6)
    t=c.mean((0,1)); print(o,n,t.round(3)); return [round(float(v),3) for v in t]
PISTA=sys.argv[3:4]==['pista'] # solo lo de boxes y acampadas (ciudad.mjs … pista)
if not PISTA: T={k:hace(v[0],v[1],v[2],v[3],k) for k,v in S.items()}
if not PISTA: T['obra']=[hace(n,512,None,0,f'o{i:02d}') for i,n in enumerate(O)]
if not PISTA: json.dump(T,open(f'{out}/tonos.json','w'))
# láminas de los modelos: color, y relieve en rojo y verde con la rugosidad en azul
if len(sys.argv)>3:
    M={'roca1':'boulder_01','roca2':'namaqualand_boulder_02','roca3':'namaqualand_boulder_04','risco':'namaqualand_cliff_01','cara':'rock_face_01','acantilado':'coastal_cliff_01','musgo':'rock_moss_set_01','carcaj':'quiver_tree_01/quiver_tree_01_trunk','carcaj_hoja':'quiver_tree_01/quiver_tree_01_leaf','tronco':'dead_tree_trunk_02','tocon':'tree_stump_01','barril':'wine_barrel_01','cajon':'wooden_crate_02','barco':'dutch_ship_large_01/dutch_ship_large_01_hull','barco_jarcia':'dutch_ship_large_01/dutch_ship_large_01_rigging','barco_velas':'dutch_ship_large_01/dutch_ship_large_01_sails','boya':'ocean_buoy','baliza':'lateral_sea_marker','muelle':'modular_wooden_pier/modular_wooden_pier_poles','muelle_tabla':'modular_wooden_pier/modular_wooden_pier_planks','fuerte':'modular_fort_01/modular_fort_01_wall','fuerte_canto':'modular_fort_01/modular_fort_01_trim','fuerte_cal':'modular_fort_01/modular_fort_01_plaster'}
    if PISTA: M={'generador':'portable_generator','carro':'tool_cart','cajonera':'metal_tool_chest','carretilla':'hand_truck','bidon':'metal_jerrycan','cubierta':'old_tyre','caja':'plastic_crate_02','soldadura':'portable_welding_cart','armarito':'industrial_storage_cart','compresor':'old_military_compressor','barrilete':'barrel_03','maletin':'metal_toolbox','picnic':'wooden_picnic_table/wooden_picnic_table_top','picnic_pie':'wooden_picnic_table/wooden_picnic_table_bottom'}
    import os
    for o,p in M.items():
        d,n=(p.split('/')+[p])[:2]; f=f'{src}/kit/{d}/textures/{n}_'; s=512 if o in ('barril','cajon','carcaj_hoja','boya','baliza','muelle_tabla','tocon','carretilla','bidon','caja','maletin','barrilete','picnic_pie','armarito','soldadura') else 1024; r=lambda k,m:Image.open(f'{f}{k}_1k.jpg').convert(m).resize((s,s),Image.LANCZOS)
        r('diff','RGB').save(f'{out}/x_{o}.webp',quality=80,method=5); N=np.asarray(r('nor_gl','RGB')); R=np.asarray(r('arm','RGB'))[...,1] if os.path.exists(f+'arm_1k.jpg') else np.asarray(r('rough','L')); Image.fromarray(np.dstack([N[...,0],N[...,1],R])).save(f'{out}/x_{o}_n.webp',quality=78,method=5)
