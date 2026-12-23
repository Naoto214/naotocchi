import {path,line} from './alpine-landmarks.mjs';
const fmt=n=>Math.round(n*10)/10;
// Glacial drainage follows two distinct valleys into the Lütschine. Keep
// the control points available to the bridge renderer as well as the drawing.
export const streams={
 aare:[[0,148],[163,143],[290,127],[365,99],[443,95],[514,64],[646,73],[750,42],[859,42]],
 lutschine:[[841,465],[813,438],[794,402],[805,370],[779,343],[738,324],[713,297],[691,265],[698,228],[730,201],[731,170],[753,148],[778,113],[789,74],[813,46]],
 white:[[905,500],[888,480],[864,469],[841,465]],
 black:[[2635,1190],[2490,1080],[2430,970],[2370,912],[2320,887],[2215,887],[2150,868],[2107,829],[2042,817],[1974,790],[1942,765],[1927,730],[1895,692],[1826,657],[1778,619],[1732,580],[1662,548],[1585,502],[1512,481],[1432,462],[1336,468],[1246,495],[1144,480],[1066,487],[972,494],[914,480],[841,465]],
};
export function riverSamples(points){
 const samples=[points[0]];
 for(let i=0;i<points.length-1;i++){
  const a=points[Math.max(i-1,0)],b=points[i],c=points[i+1],d=points[Math.min(i+2,points.length-1)];
  const steps=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/8);
  for(let k=1;k<=steps;k++){
   const t=k/steps;
   const coord=j=>fmt(.5*((2*b[j])+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t*t*t));
   samples.push([coord(0),coord(1)]);
  }
 }
 return samples;
}
export const waterlines=Object.fromEntries(Object.entries(streams).map(([key,pts])=>[key,riverSamples(pts)]));
const dLine=pts=>'M'+pts.map(p=>p.join(' ')).join('L');
const brienz='M752 3Q790 18 801 39Q828 57 873 52T955 52Q1010 58 1032 83Q1042 89 1062 94Q1120 101 1161 75T1249 54Q1308 29 1398 22Q1450 14 1466-18H750Z';
const thun='M-15 33Q77 60 109 77Q137 92 187 104T239 128Q237 143 219 154T177 168Q142 171 95 205Q66 226-17 236Z';
const bachalp='M1795 192Q1813 178 1842 176T1879 164Q1899 154 1927 161T1963 162Q1986 161 1999 175Q2004 185 1987 190T1961 208Q1955 218 1932 215T1896 225Q1873 233 1853 221T1823 216Q1809 213 1806 205T1795 192Z';
const fallboden='M1460 1112Q1472 1105 1494 1103T1518 1099Q1530 1100 1535 1113T1528 1130Q1515 1134 1504 1140T1477 1144Q1462 1143 1451 1137T1460 1112Z';
const lakes=[[thun,'m32 112q24 4 47-1m10 20q31 3 67-5m-106 40 30-3m77-17 12-3'],[brienz,'m872 21q33 5 61 1m21 16 53-2m22 20 26-2m25 20q28 3 52-6m31-30 50-3m23-8 30-3m36-18 32-4'],[bachalp,'m1816 195q13 2 23 0m14-9 18-2m2 22 25-3m22-15 25-3m-50 31 12-1m41-36 11-1'],[fallboden,'m1469 1122 17-1m1 9 14-2m9-13 13-2']];
export function fullWater(){
 const channels=Object.entries(waterlines).map(([id,pts])=>{
  const d=dLine(pts),w=id==='aare'?22:id==='white'?17:16;
  return line(d,'#a9bd94',w+8)+line(d,'#dce1b6',w+5)+line(d,'url(#jfull-water)',w)+
   pts.map((_,i)=>i%17===4?line(dLine(pts.slice(i,i+4)),'#cae6d0',1.8,.9):'').join('');
 }).join('');
 return channels+lakes.map(([d,r])=>line(d,'#c2c79d',10)+line(d,'#e4dfb9',6)+path(d,'url(#jfull-lake)')+line(r,'#d5e9d5',2.2)).join('')+
  path('M1817 195q17 1 28-12l10 10 7-1 11 4 16-13 8 3 14-13 9 11 16-4 18 6 15-2-14 13-5-7-12 9-8-7-15 12-7-14-15 14-8-5-10 5-5-7-12 5-13-10Z','#a6cbc3')+
  line('m1844 196 23-3m34-4 17-1m-44 17 20-1m46-9 14-1','#cce0cf',1.5);
}
