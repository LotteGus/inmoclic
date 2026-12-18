#!/usr/bin/env python3
"""Genera assets/mapa-zonas.json (mapa de Elegir zonas) a partir de los límites guardados en esta carpeta.

- osm-*.json: límites de OpenStreetMap (ODbL), ya proyectados a un lienzo de 1000 px de ancho y simplificados.
  Asunción: barrios (admin_level 10). Central: distritos (admin_level 8) y el contorno de Asunción.
- completados-*.json: barrios y ciudades que OSM no tiene dibujados (Botánico, Sajonia, Itá, Itauguá,
  Ypacaraí…), trazados a partir de mapas de referencia y ajustados a los vecinos de OSM.
Uso: pip install shapely && python3 generar.py ../assets/mapa-zonas.json
"""
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import json, re, sys
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely.ops import unary_union, polylabel
def parse(d):
    polys=[]
    for sub in re.findall(r'M[^M]+', d):
        m=re.match(r'M([-\d.]+) ([-\d.]+)l(.*)z', sub)
        x,y=float(m.group(1)),float(m.group(2)); pts=[(x,y)]
        nums=[float(v) for v in re.findall(r'-?\d+(?:\.\d+)?', m.group(3))]
        for i in range(0,len(nums),2): x+=nums[i]; y+=nums[i+1]; pts.append((x,y))
        polys.append(Polygon(pts).buffer(0))
    return unary_union(polys)
def path(g):
    out=''
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        for ring in [p.exterior]+list(p.interiors):
            q=[(round(x),round(y)) for x,y in ring.coords]
            dd=[q[0]]
            for pt in q[1:]:
                if pt!=dd[-1]: dd.append(pt)
            if len(dd)<4: continue
            s='M%d %d'%dd[0]+'l'
            s+=' '.join('%d %d'%(dd[i][0]-dd[i-1][0],dd[i][1]-dd[i-1][1]) for i in range(1,len(dd)-1))
            out+=s.replace(' -','-')+'z'
    return out
def label(g):
    big=max(g.geoms,key=lambda p:p.area) if hasattr(g,'geoms') else g
    pt=polylabel(big,0.5)
    line=LineString([(pt.x-2000,pt.y),(pt.x+2000,pt.y)]).intersection(big)
    segs=list(line.geoms) if hasattr(line,'geoms') else [line]
    w=0
    for s in segs:
        if s.distance(pt)<1e-6: w=s.length
    r=big.exterior.distance(pt)
    return round(pt.x),round(pt.y),round(min(w,max(w*0.5,4*r)))
# Nombres como los usa la gente (y como están en el catálogo de zonas)
RENOMBRAR={'Luis Alberto de Herrera':'Herrera','Roberto Luis Pettit':'Roberto L. Pettit','Doctor Francia':'Dr. Francia','La Catedral':'Catedral'}
def zona(n,g,**kw):
    n=RENOMBRAR.get(n,n)
    x,y,bw=label(g); z={'n':n,'d':path(g),'x':x,'y':y,'bw':bw}; z.update(kw); return z
A=json.load(open('osm-asuncion.json')); m1=json.load(open('completados-asuncion.json'))
asu=[zona(z['n'],parse(z['d'])) for z in A['zonas']]
asu+=[zona(n,Polygon(p)) for n,p in m1.items()]
asu.sort(key=lambda z:z['n'])
C=json.load(open('osm-central.json')); m2=json.load(open('completados-central.json'))
cen=[zona(z['n'],parse(z['d'])) for z in C['zonas'] if z['n']!='Asunción']
cen+=[zona(n,Polygon(p)) for n,p in m2.items() if not n.startswith('__')]
cen.sort(key=lambda z:z['n'])
fondo=[zona('Asunción',parse([z for z in C['zonas'] if z['n']=='Asunción'][0]['d']),ir='asuncion'),
       zona('Lago Ypacaraí',Polygon(m2['__lago']))]
def bounds(zs):
    g=unary_union([parse(z['d']) for z in zs]); return g.bounds
out={'fuente':'Límites: OpenStreetMap (ODbL). Barrios y ciudades sin contorno en OSM se completaron a partir de mapas de referencia.',
 'asuncion':{'titulo':'Barrios de Asunción','padre':'Asunción','w':1000,'h':1094,'zonas':asu},
 'central':{'titulo':'Ciudades de Central','padre':'Central','w':1000,'h':1595,'zonas':cen,'fondo':fondo}}
# recorta el lienzo al contenido
for k in ('asuncion','central'):
    R=out[k]; x0,y0,x1,y1=bounds(R['zonas']+R.get('fondo',[])[:1])
    R['vb']=[round(x0),round(y0),round(x1-x0),round(y1-y0)]
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False,separators=(',',':'))
print(len(asu),len(cen),[ (k,out[k]['vb']) for k in ('asuncion','central')])
