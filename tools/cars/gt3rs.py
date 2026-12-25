# "Porsche 911 GT3 RS Weissach" by VTDAT23, with its own cabin and clear names for its materials. Its stickers are
# pictures on loose sheets, so they are left out.
credit='Porsche 911 GT3 RS Weissach by VTDAT23, CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.457,.352,0,0);hollow=True;floor=True;axle='rear';owndisc=True;slim=.83
dark=('matte',(.012,.012,.013));soft=('matte',(.020,.020,.022));trim=('matte',(.034,.034,.037));alloy=('matte',(.20,.205,.21));screen=('matte',(.006,.010,.018));gold=('matte',(.42,.27,.05))
rest=lambda x,y,z:True
table={
 'CarPaint_flake':'paint','Carbonblack_coat':'carbon','Smooth_plastic':dark,'RIM_chrome':'wheel.rim','RIM_chrome.001':trim,'ext_Wheel_brake_caliper':'wheel.caliper','EXT_disc':'wheel.disc','EXT_Tyre':'wheel.tyre',
 'EXT_RIM_CHROME':'wheel.dark','EXT_RIM_PLASTIC':'wheel.dark','EXT_RIM_CAP':'wheel.dark','EXT_CHROME':[(lambda x,y,z:abs(x)>1.0,'chrome'),(rest,alloy)],'EXT_PLASTIC_GLOSS':'gloss','EXT_BLACK_MISC':dark,'EXT_EXHAUST':'chrome',
 'EXT_GLASS':[(lambda x,y,z:x>0,'lens'),(rest,'taillens')],'EXT_GLASS_NM':'lens','EXT_WINDOW':'glass','INT_WINDOW':'drop','EXT_PLASTIC':'gloss','EXT_GLASS_RED':'taillens','Wheel_Paint_Red_62':'chrome','Wheel_Paint_Red_61':'plate',
 'EXT_BADGE_PORSCHE':gold,'EXT_HL_DRL':'lamp','Headlight_led':[(lambda x,y,z:x>0,'lamp'),(rest,'drop')],'frontlight':'lamp','EXT_EMISSIVE_BULB.2':'chrome','EXT_EMISSIVE_STRIP':[(lambda x,y,z:x>0,'lamp'),(rest,'chrome')],'Tailght_EMISSIVE':'red','EXT_TL_THIRD_BRAKE':'red',
 'EXT_DEFROST':'drop','ext_Body_Paint':'gloss','MIRROR_PLACEMENT':'chrome','Material.001':'gloss','EXT_GRILL':dark,'ext_Decal_Paint':'drop','EXT_DECAL_REAR':'drop','EXT_DECAL_2':'drop','EXT_Logo_Weissach':'drop',
 'Seat_leather_2':soft,'Seat_leather_2.001':soft,'INT_PLASTIC':dark,'INT_PLASTIC_GLOSS':'gloss','INT_CHROME_BLACK':trim,'INT_FABRIC':dark,'int_leather_paint4':alloy,'Carpet_pattern':dark,'INT_CHROME':alloy,'INT_CLUSTER_COLOR':trim,'INT_Stitching_2':'drop',
 'int_leather_paint2':dark,'INT_CLUSTER_SIDE':screen,'int_leather_paint6':soft,'INT_METAL_KNOB_DETAIL':alloy,'int_leather_paint1':soft,'INT_DECALS':'drop','INT_PLASTIC_COLOR':trim,'INT_SPEAKER':trim,'INT_PLASTIC_RED':('matte',(.30,.008,.006)),'INT_GLASS':screen,
 'int_light_paint1':trim,'int_leather_paint3':dark,'INT_CLUSTER_ALPHA':screen,'INT_DOMELIGHT':trim,'INT_STITCH':'drop','INT_DECAL_2':'drop','INT_DECAL_SHIFTER':'drop','INT_CLUSTER_NEEDLE_EMISSIVE':'drop','int_Decal_Paint':'drop','INT_CLUSTER_SHIFT':'drop','INT_GRILL_AT':dark,'INT_CLUSTER_WARNING_LIGHTS':'drop','INT_CLUSTER':screen,'INT_GPS':screen,
}
