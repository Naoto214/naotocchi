import {pilotTerrain} from './pilot-terrain.mjs';
import {pilotAsset,pilotLandmarks} from './pilot-assets.mjs';
import {fullBoard,fullRoute,pilotOrigin} from './full-routes.mjs';
import {landmarkDefs,at,path,line} from './alpine-landmarks.mjs';
import {fullWater,waterlines} from './alpine-water.mjs';

const defs=`<defs>
 <linearGradient id="jfull-earth" x2=".55" y2="1"><stop stop-color="#c6d69f"/><stop offset=".53" stop-color="#d6dca9"/><stop offset="1" stop-color="#b6c79c"/></linearGradient>
 <linearGradient id="jfull-water" x2=".45" y2="1"><stop stop-color="#a1cfc3"/><stop offset="1" stop-color="#68aaab"/></linearGradient>
 <linearGradient id="jfull-lake" x2=".72" y2="1"><stop stop-color="#b3d8c4"/><stop offset=".54" stop-color="#88bfc0"/><stop offset="1" stop-color="#67a7ac"/></linearGradient>
 <linearGradient id="jfull-limestone" x2=".7" y2=".9"><stop stop-color="#ddd7b4"/><stop offset=".6" stop-color="#abb4a1"/><stop offset="1" stop-color="#859d91"/></linearGradient>
 <linearGradient id="jfull-snow" x2=".8" y2="1"><stop stop-color="#f6eed2"/><stop offset=".53" stop-color="#e2e6d7"/><stop offset="1" stop-color="#b8d3cf"/></linearGradient>
 <linearGradient id="jfull-ice" x2=".45" y2="1"><stop stop-color="#dfebe0"/><stop offset=".48" stop-color="#bdd6d1"/><stop offset="1" stop-color="#90bdbb"/></linearGradient>
 <pattern id="jfull-grain" width="31" height="29" patternUnits="userSpaceOnUse"><circle cx="7" cy="5" r=".74" fill="#627447" opacity=".15"/><path d="m17 18 3-1" stroke="#fff8d9" opacity=".33"/></pattern>
 <pattern id="jfull-hay" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)"><path d="M0 3h14" stroke="#f2deb0" opacity=".71" stroke-width="2"/><path d="M4 6h4" stroke="#96a36c" opacity=".65"/></pattern>
 <linearGradient id="jfull-fade-x"><stop stop-color="black"/><stop offset=".055" stop-color="white"/><stop offset=".945" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
 <linearGradient id="jfull-fade-y" x2="0" y2="1"><stop stop-color="black"/><stop offset=".07" stop-color="white"/><stop offset=".93" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
 <linearGradient id="jfull-mountain-foot" x2="0" y2="1"><stop offset=".70" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
 <mask id="jfull-peak-blend" maskUnits="userSpaceOnUse" x="-146" y="-137" width="306" height="164"><rect x="-146" y="-137" width="306" height="164" fill="url(#jfull-mountain-foot)"/></mask>
 <mask id="jfull-face-blend" maskUnits="userSpaceOnUse" x="-180" y="-170" width="382" height="210"><rect x="-180" y="-170" width="382" height="210" fill="url(#jfull-mountain-foot)"/></mask>
 <mask id="jfull-inner-x" maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="760"><rect width="900" height="760" fill="url(#jfull-fade-x)"/></mask>
 <mask id="jfull-inner" maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="760"><rect width="900" height="760" fill="url(#jfull-fade-y)" mask="url(#jfull-inner-x)"/></mask>
 </defs>`;
