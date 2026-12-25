// Printed matter of the city: posters, the fronts of vending machines and the boards over the shops.
// All drawn here, into the right half of the sign atlas (2048 by 2048, see posterUV and friends).
// Shops in the order of the rooms in textures/city/rooms.
export const shopNames=[['24H MART','コンビニ・毎日営業','#f4f6f8','#1565c0','#e53935'],['RIN FASHION','WOMEN + MEN','#1b1b1d','#f3ead9','#c9a46a'],['SORA BOOKS','本と雑誌','#234a3d','#f5eed9','#e0b84c'],['TORA RAMEN','とら ラーメン','#b3221c','#fff3d8','#ffc83d'],['KUMO COFFEE','ROASTED DAILY','#2b3a33','#f1e8d6','#c98e4b'],['くすり DRUGS','薬・化粧品・日用品','#fdf3d0','#d7263d','#f29f05'],['NEON ARCADE','ゲームセンター','#1a1035','#ff5fb0','#4de3ff'],['HANA FLOWERS','花とみどり','#f3efe6','#4b7a45','#d9628a'],['KAMI HAIR','美容室 CUT & COLOUR','#e9e7e2','#23272b','#9a8c7a'],['KAZE SPORTS','スニーカー・ウェア','#101418','#f6f7f8','#ff6a1f'],['MOMO SWEETS','和菓子','#f7d9df','#a33a56','#fff6f0'],['UMI SUSHI','寿司・さかな','#14304f','#f7f3e8','#d8433a']]
export function prints(c,face){
 let n=7;const r=()=>(n=(n*16807)%2147483647)/2147483647,R=(a,b)=>a+(b-a)*r(),{PI}=Math
 const text=(s,x,y,k,col,w,font=face,weight=900)=>{c.fillStyle=col;c.font=`${weight} ${k}px ${font}`;c.fillText(s,x,y,w)}
 const lines=(x,y,w,k,col,count)=>{c.fillStyle=col;for(let i=0;i<count;i++)c.fillRect(x,y+i*k*1.9,w*R(.55,1),k)}
 const sky=(x,y,w,h,...cols)=>{const g=c.createLinearGradient(0,y,0,y+h);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));c.fillStyle=g;c.fillRect(x,y,w,h)}
 const disc=(x,y,k,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,k,0,2*PI);c.fill()}
 const hills=(x,y,w,h,col,k)=>{c.fillStyle=col;c.beginPath();c.moveTo(x,y+h);for(let i=0;i<=16;i++)c.lineTo(x+w*i/16,y+k*(.5+.5*Math.sin(i*.7+R(0,1.2))));c.lineTo(x+w,y+h);c.fill()}
 const titles=[['SUMMER FES','夏まつり 8.16'],['TSUKI FILMS','月のひかり'],['ICED COFFEE','280'],['FERRY','みなと - 島'],['LIVE','8.31 HARBOUR HALL'],['SALE','50% OFF'],['NIGHT MARKET','夜市 毎週金曜'],['STARVIEW','HOTEL + SPA'],['ラーメン','特製 780'],['CITY RUN','10 KM 11.3'],['花火大会','FIREWORKS 8.2'],['NEW ALBUM','YORU'],['SKIN CARE','うるおい'],['CAMERA','OLD + NEW'],['TRAIN PASS','一日 600'],['MUSEUM','光と影']]
 const inks=[['#ff7a3c','#ffd76a','#1d2b53'],['#0b1430','#3d4f8f','#f3e9c9'],['#6b4226','#d9b38c','#fffaf0'],['#bfe6f5','#2f86c6','#ffffff'],['#17111f','#d02f6b','#ffe14d'],['#e6002d','#ffffff','#ffef3e'],['#20143a','#ff8c42','#ffe9b0'],['#f2ece0','#c6a15b','#2a3540'],['#7d1912','#ffb327','#fff4dd'],['#f6f7f8','#1fb6a6','#14202b'],['#060b22','#ff5d8f','#ffd23f'],['#e9e4d8','#3a3a3c','#e4572e'],['#f9dfe4','#f3a6b8','#7a3148'],['#d9d4c7','#26282b','#b9402f'],['#ffffff','#0a7d4b','#133027'],['#2f3336','#c8c2b4','#f5f1e6']]
 titles.forEach(([a,b],i)=>{
  const x=i%8*256,y=Math.floor(i/8)*362,[p,q,k]=inks[i];c.save();c.beginPath();c.rect(x,y,256,362);c.clip();sky(x,y,256,362,p,i%3?p:q,q)
  if(i%4===0||i===10){disc(x+128,y+140,74,k);for(let j=0;j<22;j++){const t=j/22*2*PI;c.strokeStyle=q;c.lineWidth=5;c.beginPath();c.moveTo(x+128+84*Math.cos(t),y+140+84*Math.sin(t));c.lineTo(x+128+R(100,150)*Math.cos(t),y+140+R(100,150)*Math.sin(t));c.stroke()}hills(x,y+190,256,172,p,40)}
  else if(i%4===1){disc(x+176,y+84,40,k);hills(x,y+150,256,212,q,60);hills(x,y+206,256,160,p,44);for(let j=0;j<9;j++){c.fillStyle=k;c.globalAlpha=.75;c.fillRect(x+R(10,240),y+R(230,300),3,R(8,30))}c.globalAlpha=1}
  else if(i%4===2){c.fillStyle=k;c.beginPath();c.moveTo(x+72,y+96);c.lineTo(x+184,y+96);c.lineTo(x+166,y+248);c.lineTo(x+90,y+248);c.fill();c.fillStyle=q;c.fillRect(x+80,y+122,96,52);disc(x+128,y+148,19,p);c.fillStyle=p;c.fillRect(x+122,y+54,9,46)}
  else{for(let j=0;j<7;j++){c.fillStyle=[q,k,p][j%3];c.globalAlpha=.85;c.save();c.translate(x+R(30,226),y+R(50,240));c.rotate(R(-1,1));c.fillRect(-60,-18,120,36);c.restore()}c.globalAlpha=1;disc(x+128,y+150,46,k)}
  text(a,x+128,y+288,44,k,236);text(b,x+128,y+326,22,k,220,face,700);lines(x+30,y+16,120,4,k,2);c.restore()
 })
 // Vending machines: a lit window with three rows of drinks, buttons under every one, a coin panel and a flap.
 const bodies=['#c81d25','#eceeec','#1455b0','#20242a'],drinks=['#c22a2a','#2468b8','#2c8f4b','#e0a626','#f0f0ec','#5a3420','#1d1f22','#e87bb0','#79c6e6']
 bodies.forEach((b,i)=>{
  const x=i*256,y=724;c.fillStyle=b;c.fillRect(x,y,256,448);sky(x+14,y+16,228,214,'#ffffff','#f3f8fb','#ffffff')
  for(let j=0;j<3;j++){const y1=y+82+j*70;c.fillStyle='#b9c2c8';c.fillRect(x+14,y1,228,5);c.fillStyle='#20262b';c.fillRect(x+14,y1+5,228,9)
   for(let k=0;k<9;k++){const col=drinks[(k*5+j*4+i*3)%9],x1=x+21+k*24.4,tallCan=(k+j)%3>0,h=tallCan?52:40;c.fillStyle=col;c.fillRect(x1,y1-h,17,h);c.fillStyle='rgba(255,255,255,.55)';c.fillRect(x1+3,y1-h,3,h);c.fillStyle=drinks[(k*7+j)%9];c.fillRect(x1,y1-h*.62,17,h*.28);if(tallCan){c.fillStyle='#e9edf0';c.fillRect(x1+4,y1-h-6,9,7)}c.fillStyle=(k*3+j)%7?'#58d06a':'#e34b3d';c.fillRect(x1+3,y1+7,11,4)}}
  c.fillStyle=b;c.fillRect(x,y+246,256,202);c.fillStyle='rgba(0,0,0,.55)';c.fillRect(x+34,y+356,150,58);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(x+34,y+356,150,6)
  c.fillStyle='#c9ced1';c.fillRect(x+198,y+262,40,96);c.fillStyle='#15181b';c.fillRect(x+206,y+270,24,14);c.fillRect(x+214,y+296,8,20);c.fillStyle='#46d17a';c.fillRect(x+206,y+330,24,10)
  text(i%2?'つめたい COLD':'DRINKS のみもの',x+106,y+300,30,i===1?'#c81d25':'#ffffff',172);c.strokeStyle='rgba(0,0,0,.45)';c.lineWidth=4;c.strokeRect(x+2,y+2,252,444)
 })
 // Boards over the shops, 4.4 times as wide as high.
 shopNames.forEach(([a,b,bg,fg,mark],i)=>{
  const x=i%3*682,y=1172+Math.floor(i/3)*155;c.fillStyle=bg;c.fillRect(x,y,682,155);c.fillStyle=mark;c.fillRect(x,y+(i%2?0:141),682,14)
  if(i%3===0){disc(x+78,y+76,46,mark);disc(x+78,y+76,28,bg);disc(x+78,y+76,14,fg)}else if(i%3===1){c.fillStyle=mark;c.fillRect(x+36,y+34,84,84);c.fillStyle=bg;c.fillRect(x+54,y+52,48,48);disc(x+78,y+76,14,fg)}else{disc(x+62,y+76,36,mark);disc(x+96,y+76,36,fg)}
  text(a,x+400,y+64,78,fg,500);text(b,x+400,y+118,28,fg,480,face,700)
 })
 // Two boards for the gates of Akari Lane, in the two places left in the shop grid.
 for(const [i,bg,fg] of [[10,'#a5141c','#fff3d8'],[11,'#14161c','#ffcf5a']]){const x=i%3*682,y=1172+Math.floor(i/3)*155;c.fillStyle=bg;c.fillRect(x,y,682,155);c.strokeStyle=fg;c.lineWidth=5;c.strokeRect(x+9,y+9,664,137);text('あかり横丁',x+246,y+82,88,fg,430);text('AKARI',x+566,y+58,46,fg,190);text('LANE',x+566,y+104,46,fg,190)}
 // Upright banners in front of shops: a coloured cloth with a word in a darker border.
 ;[['営業中','#d01c22','#ffffff','いらっしゃいませ'],['特別価格','#ffcf17','#0a7fc2','本日かぎり'],['生ビール','#f7f3e8','#c5161d','冷えてます'],['ラーメン','#101317','#ffcf2e','自家製麺'],['大売出し','#0c7f86','#fff6d8','年に一度'],['たこ焼き','#f06a12','#fff8ea','できたて'],['新装開店','#ffffff','#d6245f','ありがとう'],['焼き鳥','#8d1216','#ffe3a3','炭火']].forEach(([a,b,k,small],i)=>{
  const x=1024+i*128,y=724,n=a.length,q=Math.min(92,300/n);c.fillStyle=b;c.fillRect(x,y,128,448);c.fillStyle=k;c.fillRect(x,y,128,46);text(small,x+64,y+25,17,b,118,face,800)
  ;[...a].forEach((w,j)=>{const cy=y+242+(j-(n-1)/2)*q;if(w==='ー'){c.save();c.translate(x+64,cy);c.rotate(PI/2);text(w,0,0,q*.96,k);c.restore()}else text(w,x+64,cy,q*.98,k)});c.fillStyle=k;c.fillRect(x,y+418,128,8)
 })
 // Three pennants of the city for the lamp posts, in the last three places of the banner row.
 ;[['#0f8f98','#ffffff','#ff4f8b'],['#ff4f8b','#ffffff','#0f8f98'],['#f4f1ea','#0f6f7a','#ff7a3c']].forEach(([b,k,m],i)=>{
  const x=1664+i*128,y=724;c.fillStyle=b;c.fillRect(x,y,128,448);disc(x+64,y+70,38,k);disc(x+76,y+60,34,b);c.fillStyle=m;c.fillRect(x,y+404,128,44);c.save();c.translate(x+64,y+252);c.rotate(PI/2);text('HOSHIMI',0,0,66,k,268);c.restore();text('星見市',x+64,y+427,28,k,110)
 })
 // Square light boxes and menu boards: a wave with a smile, a fish, a bowl, a moon, a cat, a cup and two menus.
 const mark=[['#ffe23a','#23425e'],['#0f4f9e','#ffffff'],['#d4231f','#fff0cf'],['#1b1838','#ffe08a'],['#ffffff','#e2572b'],['#1f7a55','#fff6de'],['#17191c','#f4ead2'],['#f3e6c8','#5a2a18']]
 mark.forEach(([b,k],i)=>{
  const x=i*256,y=1792,X=x+128,Y=y+128,arc=(cx,cy,r,a,e,w=12)=>{c.strokeStyle=k;c.lineWidth=w;c.lineCap='round';c.beginPath();c.arc(cx,cy,r,a,e);c.stroke()};c.fillStyle=b;c.fillRect(x,y,256,256)
  if(i===0){arc(X,Y,92,0,2*PI,10);disc(X-30,Y-26,11,k);disc(X+30,Y-26,11,k);for(const h of [18,44])for(let j=0;j<4;j++)arc(X-54+j*36,Y+h,18,j%2?PI:0,j%2?0:PI,9)}
  else if(i===1){c.fillStyle=k;c.beginPath();c.ellipse(X-10,Y-14,74,38,0,0,2*PI);c.fill();c.beginPath();c.moveTo(X+50,Y-14);c.lineTo(X+100,Y-52);c.lineTo(X+100,Y+24);c.fill();disc(X-52,Y-24,8,b);text('さかな',X,Y+82,54,k,220)}
  else if(i===2){c.fillStyle=k;c.beginPath();c.arc(X,Y,84,0,PI);c.fill();c.fillRect(X-40,Y+72,80,18);for(const j of [-34,0,34])arc(X+j,Y-44,20,-PI/2,PI/2,9)}
  else if(i===3){disc(X-14,Y-18,66,k);disc(X+16,Y-32,58,b);text('スナック月',X,Y+88,42,k,230)}
  else if(i===4){disc(X,Y+14,72,k);c.fillStyle=k;for(const j of [-1,1]){c.beginPath();c.moveTo(X+j*70,Y-6);c.lineTo(X+j*62,Y-88);c.lineTo(X+j*12,Y-50);c.fill()}disc(X-26,Y+4,9,b);disc(X+26,Y+4,9,b);disc(X,Y+30,7,b)}
  else if(i===5){c.fillStyle=k;c.fillRect(X-54,Y-50,92,92);arc(X+46,Y-6,24,-PI/2,PI/2,13);text('喫茶',X,Y+84,52,k)}
  else{text(i===6?'本日のおすすめ':'お品書き',X,y+34,32,i===6?'#ffd76a':'#a8201a',230);for(let j=0;j<6;j++){c.fillStyle=k;c.globalAlpha=.85;c.fillRect(x+26,y+68+j*29,R(80,130),9);c.fillRect(x+192,y+68+j*29,36,9);c.globalAlpha=1}}
 })
}
