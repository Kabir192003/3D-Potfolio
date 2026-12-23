# "Toyota Hilux Revo Prerunner 2021" by Asadawut.Kaewma, with its own cabin.
credit='Toyota Hilux Revo Prerunner 2021 by Asadawut.Kaewma, CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(3.085,.3845,1.855,1.815);hollow=True;disc=.16
dark=('matte',(.014,.014,.015));cream=('matte',(.50,.49,.42));soft=('matte',(.008,.008,.009));trim=('matte',(.03,.03,.031));under=('matte',(.012,.012,.013))
wheel=lambda x,y,z:(abs(abs(x)-1.5425)<.3)&(y<.72)&(abs(z)>.55);rest=lambda x,y,z:True
table={
 'carpaint':'paint','windows_glass':'glass','glass_h':'lens','light':'lamp','r_glass':'taillens','Material_363':'red','o_glass':'amber','Material_362':'satin',
 'chrome_ext':[(wheel,'wheel.bright'),(rest,'chrome')],'black_1_ext':[(wheel,'wheel.dark'),(rest,'gloss')],'black_ext':dark,'grill_black':'gloss','logo_background':'gloss','chrome_matte':'chrome',
 'black_0':under,'plastic_matt':under,'chrome':'satin','exhuast_revo':'satin','chromium_ext':'drop','Material_359':'drop','sticker_decal':'drop','Material_26':'drop','plate_cover_titanium':'gloss','Material_361':'plate',
 'silver':'wheel.rim','Material_348':'wheel.dark','black':'wheel.dark','black_matt':'wheel.dark','HILUX_EX_WHEEL_DRUM_BRAKE_MAT':'wheel.dark','HILUX_EX_WHEEL_TYRE_SHADOW_MAT':'drop','brakepump':'wheel.caliper','tire':'wheel.tyre','Material_342':'wheel.tyre',
 'plastic_int':dark,'black_int':trim,'black_int_2':dark,'black_matte_int':dark,'seat_leather':soft,'leather_int':trim,'plastic_roof':cream,'velvet_roof':cream,'velvet_ground':dark,'black_metallic_int':soft,
 'chrome_int':'chrome','chrome_matte_int':'satin','seatbelt':dark,'material':('matte',(.12,.004,.004)),'ind_screen':soft,'Android_Auto':soft,
 **{n:'drop' for n in ('stitch_int','ind_decal','ind_1','glass_dashboard','Material_349')},
}