const transformed=(x,y,k,d)=>`<g transform="translate(${x} ${y}) scale(${k})">${d}</g>`;
const pointString=points=>points.map(p=>p.join(',')).join(' ');
function rockWall(points,footX,footY){
 const foot=points.map(([x,y],i)=>[x+footX+(i%3-1)*6,y+footY*(.7+.12*(i%4))]);
 let out=`<polygon points="${pointString([...points,...foot.slice().reverse()])}" fill="url(#jfull-limestone)"/>`;
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,y]=points[i],[u,v]=foot[i-1],[w,z]=foot[i];
  const midX=(u+w)/2,midY=(v+z)/2;
  out+=path(`M${a} ${b}L${x} ${y} ${w} ${z} ${midX} ${midY}Z`,['#b1baa4','#95a598','#c9c9ac','#a3af9d'][i%4]);
  out+=line(`M${x} ${y+3}Q${x-2} ${(y+z)/2} ${w} ${z-2}`,'#839789',1.25,.72);
  for(const t of [.28,.62,.8]){
   const ax=a+(u-a)*t,ay=b+(v-b)*t,bx=x+(w-x)*t,by=y+(z-y)*t;
   out+=line(`M${ax+(bx-ax)*.12} ${ay+(by-ay)*.12}q${(bx-ax)*.22} ${(by-ay)*.22+2} ${(bx-ax)*.62} ${(by-ay)*.62}`,'#e5dfbf',1.5,.82);
  }
 }
 return out+line('M'+pointString(points),'#d7d8aa',4);
}
// Faceted peaks grow directly from their shared foothills. Sunlit limestone,
// shadow and snow follow the same ridges into the valleys below.
function peak(x,y,k,icy=true){
 const mountain=path('M-142 18-128 4-113-6-99-30-82-29-71-46-61-48-48-73-35-67-17-98-7-90 17-135 29-116 35-87 49-78 68-54 79-50 95-30 118-14 138 9 157 22Z','#a7b7a4')+
 path('M17-135 12-91 20-86 8-54 27-66 34-53 29-33 68-9 105 20l52 2-19-13-20-23-23-16-16-20-11-4-19-24-14-9-6-29Z','#829c94')+
 path('M-48-73-50-46-77-7-31-27-39-6-66 16l-72 2 39-48 17 1 11-17 10-2Z','#c5cbb0')+
 path('M-17-98-24-65-32-47-15-57-24-31 8-54 20-86 12-91 17-135-7-90Z','#bbc9bc')+
 (icy?path('M17-135 29-116 35-87 49-78 60-62 42-76 37-74 24-100 21-89 15-96 9-83 7-86-5-69-9-73-18-68-28-52-37-49-27-68-32-63-48-48-48-54-61-43-48-73-35-67-17-98-7-90Z','#f6f1d8')+
 path('m-47-71 9 7-12 8-3 7-8 5 9-19Zm62-59-3 27-9 11-6 16 13-14 2 4 10-17-4 1 3-16Z','#d4e3d7'):'')+
 line('m-91-14 14-10m8-6 10-12m7 16 15-15m8-1 9-10m-11 30 24-17m19-7 8-14m17 14 8 9m8-6 14 13m12 4 7 6','#c7d0bb',2.1)+line('m-72 2 14-7m40-14 7-5m60-4 12 9','#e7e8d0',1.6);
 return transformed(x,y,k,'<g mask="url(#jfull-peak-blend)">'+mountain+'</g>');
}

