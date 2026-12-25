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
