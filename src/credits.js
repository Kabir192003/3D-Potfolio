// Who made each car's 3D model: [Sketchfab id, author, licence]. CC BY 4.0 unless it says otherwise. Shown in the garage.
const models={
 g63:['d3ae2fdd64d143ecb0b6e92b5be682e6','Burak Ozkan (arquitectoos)'],
 fortuner:['a70b997f11b7482e9affbf318a508f85','Asadawut.Kaewma'],
 everest:['c37bec0353a94f90a3acbe09ceb3aecf','Asadawut.Kaewma'],
 ranger:['e93ac097ee9a46a4a9decca9aceed03c','Asadawut.Kaewma'],
 hilux:['04ae6d8e07e84f55a9e1d7e3261be171','Asadawut.Kaewma'],
 hondae:['814cf3f8cfd64594b1c4f96e873c3cef','Alex Murias (Xlay3D)'],
 mclaren:['cc1876d0179b42aeb31e004c01a857da','Sloftm_Carz (SLBofficial)'],
 gls:['6f8ad7f1624e42c58b4e9525cc45c8be','Black Snow (BlackSnow02)'],
 s65:['f42d9d13b0404b5b9a2302a4c590a94d','Black Snow (BlackSnow02)'],
 defender:['0048bbc91b0f4c4289533e08de716806','hartwelkisaka'],
 wrangler:['aae5b65c544d40a4b8eaf95d907e67cd','vecarz, after MattDoesBlender','by-nc-sa'],
 m4:['8704e302e4214c849bc607edb294be8a','Sloftm_Carz (SLBofficial)'],
 csl:['b53782a00cc240a191d5d7d005af1423','Mpgs.studio3DModels (mpgs.studio)'],
 rs7:['69ae23d5cc5048518fb058ff9a4ea543','Ermakov','by-nc'],
 gt3rs:['549c25c48c474274be5373f1f2fe20a8','VTDAT23'],
 sp3:['0e2db7979f52452f8705e3ae2068e99d','VeCarz - www.vecarz.com (vecarz)']
}
const link=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener">'+text+'</a>'
export const credits=Object.fromEntries(Object.entries(models).map(([id,[uid,by,terms='by']])=>[id,'3D model by '+link('https://sketchfab.com/3d-models/'+uid,by)+', '+link('https://creativecommons.org/licenses/'+terms+'/4.0/','CC '+terms.toUpperCase()+' 4.0')+', repainted, simplified and without its badges']))

// Recordings of real engines: [link on Wikimedia Commons, who]. CC BY 3.0. Their full titles are in licenses/sounds.txt.
const at='https://commons.wikimedia.org/wiki/File:'
const takes={
 m4:['BMW_M4_Competition_-_engine_and_exhaust_sound_(YouTube_cURoZmhp53c).opus','LA VLOGS'],
 m3:['BMW_M3_(G80)_Competition_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_qv_a5bJeFPg).opus','FiExhaust'],
 mclaren:['McLaren_765LT_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_oBSbWk46miI).opus','FiExhaust'],
 rs7:['Audi_RS7_-_engine_and_exhaust_sound_(YouTube_yhPxJkpXjcc).opus','Mehmet AÇIKBAŞ'],
 defender:['Land_Rover_Defender_with_Fi_Exhaust_-_engine_and_exhaust_sound_(YouTube_WBXa7ncTz1A).opus','FiExhaust'],
 sp3:['Ferrari_Daytona_SP3_with_Novitec_exhaust_-_engine_and_exhaust_sound_(YouTube_owXTB3BlLX4).opus','NOVITEC'],
 g63:['Mercedes-Benz_G63_-_engine_and_exhaust_sound_(YouTube_gQpcuxAI_6U).opus','DEXi'],
 huayra:['Pagani_Huayra_-_engine_and_exhaust_sound_(YouTube_FbglaI_pVV8).opus','TvdL Films'],
 gt3rs:['Porsche_911_GT3_RS_-_engine_and_exhaust_sound_(YouTube_hpwTF8TXcaA).opus','NEW CARS 2015 Official'],
 c63:['Mercedes-Benz_C_63_AMG_(W205)_-_engine_and_exhaust_sound_(YouTube_vF6zks1NLtI).opus','cabal_89']
}
// Which recordings each car is heard with.
export const tapes={m4:['m4'],csl:['m3'],mclaren:['mclaren'],rs7:['rs7'],defender:['defender'],wrangler:['defender'],sp3:['sp3'],g63:['g63'],gls:['c63'],s65:['huayra'],gt3rs:['gt3rs']}
const heard=k=>{const [file,who]=takes[k];return link(at+encodeURI(file),'a recording')+' by '+who+', '+link('https://creativecommons.org/licenses/by/3.0/','CC BY 3.0')}
for(const id in tapes)credits[id]+='. Engine sound cut from '+tapes[id].map(heard).join(' and ')
