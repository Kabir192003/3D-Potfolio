// Who made each car's 3D model: [title, Sketchfab id, author]. All are CC BY 4.0. Shown in the garage.
const models={
 mini:['Mini Cooper S','b262744901a04cda823f17289d1a4847','cenobyte'],
 g63:['Mercedes G-class 2018','d3ae2fdd64d143ecb0b6e92b5be682e6','Burak Ozkan (arquitectoos)'],
 raptor:['PICKUP FORD RAPTOR R','4488b718abbb43c793b19ff30d3f703a','Akashi (akashi.3d)'],
 huracan:['Lamborghini Huracan Evo','f72666fc65d548798482044124286642','Ricardo_PG (RickPG001)']
}
const link=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener">'+text+'</a>'
export const credits=Object.fromEntries(Object.entries(models).map(([id,[title,uid,by]])=>[id,title+' by '+link('https://sketchfab.com/3d-models/'+uid,by)+', '+link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+', repainted and simplified']))
