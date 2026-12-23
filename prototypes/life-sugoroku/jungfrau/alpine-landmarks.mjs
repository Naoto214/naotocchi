// Local subjects for the northern lakes and high-alpine districts. Origins
// touch the ground. Left-facing walls catch the same sun as the pilot chalets.
export const path=(d,fill)=>`<path d="${d}" fill="${fill}"/>`;
export const line=(d,color,width=1,opacity=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const at=(name,x,y,s=1)=>`<use href="#alps-${name}" transform="translate(${x} ${y}) scale(${s})"/>`;
const shade=(w)=>`<ellipse cx="4" cy="0" rx="${w}" ry="${w*.17}" fill="#496945" opacity=".18"/>`;
const wood='#916d4b', shadow='#927c62', cream='#f1dfb7', dark='#685b4c', sun='#faebc7', glass='#8fb4af';
function windowRow(x,y,count,step){
 return Array.from({length:count},(_,i)=>path(`M${x+i*step} ${y}h5v8h-5Z`,glass)+line(`M${x+i*step+2.5} ${y}v8m-2.5-4h5`,sun,.85)).join('');
}
const hotel=shade(45)+path('M-39-39 17-43 17-2-39 1Z',cream)+path('m17-43 26 9V-5L17-2Z','#c5ae89')+path('M-44-39-31-55l49-4L35-44l-18 3Z','#a86c59')+path('m18-59 15 1 15 23-13-9Z','#865b4e')+path('M-25-49v-10l6-6 6 5v9Zm21-2v-10l6-6 7 6v9Z','#e5cfab')+path('m-28-58 9-9 8 6m5-1 8-7 8 7','#7e6251')+windowRow(-33,-33,5,10)+windowRow(-32,-19,5,10)+path('M-14 0v-10q4-7 9-1V0Z',wood)+line('M-37-21 15-24m-51 17 20-1',sun,2)+line('M22-28v8m7-7v7m7-4v7m-14-5v8m7-5v7','#8c7865',2.7);
const pavilion=shade(34)+path('m-32-5 36-4 28 8-33 8Z','#bba483')+line('M-27-6v-22m13 24v-23m13 27v-25m13 20v-23m13 20v-23',wood,3)+path('M-36-28 -8-47 13-48 37-29 0-21Z','#729285')+path('M-8-47-1-27-36-28Z','#93ae91')+path('m13-48 24 19-36 8 14-13Z','#5c7c71')+line('m-30-8 30 8 29-7m-30 2v4',wood,2);
const steamship=shade(37)+path('M-46-8 40-12l10 1-12 11-66 4Z','#e9d6aa')+path('M-43-6 46-10l-9 7-70 4Z','#a15f4a')+path('m-29-9 4-11 47-2 9 10Z',sun)+path('m-23-17 40-2 4 5-46 2Z',glass)+line('m-14-19 1 7m9-8 1 7m9-7 1 6m10-8 1 8',cream,2)+path('m-15-20-2-15 7-1 2 15Z','#b66c50')+path('m-17-35 7-1 1 5-7 1Z',dark)+line('M13-22v-24m0 2 20 22',wood,1.5)+path('M14-44l9 2-9 3Z','#bd5f4d');
const sailboat=shade(16)+path('m-17-3 35-3-8 8-17 1Z',wood)+line('M0-4v-35',dark,1.6)+path('M-2-37-15-6-2-7Z',sun)+path('M2-32 15-8 2-7Z','#d29e72');
const garden=shade(31)+path('M-33-2q4-13 24-13t39 6q8 6-7 11-35 4-56-4Z','#b0b685')+line('m-25-4 20-5 20 3m-30 8 20-4 17 2','#e1d3a5',2.5)+Array.from({length:19},(_,i)=>{const x=-23+((i*17)%47),y=-3-Math.abs(x%3)-i%4;return line(`M${x} ${y}l-1-4`,'#698355',1.2)+`<circle cx="${x-1}" cy="${y-4}" r="1.9" fill="${['#b78190','#e9cf7a','#f1e5c5'][i%3]}"/>`;}).join('');
const rackEngine=shade(30)+path('m-31-7 51-3 11-3 3 5-10 4-53 4Z','#465d55')+path('M-27-9v-21l17-1v12l22-1 8 9Z','#a14e3e')+path('M-28-29-30-33l23-1 2 5Z','#495d58')+path('M-24-26h8v8h-8Z',glass)+path('m-7-21 27-2q6 5 2 10l-31 2Z','#52796c')+path('m6-24-1-12 8-1-2 13Z',dark)+line('m-5-17 23-2m-38 12 11-1','#efc878',1.7)+Array.from({length:4},(_,i)=>`<circle cx="${-21+12*i}" cy="-3" r="4" fill="#47564d" stroke="#a8a488" stroke-width="1.3"/>`).join('')+line('m-19-3 31-2','#c4a974',1.7);
const tower=shade(21)+path('M-11-54 6-56V-2l-17 2Z','#dfc895')+path('m6-56 10 6v46L6-2Z','#b29973')+path('M-15-53-2-88 6-68 17-51 6-54Z','#62817a')+path('m-2-88 8 20 11 17-11-3Z','#4b6966')+`<circle cx="-2" cy="-43" r="5.7" fill="#f4e8b9" stroke="#937d5e" stroke-width="1.2"/>`+line('M-2-47v4l3 1',dark,1)+path('M-5-8v-11q3-5 6-1v12Z',shadow);
const crown=shade(21)+path('m-16-3 27-4 10 4-27 6Z','#ac9b78')+line('m-11-2 2-24m19 23-1-24',wood,3)+path('M-22-32-17-27-15-36-6-27-2-42 7-29 15-39 17-29 23-34 19-19q-20 9-36 1Z','#be9656')+line('M-18-20q18 7 37-2m-35-10 5 7 8-5 8 2 8-7','#f0d99a',2.2)+line('m-13-7 24-3',wood,2);
const climber=shade(42)+path('M-41-6-2-13 34-26 44-19 9-3-33 4Z','#b8ac8b')+line('m-40-17 38-7 36-14m-74 21v10m12-12v10m12-13v11m15-14v11m11-14v10m12-15v11m12-16v10',dark,1.5)+line('m-37-10 34-7 39-15','#e2d3ae',2);
const sphinxRock=shade(46)+path('M-54 4-38-15-25-47-10-50 12-64l18 29 16 7 15 31Z','#919e98')+path('M12-64 1-35 8-21 5 4H61L46-28l-16-7Z','#778c89')+path('M-49 0-34-19l9-28 15-3 22-14 14 25-13-8-7 5 2-10-14 15-9-1-12 23-4-4Z','#f5f0d9')+
 path('M-20-53l33-5 16 5v13l-33 5-16-5Z','#d8d6bf')+path('m-22-55 35-6 18 7-35 6Z','#a4b8b1')+path('M-1-59v-12h19v13Z','#d5d6c5')+path('M-4-72q3-20 15-18 10 0 11 17Z','#9baea8')+line('M9-90Q3-84 3-73m7-15 5 15m-30 24 37-5','#dfe4cf',1.6)+line('m-13-48 3-1m4 0 3-1m5 0 3-1m5 0 4-1','#586d6b',3);
const sphinx=sphinxRock+
 path('M-24-56l32-5 18 6-32 6Z','#6b8180')+
 path('M-20-53l15 5v12l-15-4Z','#abafa0')+
 path('M-4-47l29-5v6l-29 5Z','#586e71')+
 line('m2-47 1 5m6-6v5m6-6v5m6-6v5','#dedcc5',1.5)+
 path('m-3-72 24-1-1 4-23 1Z','#596e70')+
 line('M8-90v-7m-2 7q-6 6-6 17m9-15q8 6 8 14','#687e7d',1.5)+
 line('m-29-39 22 8 31-6m-53-6v4m9 0v5m11-1v4m15-8v4m13-7v4','#64736e',1.4);
const inn=shade(44)+path('M-40-32 12-38l28 13V-5L-10 2l-30-7Z','#d2b58a')+path('m-40-32 28-12 48 12 4 7-51-7-29 4Z','#9a5f46')+path('M-45-30-19-50l26-4 37 21-56-6Z','#b36549')+path('m-19-50 7 11 56 6L8-54Z','#965a45')+path('M-39-18l30 7 49-8v7l-51 8-28-9Z',wood)+line('m-34-18v8m9-5v8m10-6v8m15-8v7m13-9v7m13-9v8',cream,1.4)+windowRow(-5,-29,4,10)+line('M-27-23v5m9-4v6',glass,3.8);
const clockwork=shade(32)+path('M-33-3q2-13 15-15l30-4 22 14-6 5-41 5Z','#b6ab82')+line('m-13-7v-28m24 24v-31',wood,4)+path('m-22-36 37-6 9 7-38 7Z','#a65e48')+path('m-18-35 32-4v18l-32 4Z',cream)+line('m-14-24 10-3m1 0 5-4 3 1 5-3','#719286',2);
export function landmarkDefs(){
 const subjects={hotel,tower,pavilion,steamship,sailboat,garden,rackEngine,crown,climber,sphinx,inn,clockwork};
 return '<defs>'+Object.entries(subjects).map(([name,d])=>`<g id="alps-${name}">${d}</g>`).join('')+'</defs>';
}
