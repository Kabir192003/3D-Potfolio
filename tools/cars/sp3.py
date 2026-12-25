# "Ferrari Daytona SP3 | www.vecarz.com" by vecarz, with its own cabin and engine.
credit='Ferrari Daytona SP3 by VeCarz - www.vecarz.com (vecarz), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.651,.366,0,0);hollow=True;axle='rear';owndisc=True;slim=.77
dark=('matte',(.012,.012,.013));soft=('matte',(.020,.020,.022));trim=('matte',(.034,.034,.037));rubber=('matte',(.010,.010,.011));under=('matte',(.013,.013,.014));alloy=('matte',(.20,.205,.21));screen=('matte',(.006,.010,.018));gold=('matte',(.55,.36,.02));cloth=('matte',(.014,.030,.075))
rest=lambda x,y,z:True
most={'carbon':190000,'gloss':150000,'paint':137000,'chrome':40000};inside=140000
table={
 'Carpaint':'paint','Carbon_EXT':'carbon','Metal_Black':under,'Black_Plastic':'gloss','Metal_Brushed':alloy,'Alloy_Silver':'wheel.rim','Black_GLoss':'gloss','Rubber':rubber,'Carbon_Int':trim,'Plastic_INT':trim,'Chrome':'chrome',
 'Seat_1':cloth,'Seat_2':cloth,'Seat_Belt':dark,'Leather_Alcnt':soft,'Alcantra':soft,'Black_Base':under,'Caliper':'wheel.caliper','Carbon_Int.001':trim,'Leather_Alcnt_Black':soft,
 'Glass':[(lambda x,y,z:x>0,'lens'),(rest,'taillens')],'window':'glass','Glass_int':'drop','Chrome_Engine':alloy,'Black_Mat_Int':dark,'Black_GLoss.001':'gloss','Grill':dark,'Alcantra2':dark,'Stitch':'drop','Floor':dark,'Seat_Belt_Sticker':'drop','Chrome_Red':('matte',(.30,.008,.006)),
 'Black_Base.001':under,'Exhaust':'chrome','Speaker':trim,'Leather_Dot':soft,'TYRE':'wheel.tyre','material':[(lambda x,y,z:x>0,'lamp'),(rest,'red')],'Alcantra.001':soft,'Leather':soft,'Chrome.001':'wheel.bright','Metal_INT':alloy,'Black_Plastic.001':'gloss','Metal_Brushed.001':alloy,
 'Ferrari_Logo_Side':gold,'Ferrari_Logo_Front':gold,'Plastic_INT.001':trim,'Leather_Alcnt_2':soft,'DISC':'wheel.disc','Cluster':screen,'Speaker_Door':trim,'Internal_Glass':'drop','Internal_Glass.001':'drop','Mirror':'chrome','Music':screen,'Plat':'drop','Alpha':'drop','Navigation':screen,
 'material_54':'wheel.bright','Button_tex':'drop','material_49':'drop','White':'drop','Steer_Logo':'drop','Alpha_Cluster':'drop','BREMBO':'drop','Seat_Logo':'drop',
}
