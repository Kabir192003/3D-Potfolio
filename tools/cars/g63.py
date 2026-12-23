# "Mercedes G-class 2018" by Burak Ozkan (arquitectoos).
credit='Mercedes G-class 2018 by Burak Ozkan (arquitectoos), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.89,.396,1.931,1.97);cabin=True
table={
 'base_nardo':'paint','frendisk':'wheel.tyre','Material.014':'wheel.rim','Material.013':'wheel.disc','Material.007':'wheel.caliper',
 # Black trim along the roof, and the indicators on the front wings.
 'Material.012':[(lambda x,y,z:(x>1.2)&(y<1.55),'amber'),(lambda x,y,z:True,'gloss')],
 'Material.010':'satin','yanta':'gloss','onzgara':'grille','Material.011':'chrome','Material.009':'chrome','Material.015':'chrome',
 'arka_stop':'taillens','arkaled':'red','Material.021':'matte','Material.022':'matte','Material.019':'gloss','Material.016':'matte',
 'fari':'satin','farcerceve':'gloss','farcam':'lens','far-led':'lamp','farmetal':'chrome','ayna':'chrome','material':'glass','Material.020':'glass',
 'Material.025':'matte','Material.026':'plate',
}
