# "Mersedes-Benz s65 w222" by Black Snow (BlackSnow02), with its own cabin and no pictures. Its engine, suspension and
# underbody are parts of another game, so none of them are used.
credit='Mersedes-Benz s65 w222 by Black Snow (BlackSnow02), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(3.165,.356,1.905,1.49);hollow=True;floor=True
dark=('matte',(.010,.010,.011));trim=('matte',(.030,.030,.032));under=('matte',(.013,.013,.014));alloy=('matte',(.22,.225,.23));screen=('matte',(.006,.010,.018))
tan=('matte',(.40,.215,.125));brown=('matte',(.19,.082,.052));lining=('matte',(.40,.25,.175))
table={
 # Parts of the car before its facelift, the engine bay, and everything under the floor.
 **{'obj:sw222_'+n:'drop' for n in ('headlight_us_2013','headlight_L_2013','headlight_R_2013','exhausttip_L_amg_line','exhausttip_R_amg_line','amg_badge_2013','brabus_badge','engine','engbaycrap','strutbrace','exhaust_R','exhaust_L')},'obj:tail_lights0':'drop',
 'obj:sw222_body_sw222_main_0':under,'sw222_main':'drop',
 'obj:sw222_headlightglass':'lens','obj:sw222_headlightframe_L_2017_2_sw222_glass':'lens','obj:sw222_headlightframe_R_2017_2_sw222_glass':'lens','obj:sw222_mirror_L_sw222_glass':'lens','obj:sw222_mirror_R_sw222_glass':'lens','obj:sw222_bumper_R_amg_2017_2_sw222_glass':'taillens',
 'obj:sw222_mirror_L_sw222_signal':'amber','obj:sw222_mirror_R_sw222_signal':'amber',
 # The stars and the pipes shine; the rest of the trim is the model's black pack.
 'obj:sw222_mercedes':'chrome','obj:sw222_exhausttip':'chrome',
 **{'obj:sw222_'+n+'_sw222_main_alt_2':dark for n in ('intmirror','seat_FL_carbon','seat_FR_carbon','sunvisor','steer','dash_carbon','doorpanel_RL_wood_5','doorpanel_RR_wood_3','doorpanel_FL_carbon','doorpanel_FR_carbon','body_trim_carbon')},
 'sw222_paint':'paint','sw222_paint_2':'gloss','sw222_main_alt_2':'gloss','sw222_main_alt':'gloss','sw222_main_alt_2.005':'gloss','sw222_main_alt_2.029':'gloss','sw222_main_alt_2.028':'wheel.rim','sw222_grey053':under,
 'sw222_mblogo':'chrome','mirror.003':'chrome','sw222_amg_texture12':'chrome','sw222_amg_texture4':'plate','sw222_glass':'glass','sw222_glass.007':'glass',
 'glass.004':'taillens','sw222_vehiclelights':'red','sw222_taillight':'red','sw222_brakelight':'red','sw222_brakelight_alt':'red','sw222_reverselight':'chrome',
 'sw222_runninglight':'lamp','sw222_foglight':'lamp','sw222_amg_texture9.001':'lamp','sw222_signal_L':'lamp','sw222_headlight':'lamp','sw222_off':'amber',
 'sw222_amg_texture28':tan,'sw222_interior':tan,'sw222_amg_texture30':brown,'sw222_amg_texture17':brown,'sw222_ammg_alcantara':lining,
 'sw222_amg_texture26':dark,'sw222_amg_texture8':dark,'sw222_amg_texture21':dark,'sw222_amg_texture46':alloy,'sw222_amg_texture27':[(lambda x,y,z:x<-1.5,'gloss'),(lambda x,y,z:True,alloy)],'sw222_amg_texture31':alloy,'sw222_amg_texture26_alt':trim,'sw222_amg_texture1':trim,'sw222_amg_texture29':trim,'sw222_red':dark,
 'etk800_screen':screen,'vivace_gauges_screen':screen,
 'Scene_-_Root.001':'wheel.tyre','amdb11_caliper.001':'wheel.caliper','amdb11_brake.001':'wheel.disc','amdb11_misc_chrome.001':'wheel.dark','amdb11_misc.001':'wheel.dark',
 **{n:'drop' for n in ('gavril_v8','etk_engine_i6','steeringwheel_ok.0','tail_lights0.17','sw222_vehiclelights_alt','sw222_runninglight_alt','sw222_signal_R','sw222_signal_L_alt','sw222_signal_R_alt','sw222_amg_texture15','sw222_amg_texture24','sw222_amg_texture9','sw222_off2','sw222_amg_texture11','amdb11_badging.002','primary.042','primary.102','sw222_brabus')},
}
