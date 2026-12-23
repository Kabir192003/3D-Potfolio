# "FREE // Honda E (Detailed Interior) 2021" by Alex Murias (Xlay3D), with its own cabin.
credit='Honda E (Detailed Interior) 2021 by Alex Murias (Xlay3D), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-x';real=(2.538,.3155,1.752,1.43);hollow=True;disc=.15
dark=('matte',(.012,.012,.013));soft=('matte',(.02,.02,.022));trim=('matte',(.035,.035,.037));cloth=('matte',(.2,.2,.21));grey=('matte',(.09,.092,.098));cream=('matte',(.5,.5,.48));wood=('matte',(.12,.062,.03));under=('matte',(.01,.01,.011))
tail=lambda x,y,z:x<0;rest=lambda x,y,z:True
wheel=lambda x,y,z:(abs(abs(x)-1.265)<.34)&(y<.68)&(abs(z)>.45)
table={
 'CarPaintWhite':'paint','CarPaintBlack':'gloss','WindowsBlackSticker':'gloss','CameraPlasticMaterial1':'gloss','CameraPlasticMaterial2':'gloss','CameraLens_BlackShiny':'gloss','CamerasCristal':'lens',
 'ExteriorHeadLightsGlass':'lens','HeadLampGlasses':[(tail,'taillens'),(rest,'lens')],'MainHeadLightGlass':'lens','RearLampInteriorGlasses':'lens','LedFrontLight':'lamp','LedRearLight':'red','BackRedReflectors':'taillens','ChromedReflectors':'chrome',
 'EmissiveLogo':'chrome','BlueDetailLogos':'gloss','ChromeLogos':[(wheel,'wheel.bright'),(rest,'chrome')],'FullChrome':'chrome','Matricula':'plate','RearWhipper':dark,'BlackNoSplecular':dark,'Plastic25':dark,'CarUnderBlack':under,
 'Cristal':'glass','CristalTintado':'glass','HeatedLinesRearWindshield':'drop','RetroGlass':'gloss',
 'Rims':'wheel.rim','ChromeRims':'wheel.bright','Pneumatic':'wheel.tyre',
 'Plastic45':soft,'SewsGolden':'drop','SewsWhite':'drop','SteeringWheel':dark,'Buttons-Detailtext':dark,'DashPatternPlastic':soft,'WhiteClothCouches':cloth,'GrayClothCouches':grey,'WhitePlastic':cream,'RoofCloth':cream,'InteriorWood':wood,
 'BlackPlasticShiny':dark,'Rubber':dark,'CarpetSpecial':dark,'InteriorFloor':trim,'SpeakerRack':soft,'SeatBelt':dark,'Pedales':trim,'Chrome15':'chrome','WhiteMetalShiny':[(lambda x,y,z:y>1.42,'chrome'),(rest,cream)],'RoofLights':cream,'RetroScreens':dark,'ScreenTexture':dark,'CenterBigScreen':'drop','CenterRetro':dark,
 'Xlay3d':'drop','SombraSuelo':'drop',
}
