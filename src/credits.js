// Who made each car's 3D model: [title, Sketchfab id, author]. All are CC BY 4.0. Shown in the garage.
const models={
 g63:['Mercedes G-class 2018','d3ae2fdd64d143ecb0b6e92b5be682e6','Burak Ozkan (arquitectoos)'],
 fortuner:['Toyota Fortuner 2021','a70b997f11b7482e9affbf318a508f85','Asadawut.Kaewma'],
 everest:['Ford Everest Sport 2023','c37bec0353a94f90a3acbe09ceb3aecf','Asadawut.Kaewma'],
 ranger:['Ford Ranger Next-Gen 2023 Sport','e93ac097ee9a46a4a9decca9aceed03c','Asadawut.Kaewma'],
 hilux:['Toyota Hilux Revo Prerunner 2021','04ae6d8e07e84f55a9e1d7e3261be171','Asadawut.Kaewma'],
 hondae:['Honda E (Detailed Interior) 2021','814cf3f8cfd64594b1c4f96e873c3cef','Alex Murias (Xlay3D)'],
 mclaren:['Mclaren-765lt ( With Windows ) V2','cc1876d0179b42aeb31e004c01a857da','Sloftm_Carz (SLBofficial)'],
 gls:['Mersedes- Benz GLS','6f8ad7f1624e42c58b4e9525cc45c8be','Black Snow (BlackSnow02)'],
 s65:['Mersedes-Benz s65 w222','f42d9d13b0404b5b9a2302a4c590a94d','Black Snow (BlackSnow02)']
}
const link=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener">'+text+'</a>'
export const credits=Object.fromEntries(Object.entries(models).map(([id,[title,uid,by]])=>[id,title+' by '+link('https://sketchfab.com/3d-models/'+uid,by)+', '+link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+', repainted and simplified']))