const hills=[
 ['M-40 203Q55 178 151 206T341 267Q380 301 483 303L569 379Q423 397 291 350T71 335L-35 377Z','#b5c98e'],
 ['M-30 365Q138 309 291 379T586 416Q657 399 736 423Q643 464 552 470T326 457Q145 392-26 443Z','#aac084'],
 ['M513 29Q670 8 784 102T997 151Q1074 130 1118 141Q981 181 930 224T785 230Q747 202 655 171T513 29Z','#bdce99'],
 ['M666 235Q736 190 829 159T1051 153Q1113 181 1239 157T1468 137Q1389 208 1290 234T1067 269Q986 267 910 243T780 241Z','#afc591'],
 ['M849 280Q959 216 1068 236T1249 267Q1379 269 1483 226Q1415 311 1318 326T1091 346Q952 325 849 313Z','#9fb68c'],
 ['M-30 587Q115 484 237 491T464 458Q493 499 466 558T334 622Q139 584-30 685Z','#adc395'],
 ['M1209 482Q1297 407 1381 387T1563 353Q1592 371 1639 385Q1523 430 1445 461T1258 526Z','#b2c591'],
 ['M1230 680Q1294 589 1328 519T1499 455Q1559 438 1608 459Q1518 536 1497 612T1408 794Q1328 842 1230 883Z','#aabe8d'],
 ['M1278 831Q1395 767 1452 690T1648 573Q1733 565 1766 588Q1683 650 1652 728T1499 894Q1377 937 1278 978Z','#bdcb97'],
 ['M1622 750Q1737 655 1843 683T2006 664Q2091 604 2174 601L2189 634Q2074 726 1994 743T1838 745Q1735 726 1622 805Z','#aec591'],
 ['M1762 303Q1857 167 1943 145T2129 97Q2280 64 2398-16H2650V152Q2481 161 2419 204T2282 271Q2177 301 2084 277T1900 307Q1824 346 1762 353Z','#a8bf92'],
 ['M1765 404Q1871 306 1963 312T2128 327Q2237 317 2295 257T2510 192L2650 207V318Q2522 263 2459 320T2283 393Q2199 415 2097 382T1915 388Q1841 420 1765 462Z','#b6ca96'],
 ['M1884 538Q2005 450 2089 445T2266 481Q2364 488 2449 420T2630 375V463Q2527 463 2471 510T2285 560Q2187 560 2133 527T1986 540Q1947 556 1884 579Z','#adc691'],
 ['M2002 814Q2129 781 2209 794T2387 771Q2504 719 2630 726L2640 809Q2498 801 2414 844T2251 877Q2122 828 2002 848Z','#c6d29b'],
 ['M2072 957Q2214 905 2307 942T2467 939Q2568 933 2634 871V1089Q2509 1130 2393 1069T2154 1042Z','#a2b899'],
 ['M-20 1224Q130 1139 297 1194T526 1260Q624 1270 702 1218Q812 1171 914 1239T1140 1293Q1299 1244 1425 1160T1703 1150Q1688 1379 1389 1529H-30Z','#aebda4'],
];
function ridgeTerrain(){
 let s=hills.map(([d,c])=>path(d,c)).join('');
 s+=rockWall([[788,203],[812,190],[835,195],[856,183],[882,189],[905,174],[929,184],[952,176],[983,183],[1013,172],[1040,178],[1087,159]],9,24);
 s+=rockWall([[1270,784],[1294,757],[1305,732],[1321,718],[1338,692],[1352,685],[1363,660],[1382,651],[1391,629],[1412,625],[1429,611]],21,31);
 s+=rockWall([[1638,692],[1652,673],[1671,670],[1684,649],[1700,650],[1716,638],[1742,635],[1774,613]],13,40);
 s+=rockWall([[2088,390],[2107,372],[2120,349],[2143,334],[2158,315],[2180,308],[2191,281],[2205,277],[2226,255],[2255,250]],16,51);
 s+=rockWall([[2314,883],[2331,881],[2346,890],[2356,883],[2380,893],[2391,891],[2405,905],[2418,908],[2434,927],[2455,931],[2471,948]],-10,27);
 // The high northern and southern edges frame the settled valley floor.
 for(const [x,y,k,ice] of [[-13,496,1.3,false],[97,458,.91,false],[211,440,.65,false],[996,244,.73,false],[1079,221,.97,false],[1184,193,1.18,false],[1275,128,1.15,true],[1369,118,1.02,true],[1531,115,1.3,true],[1657,147,.96,false],[1778,101,.94,true],[1906,99,.76,true],[2057,78,.93,true],[2220,49,.82,true],[2412,87,1.1,true],[2555,153,1.35,true]])s+=peak(x,y,k,ice);
 return s;
}
function eigerNorthFace(){
 const rock=path('M-173 29-148 6-133-26-102-48-82-91-67-99-39-134-13-145 4-166 27-162 51-138 71-129 92-98 105-91 121-60 144-40 174 8 197 33Z','#a6b4a5')+
  path('M4-166-2-135-17-124-21-98-32-82-39-47-66-17-77 20l57-14 39-28 36-10 35-10 13-27-20-25-5-23-31-22-20-22Z','#839993')+
  path('M27-159 21-131 39-112 45-88 59-77 65-51 76-48 81-28 104-18 122-15 150 9l47 24-23-25-30-48-23-20-16-31-13-7-21-31-20-9Z','#98aaa0')+
  path('M-148 6-128-12-109-20-102-37-82-53-71-75-53-86-36-113-20-123-5-144-13-123-29-107-39-84-55-69-62-52-78-40-84-24-110-7-118 7Z','#c7d0bd')+
  path('M-128-28-104-48-82-91-67-99-39-134-13-145 4-166 27-162 51-138 71-129 92-98 105-91 118-65 101-83 93-84 76-109 60-113 47-132 37-133 25-148 17-143 9-152 1-140-11-133-19-119-24-119-39-101-34-113-50-102-63-86-72-81-89-52-98-48-111-32Z','#f3eed5')+
  path('M-69-43-50-56-42-66-27-73-17-91-6-93 5-106 13-105 17-115 21-106 12-96 5-95-4-82-13-81-19-68-34-61-41-49-54-45-65-36Z','#d3ded0')+
  path('M-3-57 12-63 23-80 36-84 44-95 47-88 39-75 29-71 21-56 12-56 6-48-8-46Z','#e1e6d6')+
  path('m48-39 8-9 6-1 5-9 5 4-5 11-8 3-4 6Z','#e9ead5')+
  line('m-98-16 22-13 9-10m15 4 14-12 8-3m16 6 13-9m4-21 10-9m12-24 9-8m9 11 10 12 5 1m18 28 9 5m2 7 13 10m12 6 12 12','#bcc9b8',2.1);
 return transformed(1941,1274,1.48,'<g mask="url(#jfull-face-blend)">'+rock+'</g>');
}
function glaciers(){
 let s=path('M1090 1570Q1150 1485 1235 1450T1382 1310Q1433 1204 1501 1205Q1534 1198 1583 1162L1665 1105 1745 1117 1810 1070 1886 1040 1950 1014 1979 1026 2010 982 2068 999 2133 951 2200 965Q2280 902 2359 946L2610 1113V1605H1090Z','#b2bfac');
 s+=path('M1247 1600Q1330 1520 1418 1469T1542 1364Q1582 1303 1648 1291T1772 1209Q1813 1134 1887 1130Q1953 1124 1998 1074T2099 1031Q2139 1066 2170 1117T2291 1181Q2390 1206 2456 1171T2620 1112V1608Z','url(#jfull-snow)');
 for(const p of [[1101,1434,1.18],[1199,1413,.95],[1295,1478,1.38],[1410,1445,1.58],[1494,1414,1.02],[1515,1521,1.3],[1596,1484,1.12],[1810,1311,1.33],[2062,1160,1.35],[2224,1156,1.44],[2381,1236,1.47],[2519,1288,1.79],[2580,1369,1.35]])s+=peak(...p);
 s+=eigerNorthFace();
 s+=path('M1552 1300Q1618 1271 1677 1287T1767 1291Q1811 1273 1847 1235Q1821 1304 1772 1345T1706 1427Q1688 1470 1731 1514T1843 1610H1538Q1573 1561 1555 1523T1556 1454Q1599 1407 1644 1388T1692 1324Q1637 1344 1604 1325T1552 1300Z','url(#jfull-ice)');
 s+=path('M1808 1294Q1763 1357 1727 1381T1682 1449Q1688 1499 1744 1532T1815 1605H1766Q1712 1543 1677 1523T1648 1445Q1666 1414 1702 1379T1808 1294Z','#e3ece0');
 s+=path('M1977 1253Q1997 1228 2014 1203T2055 1161Q2065 1190 2112 1207T2197 1249Q2250 1292 2315 1307T2421 1368Q2334 1334 2276 1329T2152 1268Q2120 1241 2100 1245T2056 1259Q2017 1264 1977 1253Z','url(#jfull-ice)');
 const fissures=['m1648 1297 12 4 9-3 13 4m-11 2 8 3','m1750 1328-12 3-9 9-16 2','m1737 1345-8 0-12 10-10-1','m1684 1387-19 9-12 0-5 6','m1627 1428 17-6 10 0 9-5','m1609 1484 14-4 13 5 8-1','m1674 1535 12-2 14 5 15-2','m1703 1558 15-4 9 4 12-2','m2110 1233 14 2 8 7 14 0','m2183 1278 9 6 10-1 17 8'];
 s+=fissures.map(d=>line(d,'#84afaf',2)+`<g transform="translate(1 3)">${line(d,'#edf0df',2.8)}</g>`).join('');
 for(const p of [[-10,1464,1.54],[117,1468,1.33],[259,1425,1.38],[375,1385,1.14],[463,1405,1.05],[606,1424,1.2],[726,1503,1.61],[861,1499,1.23],[1019,1528,1.19],[-10,1604,1.53],[239,1585,1.22],[429,1588,.96],[2193,1588,1.54],[2384,1572,1.33],[2547,1571,1.66]])s+=peak(...p);
 return s;
}
const crops=[
 [267,257,62,25,-17],[320,285,65,26,-17],[257,310,59,29,-17],[335,346,72,30,-17],
 [446,359,59,26,-18],[477,396,62,23,-18],[520,425,49,23,-18],[677,354,39,19,18],
 [589,470,44,18,-17],[631,491,39,16,-17],[855,377,55,23,-18],[911,400,48,20,-18],
 [1145,332,75,28,-14],[1198,359,60,23,-14],[1282,301,78,30,-24],[1364,321,66,23,-24],
 [1506,387,51,21,-17],[1552,360,45,19,-17],[1759,439,60,26,-15],[1810,477,69,22,-15],
 [1865,565,48,23,-17],[1935,584,58,19,-17],[2080,665,44,17,-14],[2148,601,55,19,-14],
 [2291,733,56,25,-12],[2378,759,70,28,-12],[2264,794,47,18,-12],[1825,860,64,26,-19],
 [1858,819,56,22,-19],[2026,927,71,30,-11],[2075,962,54,22,-11],[1619,766,47,23,-24],
 [1451,700,43,19,-18],[1331,898,41,16,-20],[1898,469,49,20,-19],[2422,552,70,30,-15],
 [1979,380,50,18,-14],[2455,618,65,25,-10],[2305,135,58,22,-8],
];
function fieldwork(){
 return crops.map(([x,y,w,h,ang],i)=>{
  const d=`M${-w} -3Q${-.54*w} ${-h} -3 ${-h*.86}L${w*.82} ${-h}Q${w} ${-h*.4} ${w} 0L${w*.72} ${h*.84}Q${w*.1} ${h} ${-w*.6} ${h*.72}Z`;
  return `<g transform="translate(${x} ${y}) rotate(${ang})">${path(d,['#c5c991','#d3c991','#b3c58a'][i%3])}${line(d,'#dedbb0',2.2)}${i%3===0?'':path(d,'url(#jfull-hay)')}</g>`;
 }).join('');
}
// Each stop has its own group of ground contacts and a clear entrance.
// Shared pilot architecture supplies a consistent scale throughout the circuit.
// Small trackside scenes mark the longer physical stretches between stations.
const wayside=[
 ['farmhouse',1165,391,.60],['hut',1204,370,.46],['cow',1133,381,.48],['cow',1119,376,.32],
 ['hut',1027,427,.54],
 ['hut',1320,910,.59],['cow',1347,921,.48],['flowers',1310,926,.48],
 ['hut',2161,807,.50],['flowers',2177,814,.44],['cow',1577,380,.48],
 ['farmhouse',1704,462,.50],['garden',1725,456,.46],
];
const props=[
 [0,'station',579,122,0.8],[0,'train',677,143,0.65],[0,'hotel',574,46,0.66],
 [1,'pavilion',432,73,0.61],[1,'hotel',385,143,0.62],[1,'sailboat',477,72,0.6],
 [2,'pavilion',354,152,0.77],[2,'garden',328,204,0.69],[2,'hotel',287,183,0.7],[2,'hotel',296,99,0.52],
 [3,'chalet',348,285,0.75],[3,'farmhouse',441,256,0.73],[3,'church',323,247,0.56],
 [4,'station',500,382,0.79],[4,'rackEngine',612,347,0.66],[4,'hut',508,387,0.69],
 [5,'station',768,244,0.65],[5,'garden',797,291,0.63],[5,'hut',753,303,0.5],
 [6,'inn',963,277,0.9],[6,'garden',897,334,0.88],[6,'rackEngine',970,320,0.79],[6,'deck',973,353,0.48],
 [7,'farmhouse',661,413,0.72],[7,'chalet',718,419,0.59],[7,'church',567,509,0.5],
 [8,'station',793,460,0.66],[8,'train',809,525,0.57],
 [9,'farmhouse',810,582,0.61],[9,'hut',724,575,0.58],
 [22,'station',1281,663,0.72],[22,'cabin',1264,720,0.54],[22,'deck',1373,691,0.53],
 [23,'crown',1395,512,0.94],[23,'deck',1347,503,0.61],
 [24,'garden',1483,582,0.77],[24,'pavilion',1521,612,0.61],
 [25,'flowers',1467,740,0.73],[25,'garden',1538,718,0.68],[25,'cow',1468,775,0.68],
 [26,'clockwork',1597,833,0.65],[26,'hut',1521,850,0.71],
 [27,'station',1463,985,0.91],[27,'inn',1572,1014,0.83],[27,'rackEngine',1458,1053,0.76],
 [28,'deck',1535,1153,0.56],[28,'hut',1589,1113,0.53],
 [29,'station',1645,1247,0.8],[29,'train',1660,1269,0.58],
 [30,'sphinx',1660,1397,1.1],[30,'deck',1737,1439,0.6],
 [31,'inn',1786,1024,0.79],[31,'hut',1874,1035,0.54],
 [32,'farmhouse',1959,878,0.78],[32,'chalet',1872,877,0.62],[32,'garden',1948,921,0.62],
 [33,'station',2007,715,0.68],[33,'hut',1993,735,0.48],
 [34,'church',2145,688,0.72],[34,'hotel',2118,699,0.72],[34,'chalet',2184,764,0.7],[34,'farmhouse',2097,774,0.57],
 [35,'station',2294,603,0.74],[35,'cabin',2246,595,0.52],[35,'hut',2295,656,0.56],
 [36,'hut',2157,480,0.68],[36,'cabin',2228,459,0.48],[36,'cow',2226,514,0.52],
 [37,'station',2351,377,0.65],[37,'hut',2316,347,0.55],
 [38,'climber',2226,270,0.91],[38,'inn',2244,267,0.79],[38,'deck',2147,304,0.58],
 [39,'deck',2015,211,0.62],[39,'flowers',1974,214,0.63],
 [40,'inn',2104,432,0.77],[40,'cow',2020,428,0.64],[40,'hut',2093,450,0.49],
 [41,'farmhouse',1877,512,0.72],[41,'cow',1894,553,0.57],
 [42,'climber',2367,872,0.81],[42,'hut',2365,847,0.57],
 [43,'station',1943,603,0.73],[43,'train',2010,652,0.58],
 [44,'station',1799,530,0.64],[44,'farmhouse',1811,550,0.54],
 [45,'station',1616,433,0.64],[45,'chalet',1670,450,0.56],
 [46,'station',1435,372,0.68],[46,'farmhouse',1386,436,0.59],
 [47,'pavilion',1082,111,0.67],[47,'steamship',1078,69,0.87],[47,'sailboat',1031,49,0.67],[47,'hotel',1104,169,0.62],
];
const pilotNames=new Set(['station','train','chalet','farmhouse','church','hut','deck','cow','flowers','fir','larch','cabin']);
const scenery=(name,x,y,s)=>pilotNames.has(name)?pilotAsset(name,x,y,s):at(name,x,y,s);
let foreground;
export function fullLandmarks(){
 if(foreground)return foreground;
 const contacts=props.filter(([id,name,,y])=>!['sailboat','steamship','cow','flowers','cabin','train','rackEngine'].includes(name)&&Math.abs(y-fullBoard[id].y)<55);
 const walks=contacts.map(([id,,x,y])=>{
  const n=fullBoard[id],cx=(n.x+x)/2,cy=(n.y+y)/2+3,d=`M${x} ${y}Q${cx} ${cy} ${n.x} ${n.y}`;
  const wet=Object.values(waterlines).some(pts=>pts.some(([u,v])=>[.2,.4,.6,.8].some(t=>Math.hypot(x+(n.x-x)*t-u,y+(n.y-y)*t-v)<13)));
  if(wet)return '';
  return line(d,'#c5b797',4.5)+line(d,'#e0d1af',2.8);
 }).join('');
 const jetty=path('M1066 99 1046 76 1049 73 1072 97Z','#af9270')+
  line('m1046 77 5-2m0 7 5-2m0 8 5-3m0 8 5-2','#d3b188',2)+
  line('m1047 77-1-6m8 15v-6m9 16v-6', '#816d55',2);
 const sidings=props.filter(([,name])=>name==='rackEngine'||name==='train').map(([,name,x,y,k])=>{
  const w=(name==='rackEngine'?42:57)*k;
  const d=`M${x-w} ${y+4}l${2*w} -7`;
  return line(d,'#b9ac8b',7)+`<path d="${d}" fill="none" stroke="#907c61" stroke-width="8" stroke-dasharray="2 4"/>`+
   `<g transform="translate(0 -2)">${line(d,'#625d4f',1.4)}</g><g transform="translate(0 2)">${line(d,'#625d4f',1.4)}</g>`;
 }).join('');
 foreground=landmarkDefs()+`<g transform="translate(${pilotOrigin.x} ${pilotOrigin.y})">${pilotLandmarks()}</g>`+
  walks+jetty+sidings+wayside.map(([name,x,y,s])=>scenery(name,x,y,s)).join('')+[...props].sort((a,b)=>a[3]-b[3]).map(([,name,x,y,s])=>scenery(name,x,y,s)).join('');
 return foreground;
}

