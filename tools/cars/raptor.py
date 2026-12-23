# "PICKUP FORD RAPTOR R" by Akashi. The file holds two trucks: this is the plain one,
# without the wheels, lamps and nets its maker put in the bed.
credit='PICKUP FORD RAPTOR R by Akashi (akashi.3d), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(3.693,.436,2.19,2.03);axle='rear';cabin=True
detail={'matte':1.7}
def only(name,lo,hi):
    if lo[0]<-40 or hi[0]>13: return False
    if name.startswith(('Cylinder','Text','Object_47.003','Cube','Object_41.003','Object_41.004')): return False
    return True
table={
 'Material':'paint','material_0':'matte','material_9':'satin','material_41':'wheel.tyre','material_26':'wheel.rim','material_18':'wheel.caliper',
 'material_29':'chrome','material_9.002':'wheel.disc','material_30':'chrome','material_5':'satin','material_14':'taillens','material_9.001':'lamp','material_20':'gloss',
 'material_8':'red','material_34':'glass','material_3':'gloss','material_44':'glass','material_43':'glass','material_42':'glass','material_21':'gloss','material_28':'chrome','material_25':'matte',
}
