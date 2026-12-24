# "Mersedes- Benz GLS" by Black Snow (BlackSnow02), with its own cabin and no pictures. Its engine, suspension and
# underbody are parts of another game, so none of them are used.
credit='Mersedes- Benz GLS by Black Snow (BlackSnow02), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(3.135,.407,1.956,1.80);hollow=True;floor=True
dark=('matte',(.010,.010,.011));soft=('matte',(.020,.020,.022));trim=('matte',(.034,.034,.037));under=('matte',(.013,.013,.014));alloy=('matte',(.20,.205,.21));wood=('matte',(.040,.022,.014));screen=('matte',(.006,.010,.018))
table={
 # Other trims of the same cabin lie on top of each other: the dark wood stays.
 **{'obj:'+n:'drop' for n in ('gls_doorpanel_FR_vstav','gls_doorpanel_RL_vstav_carbon','gls_doorpanel_RR_vstav_carbon','gls_int_vstav_carbon','gls_int_vstav_black','gls_int_vstav_wood_','gls_doorpanel_RL_vstav_wood_','gls_doorpanel_RR_vstav_wood_','gls_doorpanel_RL_vstav_black','gls_doorpanel_RR_vstav_black','gls_doorpanel_RL_brown','gls_doorpanel_RR_brown','gls_doorpanel_FL_vstav','gls_dvig','gls_engine_stock','block_v8','gls_gaspedal','gls_brakepedal','gls_lettering')},
 'obj:wheel_stoc.001_gls_black':'wheel.rim','obj:wheel_stoc.002_gls_black':'wheel.rim','obj:wheel_stoc.003_gls_black':'wheel.rim','obj:wheel_stoc.004_gls_black':'wheel.rim',
 **{f'obj:wheel_stoc.00{i}_gls_kaki':'wheel.dark' for i in (1,2,3,4)},**{f'obj:wheel_stoc.00{i}_gls_shild':'wheel.bright' for i in (1,2,3,4)},
 # The panel behind the star, the plate and the mesh of the grille.
 'obj:gls_bumper_F_b.001':'plate','obj:gls_bumper_F_b.002':dark,'gls_kaki.104':'chrome',
 'obj:gls_headlightglass':'lens','obj:gls_bumper_F_b_gls_glass':'lens','obj:gls_taillightglass_L_gls_glass':'taillens','obj:gls_dash_gls_glass':screen,
 **{'obj:'+n+'_gls_kaki':'gloss' for n in ('gls_bumper_F_b','gls_bumper_R_a','gls_taillight_R','gls_taillight_L','gls_tailgatelight_R','gls_tailgatelight_L','gls_hood_1')},
 'obj:gls_headlight_L_gls_kaki':'satin','obj:gls_headlight_R_gls_kaki':'satin',
 **{'obj:'+n+'_gls_black_chrome':dark for n in ('gls_seat_FL','gls_seat_FR','gls_seats_R','gls_screen_L','gls_screen_R')},
 'gls_paint.021':'paint','gls_black_chrome.036':'chrome','gls_kaki.025':dark,'wheel_42b.038':[(lambda x,y,z:abs(z)>.72,'gloss'),(lambda x,y,z:True,trim)],
 'black_chrome.066':'chrome','gls_shild.002':'chrome','mirror.159':'chrome','gls_grille.004':'gloss','gls_glass_1.043':'glass','gls_carbonn.005':'glass',
 'etk800_glass.002':'taillens','gls_run.001':'red','gls_stop.001':'red','RearDoor.002':'red','gls_rear.001':'chrome','gls_paint_two.162':'red','gls_sigr.011':'amber','gls_sigl.011':'amber','lsiggls.001':'lamp','gls_fara.003':'lamp','gls_svet.003':'lamp',
 'gls_interior.025':soft,'gls_interior1.005':trim,'gls_torpedka1.118':trim,'gls_din.098':dark,'gls_leather_black.031':soft,'gls_leather_niz.072':under,'gls_leather_brown.092':soft,'gls_wood_black1.001':wood,'gls_wood_black.001':wood,
 'gls_ras.097':alloy,'gls_ras_on.004':trim,'gls_rgblentaa.024':('matte',(.03,.10,.15)),'gls_seatbelt.078':dark,'gls_dvd.001':screen,'gls_gauges_screen.056':screen,'gls_gps_screen.056':screen,'vehicle_paint1.035':trim,'vehicle_paint1.037':trim,'vehicle_detail2.087':trim,
 'Scene_-_Root.001':'wheel.tyre','amdb11_caliper.001':'wheel.caliper','amdb11_brake.001':'wheel.disc','amdb11_misc_chrome.001':'wheel.dark','amdb11_misc.001':'wheel.dark',
 **{n:'drop' for n in ('etk800.009','gavril_v8.001','etk800_interior.001','wheel_42a.059','gls_palitra.005','amdb11_badging.001','RearLights.003','Interior.606','etk800_lettering.001','vehicle_basic.043','vehicle_basic.046')},
}
# The importer splits some materials in two and numbers the copies anew.
for name in [n for n in table if ':' not in n and '.' in n]:
    for copy in ('.001','.002'): table.setdefault(name.rsplit('.',1)[0]+copy,table[name])