const woods=[
 // Low wooded foothills north of the lake plain and around the two lakes.
 [61,284,128,64,48,.8],[177,287,60,36,19,.7],[230,75,117,34,39,.68],[311,42,134,45,42,.64],
 [451,24,90,36,27,.58],[594,203,82,38,25,.61],[679,219,46,22,12,.6],
 [236,399,129,55,50,.79],[82,563,141,88,62,.85],[243,534,118,69,40,.8],
 [864,119,65,36,19,.52],[1016,163,99,35,30,.63],[1103,195,106,33,38,.67],
 [1026,345,126,61,42,.77],[1194,355,143,59,43,.7],[1295,251,137,45,40,.66],
 [866,421,73,23,16,.59],[659,364,26,16,7,.66],[1288,549,67,27,22,.64],
 // Männlichen ridge and alternating sunny and shady banks of the black valley.
 [1425,539,63,29,23,.59],[1412,733,62,31,17,.66],[1636,724,55,48,18,.72],
 [1714,679,61,43,27,.68],[1543,527,90,26,32,.66],[1511,297,151,68,58,.73],
 [1703,275,101,41,35,.64],[1377,159,100,37,35,.62],[1748,420,92,37,34,.67],
 [1824,465,48,27,13,.6],[1888,608,55,23,14,.64],[1855,737,64,26,21,.74],
 [1760,873,92,48,28,.7],[1831,928,56,30,16,.75],[2038,882,48,44,21,.64],
 [2108,923,67,28,17,.66],[2380,668,110,41,36,.7],[2473,741,93,39,28,.72],
 [2494,565,119,65,49,.8],[2544,419,90,47,31,.79],[2383,321,97,45,33,.7],
 [2290,198,80,35,25,.66],[2383,139,92,35,27,.58],[2156,186,71,33,25,.56],
 [1859,198,91,37,23,.62],[1922,282,65,30,17,.56],[2083,369,34,22,8,.51],
 [1950,442,60,28,16,.63],[2246,555,88,38,23,.71],[2125,590,56,24,16,.67],
 // Thicker valley flanks outside the accepted pilot.
 [140,850,147,133,95,.86],[260,956,95,65,34,.84],[196,1188,145,69,65,.8],
 [89,1070,70,62,29,.88],[1212,1160,72,48,25,.7],[1292,1040,65,49,27,.68],
 [1350,1206,119,51,33,.66],[1448,1095,43,28,12,.53],[1087,1312,98,31,23,.69],
 [488,1313,71,33,24,.64],[897,1375,106,30,23,.61],[2543,1027,100,59,36,.67],
];
const grasslands=[
 [874,350,4],[495,299,2],[740,210,2],[682,492,2],[568,205,2],[1125,180,2],
 [1331,475,2],[1404,569,3],[1508,646,2],[1532,799,3],[1488,865,2],[1610,941,3],
 [1800,806,2],[1882,856,3],[1928,960,3],[2027,685,2],[2139,787,3],[2354,698,2],
 [2326,448,2],[2225,427,3],[2097,476,2],[1987,499,2],[1919,344,3],[2155,220,3],
];
function forest(){
 let seed=724193;
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 // Query only the cells around each proposed tree. Keep silhouettes outside
 // road surfaces, stop forecourts, lake edges and landings in every viewport.
 const cells=new Map(),cell=(x,y)=>Math.floor(x/64)+','+Math.floor(y/64);
 const reserve=(x,y,r=0)=>{
  for(let u=x-r;u<=x+r+64;u+=64)for(let v=y-r;v<=y+r+64;v+=64){
   const key=cell(u,v);if(!cells.has(key))cells.set(key,[]);cells.get(key).push([x,y,r]);
  }
 };
 for(const n of fullBoard){
  reserve(n.x,n.y,45);
  for(const to of n.next)fullRoute(n.id,to).forEach((p,i)=>{if(i%3===0)reserve(p.x,p.y,29);});
 }
 wayside.forEach(([,x,y,s])=>reserve(x,y-13*s,32*s));
 props.forEach(([,name,x,y,s])=>reserve(x,y-15*s,['hotel','inn','station'].includes(name)?43*s:29*s));
 Object.values(waterlines).forEach(pts=>pts.forEach(([x,y],i)=>{if(i%2===0)reserve(x,y,17);}));
 const clear=(x,y)=>(cells.get(cell(x,y))||[]).every(([u,v,r])=>(x-u)**2+(y-v)**2>r*r);
 const plants=[];
 for(const [cx,cy,rx,ry,count,size] of woods){
  for(let i=0;i<count;i++){
   const angle=2*Math.PI*rand(),r=Math.sqrt(rand());
   const x=Math.round(cx+Math.cos(angle)*r*rx),y=Math.round(cy+Math.sin(angle)*r*ry),k=+(size*(.56+.67*rand())).toFixed(2);
   if((x>360&&x<1260&&y>500&&y<1260)||!clear(x,y)||!clear(x,y-15*k))continue;
   if((x>1790&&x<2004&&y>156&&y<228)||(x>1448&&x<1539&&y>1095&&y<1148))continue;
   plants.push([x,y,k,rand()>.69?'larch':'fir']);
  }
 }
 const trees=plants.sort((a,b)=>a[1]-b[1]).map(([x,y,s,kind])=>pilotAsset(kind,x,y,s)).join('');
 const tufts=[];
 for(const [x,y,count] of grasslands)for(let i=0;i<count*4;i++){
  const u=Math.round(x+(rand()-.5)*94),v=Math.round(y+(rand()-.5)*53);
  if(clear(u,v))tufts.push(i%4===0?pilotAsset('flowers',u,v,.37+rand()*.19):line(`M${u-3} ${v-2}l3 2 1-5m0 5 4-2`,'#8ca16d',1.3));
 }
 return trees+tufts.join('');
}
function inlet(d){
 return line(d,'#d8dfb6',21)+line(d,'url(#jfull-water)',16)+line(d,'#b8d9c6',1.7);
}
let terrain;
export function fullTerrain(){
 if(terrain)return terrain;
 const water=fullWater()+inlet('M905 498C904 527 858 542 861 582')+
  inlet('M1038 1466Q1008 1427 974 1412T934 1364Q938 1338 911 1317T889 1260Q888 1237 896 1221');
 terrain=defs+'<rect width="2600" height="1600" fill="url(#jfull-earth)"/>'+
  ridgeTerrain()+fieldwork()+water+glaciers()+forest()+
  '<rect width="2600" height="1600" fill="url(#jfull-grain)" pointer-events="none"/>'+
  `<g transform="translate(${pilotOrigin.x} ${pilotOrigin.y})"><g mask="url(#jfull-inner)">${pilotTerrain()}</g></g>`;
 return terrain;
}
