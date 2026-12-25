# "Jeep Wrangler Adventure Rubicon | www.vecarz.com" by vecarz, after a model by MattDoesBlender, without doors and roof.
# Licence: CC BY-NC-SA 4.0. The converted files carry the same licence.
credit='Jeep Wrangler Adventure Rubicon by vecarz, after MattDoesBlender, CC BY-NC-SA 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='+y';real=(3.008,.4155,0,0);hollow=True;disc=.17
dark=('matte',(.012,.012,.013));soft=('matte',(.022,.022,.024));trim=('matte',(.034,.034,.036));under=('matte',(.013,.013,.014));leather=('matte',(.017,.017,.018));rubber=('matte',(.010,.010,.011));screen=('matte',(.006,.010,.018))
rest=lambda x,y,z:True
table={
 'vehicle_generic_smallspecmap_PRIMARY.004':'paint','vehicle_generic_smallspecmap':'paint','black.038':soft,'black.037':dark,'dash_plastic01':trim,'t_engine_d':'drop','tdu2_leather2':dark,'org_grain_004_w_INTERIOR_TRIM':leather,
 'darkgrey2':trim,'vehicle_generic_smallspecmap_SECONDARY.010':'wheel.caliper','mix2':'wheel.dark',
 **{'wheel_01_diff'+n:'wheel.tyre' for n in ('.002','.005','.009','.011')},**{'wheel_01_diff'+n:'wheel.rim' for n in ('.001','.004','.008','.010')},**{'wheel_01_diff_WHEEL'+n:'wheel.bright' for n in ('','.001','.002','.003','.006','.007','.008','.009')},
 't_tyre_d':rubber,'t_rim_d':'satin','t_light_d.003':'chrome','univ-glass':[(lambda x,y,z:x>1.4,'lens'),(lambda x,y,z:x<-1.6,'taillens'),(rest,'glass')],'t_light_d.001':'red','t_light_d':'lamp','t_light_d.002':'amber','192364':'lamp',
 'carpet02_c_mip0':dark,'t_logo_d':'satin','t_grid_a_d':trim,'cloth02_darkgrey':soft,'cloth09':dark,'alcantara_diff_DASHBOARD':dark,'t_cabin_d':trim,'t_grid_d_d':dark,'grey':trim,'t_logo_a_d':'satin','vehicle_licenseplate':'plate',
 'script_rt_dials_race.001':screen,'script_rt_dials_race':screen,'black.039':dark,'t_grid_c_d':dark,'T_Dashboard_E':screen,'t_grid_b_d':dark,'t_grid_f_d':dark,
}
