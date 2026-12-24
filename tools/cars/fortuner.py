# "Toyota Fortuner 2021" by Asadawut.Kaewma. It has its own cabin, seen through the windows.
credit='Toyota Fortuner 2021 by Asadawut.Kaewma, CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.745,.389,1.855,1.835);hollow=True;disc=.165
dark=('matte',(.012,.012,.013));cream=('matte',(.50,.47,.38));soft=('matte',(.006,.006,.007));trim=('matte',(.03,.03,.032));under=('matte',(.016,.017,.019))
detail={'glass':5,'chrome':1.5,'gloss':1.35,'lens':.8,dark:.75,cream:.5,soft:.8,under:.45,'lamp':1.2,'red':1.3}
ends=lambda x,y,z:abs(x)>2.2
table={
 'carpaint':'paint','black':'gloss','Material_4':('matte',(.022,.023,.026)),'black_matt':under,'plastic_1':dark,'chrome':'chrome','chrome_only':'chrome','grey':'satin',
 'Material_8':'lens','Material_164':'lamp','r_glass':'taillens','obj:Object170':'red','r_tailight':'red','ind_tailighjt':'chrome','indicator_signal':'lens',
 'windows_glass':'glass','glass_decal':'drop','material_34':'drop','Material_22':dark,'decal_int':[(ends,'plate'),(lambda x,y,z:True,'drop')],
 'plastic_egg':cream,'leather_egg':cream,'black_metallic_int':dark,'black_int':trim,'seat_leather':soft,'black_second_int':dark,'leather_123_All':trim,'Material_28':soft,
 'leather':trim,'chrome_int':'chrome','Material_20':'drop','acnt_int':dark,'seatbelt':dark,'stitch':'drop','Material_25':dark,'indicator_arrow':'drop','Material_166':'drop','Material_167':'drop',
 'material':'wheel.rim','tire':'wheel.tyre','Material_18':'wheel.tyre','obj:Object009':'wheel.caliper','obj:Object098':'wheel.caliper',
 # Dark pockets behind the spokes.
 **{'obj:Object'+n:'wheel.dark' for n in ('011','090','100','108','084','092','102','110','086','094','104','112')},**{'obj:Object'+n:'wheel.rim' for n in ('085','093','103','111')},
}
