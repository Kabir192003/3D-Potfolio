// Who made each car's 3D model: [title, Sketchfab id, author, licence]. CC BY 4.0 unless it says otherwise. Shown in the garage.
const models={
 g63:['Mercedes G-class 2018','d3ae2fdd64d143ecb0b6e92b5be682e6','Burak Ozkan (arquitectoos)'],
 fortuner:['Toyota Fortuner 2021','a70b997f11b7482e9affbf318a508f85','Asadawut.Kaewma'],
 everest:['Ford Everest Sport 2023','c37bec0353a94f90a3acbe09ceb3aecf','Asadawut.Kaewma'],
 ranger:['Ford Ranger Next-Gen 2023 Sport','e93ac097ee9a46a4a9decca9aceed03c','Asadawut.Kaewma'],
 hilux:['Toyota Hilux Revo Prerunner 2021','04ae6d8e07e84f55a9e1d7e3261be171','Asadawut.Kaewma'],
 hondae:['Honda E (Detailed Interior) 2021','814cf3f8cfd64594b1c4f96e873c3cef','Alex Murias (Xlay3D)'],
 mclaren:['Mclaren-765lt ( With Windows ) V2','cc1876d0179b42aeb31e004c01a857da','Sloftm_Carz (SLBofficial)'],
 gls:['Mersedes- Benz GLS','6f8ad7f1624e42c58b4e9525cc45c8be','Black Snow (BlackSnow02)'],
 s65:['Mersedes-Benz s65 w222','f42d9d13b0404b5b9a2302a4c590a94d','Black Snow (BlackSnow02)'],
 defender:['Land Rover Defender 110','0048bbc91b0f4c4289533e08de716806','hartwelkisaka'],
 wrangler:['Jeep Wrangler Adventure Rubicon','aae5b65c544d40a4b8eaf95d907e67cd','vecarz, after MattDoesBlender','by-nc-sa'],
 m4:['BMW M4 G82 Coupe ( Free + High-Detail )','8704e302e4214c849bc607edb294be8a','Sloftm_Carz (SLBofficial)'],
 csl:['BMW M4csl','b53782a00cc240a191d5d7d005af1423','Mpgs.studio3DModels (mpgs.studio)'],
 rs7:['Audi Rs7 Keyvany (Free)','69ae23d5cc5048518fb058ff9a4ea543','Ermakov','by-nc'],
 gt3rs:['Porsche 911 GT3 RS Weissach','549c25c48c474274be5373f1f2fe20a8','VTDAT23'],
 sp3:['Ferrari Daytona SP3','0e2db7979f52452f8705e3ae2068e99d','VeCarz - www.vecarz.com (vecarz)']
}
const link=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener">'+text+'</a>'
export const credits=Object.fromEntries(Object.entries(models).map(([id,[title,uid,by,terms='by']])=>[id,title+' by '+link('https://sketchfab.com/3d-models/'+uid,by)+', '+link('https://creativecommons.org/licenses/'+terms+'/4.0/','CC '+terms.toUpperCase()+' 4.0')+', repainted and simplified']))

// Recordings of real engines: [what, link on Wikimedia Commons or Freesound, who]. CC BY 3.0, or CC0 where it says so.
const at='https://commons.wikimedia.org/wiki/File:'
const takes={
 m4:['BMW M4 Competition','BMW_M4_Competition_-_engine_and_exhaust_sound_(YouTube_cURoZmhp53c).opus','LA VLOGS'],
 m3:['BMW M3 (G80) Competition','BMW_M3_(G80)_Competition_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_qv_a5bJeFPg).opus','FiExhaust'],
 mclaren:['McLaren 765LT','McLaren_765LT_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_oBSbWk46miI).opus','FiExhaust'],
 rs7:['Audi RS7','Audi_RS7_-_engine_and_exhaust_sound_(YouTube_yhPxJkpXjcc).opus','Mehmet AÇIKBAŞ'],
 defender:['Land Rover Defender','Land_Rover_Defender_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_WBXa7ncTz1A).opus','FiExhaust'],
 sp3:['Ferrari Daytona SP3','Ferrari_Daytona_SP3_with_Novitec_exhaust_-_engine_and_exhaust_sound_(YouTube_owXTB3BlLX4).opus','NOVITEC'],
 g63:['Mercedes-Benz G63','Mercedes-Benz_G63_-_engine_and_exhaust_sound_(YouTube_gQpcuxAI_6U).opus','DEXi'],
 hilux:['Toyota Hilux diesel','https://freesound.org/s/379914/','Alex_hears_things',true],
 s63:['Mercedes-Benz S 63 AMG','Mercedes-Benz_S63_AMG_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_BVp7JsiPc84).opus','FiExhaust'],
 huayra:['Pagani Huayra (AMG V12)','Pagani_Huayra_-_engine_and_exhaust_sound_(YouTube_FbglaI_pVV8).opus','TvdL Films'],
 gt3rs:['Porsche 911 GT3 RS','Porsche_911_GT3_RS_-_engine_and_exhaust_sound_(YouTube_hpwTF8TXcaA).opus','NEW CARS 2015 Official'],
 c63:['Mercedes-Benz C 63 AMG','Mercedes-Benz_C_63_AMG_(W205)_-_engine_and_exhaust_sound_(YouTube_vF6zks1NLtI).opus','cabal_89']
}
// Which recordings each car is heard with.
export const tapes={m4:['m4'],csl:['m3','m4'],mclaren:['mclaren'],rs7:['rs7'],defender:['defender'],wrangler:['defender'],sp3:['sp3'],hilux:['hilux'],fortuner:['hilux'],g63:['g63'],gls:['c63','s63'],s65:['huayra'],gt3rs:['gt3rs']}
const heard=k=>{const [what,file,who,free]=takes[k];return link(free?file:at+encodeURI(file),what)+' by '+who+', '+(free?'CC0':link('https://creativecommons.org/licenses/by/3.0/','CC BY 3.0'))}
for(const id in tapes)credits[id]+='. Engine sound cut from '+tapes[id].map(heard).join(' and ')
