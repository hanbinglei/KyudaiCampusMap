// 本地生成独立 H5 地图的三张纹理。仅使用几何图元，无需照片。运行环境需有 @napi-rs/canvas。
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path');
const out=process.argv[2] || path.join(__dirname,'..');
let canvas,ctx;
function begin(w,h){canvas=createCanvas(w,h);ctx=canvas.getContext('2d');}
function save(name,type){fs.writeFileSync(path.join(out,name),canvas.toBuffer('image/'+type,95));}
function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
function dot(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();}
function poly(points,color){
  ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
// 中央图书馆。连续三层窗带按墙面长度重复。
begin(528,138);
box(0,0,528,138,'#ae6748');
for(let y=2;y<138;y+=4)for(let x=(y%8)-6;x<528;x+=13)
  box(x,y,12,3,['#bd7756','#b26e4f','#c3815f','#aa6446'][Math.abs(37*x+13*y)%4]);
for(let row=0;row<3;row++){
  const y=10+row*46;
  box(0,y-3,528,31,'#693f32');
  for(let i=0;i<24;i++){
    const x=i*22;
    box(x,y,20,23,['#425657','#546665','#46585d','#3b494d','#536164'][(i*3+row)%5]);
    box(x,y+13,20,2,'#293c43');box(x+2,y+1,2,20,'#76918f');
  }
  box(0,y+25,528,2,'#d4a076');
  for(const x of [44+row*44,308-row*22]){
    box(x,y-3,90,31,'#4b3b32');box(x+3,y,84,20,'#647879');
    for(let j=1;j<5;j++)box(x+j*18,y,2,20,'#273f45');
    box(x-2,y+22,94,4,'#83624d');
  }
}
save('atlas-facades.jpg','jpeg');
// 屋顶广场。按校区坐标布置步道、草地和种植池，非地籍边界。
begin(231,386);
box(0,0,231,386,'#dcd2ba');
for(const bed of [
  [[0,0],[126,0],[146,54],[46,101],[18,177],[0,181]],
  [[0,201],[81,174],[100,220],[72,267],[0,290]],
  [[105,239],[224,199],[231,224],[118,268]],
  [[0,303],[73,280],[102,352],[221,310],[231,391],[0,391]]
]){
  poly(bed,'#a9bb88');ctx.save();ctx.clip();
  for(let i=0;i<150;i++)dot(i*79%229,i*137%385,i%6+3,['#94aa7a','#b8c994','#869f70'][i%3]);
  ctx.restore();
}
for(let i=0;i<5;i++)box(110+i*11,265-i*4,7,4,'#a2947f');
save('library-terrace.webp','webp');
// 0° 背面、90° 向右、180° 正面、270° 向左。路线用抽象色带，不绘制企业标志及车牌。
begin(520,80);
const ink='#1f3444',sky='#80abae',blue='#28618c',ivory='#faf8ed',green='#319774';
function vehicle(frame){
  ctx.save();ctx.translate(frame*130+65,0);
  const side=frame%2,w=side?120:54,x=-w/2;
  box(x+5,8,w-10,7,ink);box(x+7,9,w-14,5,'#b9c6ca');
  box(x,13,w,52,ink);box(x+2,15,w-4,47,ivory);
  box(x+2,42,w-4,6,green);box(x+2,50,w-4,8,blue);
  box(x+2,17,w-4,24,ink);
  if(side){
    for(let i=0;i<9;i++)box(x+4+i*12,20,10,17,i%3?sky:'#547585');
    const door=frame===1?24:-43;
    for(const a of [door,door+10]){box(a,17,10,45,ink);box(a+2,21,6,31,'#4a696e');}
    for(const a of [-37,37]){dot(a,63,10,ink);dot(a,63,5,'#a1b3b7');dot(a,63,2,ink);}
    box(frame===1?55:-59,54,4,5,'#ffcb5b');
  }else{
    for(const a of [-21,11]){box(a,61,10,11,ink);box(a,52,10,5,frame?'#ffde83':'#c54834');}
    box(-22,21,44,16,sky);box(-16,15,32,7,ink);box(-11,17,22,3,'#ffc557');
    if(frame){box(-1,21,2,16,ink);for(const a of [-32,27])box(a,24,5,9,ink);}
    else for(let i=0;i<4;i++)box(-14,45+i*4,28,2,ink);
  }
  ctx.restore();
}
for(let i=0;i<4;i++)vehicle(i);
save('showa-directions.png','png');
