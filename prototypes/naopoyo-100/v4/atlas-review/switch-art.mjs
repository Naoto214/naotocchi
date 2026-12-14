export function paintSwitch(c,kind,on,style,glyph){
  const y=(kind===0?51:42)+(on?3:0);
  function shape(path,fill){
    c.beginPath();path();c.fillStyle=fill;c.fill();c.lineWidth=2.5;c.strokeStyle='#475754';c.stroke();
  }
  const oval=(x,y,rx,ry,fill)=>shape(()=>c.ellipse(x,y,rx,ry,0,0,Math.PI*2),fill);
  const rect=(x,y,w,h,r,fill)=>shape(()=>c.roundRect(x,y,w,h,r),fill);
  const pressedStudy=style==='press';
  const body=style==='body' || pressedStudy;
  const activeBody=body && on;
  let markY=y;
  if(pressedStudy && kind<2){
    const floor=kind===0;
    const face=on?'#a7e7ac':'#bac7bf';
    const edge=on?'#74ae83':'#657574';
    if(floor){
      oval(50,67,47,21,'#63716e');
      markY=on?65:40;
      // The stone's lower rim stays in the socket as its exposed side shortens.
      shape(()=>{
        c.moveTo(7,markY);c.lineTo(7,65);
        c.ellipse(50,65,43,18,0,Math.PI,0,true);
        c.lineTo(93,markY);c.closePath();
      },edge);
      oval(50,markY,43,18,face);
    }else{
      rect(14,73,72,12,4,'#677677');
      markY=on?53:28;
      const stemTop=markY+10;
      rect(43,stemTop,14,74-stemTop,2,'#84928e');
      oval(50,markY+4,47,17,edge);
      oval(50,markY,47,17,face);
    }
  }else if(kind<2){
    if(kind===1){
      rect(22,68,56,11,3,'#677677');rect(45,48,10,22,2,'#84928e');
    }
    // Leave the plate shoulders visible beside an opaque crate or character.
    const radius=body?47:39;
    oval(50,y+5,radius,20,activeBody?'#74ae83':'#657574');
    oval(50,y,radius,20,activeBody?'#a7e7ac':'#bac7bf');
  }else{
    c.fillStyle='#c7c9b8';c.fillRect(20,19,60,66);
    const frame=activeBody?'#96d7a0':'#586867';
    rect(12,10,9,79,2,frame);rect(79,10,9,79,2,frame);
    rect(12,10,76,9,2,activeBody?'#b3e8b6':'#788783');
    const bottom=on?30:79;
    for(const x of [25,39,55,69])rect(x,18,6,bottom-18,1,'#a7b5ae');
    rect(21,bottom-4,58,5,1,'#9baaa3');
    // The inscription sits on the fixed stone sill, visible through the open gate.
    markY=51;
  }
  c.font='800 37px sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.lineWidth=on && style==='halo'?8:3;
  c.strokeStyle=on && style==='halo'?'#bcf5bb':on && style==='ink'?'#28483a':'#d5ded1';
  c.fillStyle=on && style==='ink'?'#99f394':'#324840';
  c.strokeText(glyph,50,markY+2);c.fillText(glyph,50,markY+2);
}

