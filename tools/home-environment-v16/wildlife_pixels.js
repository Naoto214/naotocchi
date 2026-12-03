async camera=>{
  const versions=await Promise.all([15,16].map(v=>import('/home-environment/v'+v+'/wildlife.mjs')));
  const regions='home forest river_lake city countryside mountain snow sea jungle desert deepsea star_stop memory_lake'.split(' ');
  const view={width:393,height:695},moments=[3,6,9,37];
  const make=()=>{const c=document.createElement('canvas');c.width=view.width;c.height=view.height;return c.getContext('2d',{willReadFrequently:true});};
  const outputs=[make(),make()],enlarged=[make(),make()],back=make();
  const result={scenes:0,frames:0,changed:0,above8:0,maxRGB:0,summedRGB:0,activeFrames:0,activePixels:0,
    zoom:{frames:0,changed:0,maxRGB:0,above8:0},worst:null};
  for(const region of regions)for(const season of ['spring','summer','autumn','winter'])for(const time of ['morning','day','evening','night']){
    const im=new Image();im.src='/assets/home-seasons/'+season+'/'+region+'-'+time+'.webp';await im.decode();
    const measure=camera['393x695/polished15/'+region],r=measure.initial.paint;
    const rect={left:r[0],top:r[1],width:r[2],height:r[3]};
    back.fillStyle='#463f39';back.fillRect(0,0,view.width,view.height);
    back.drawImage(im,...r);
    const foundation=back.getImageData(0,0,view.width,view.height).data;
    for(const weather of ['sunny','cloudy','rain','snow']){
      const env={region,season,time,weather};
      const seed=region==='memory_lake'||region==='city'||region==='jungle'?4:1;
      const paint=versions.map(v=>v.createWildlife(seed));
      outputs.forEach((ctx,i)=>paint[i](ctx,rect,env,0,0,1,{wind:1},view));
      for(const sec of moments){
        const tier=sec===37?2:0;
        const values=outputs.map((ctx,i)=>{
          ctx.drawImage(back.canvas,0,0);paint[i](ctx,rect,env,sec,tier,1,{wind:1},view);
          return ctx.getImageData(0,0,view.width,view.height).data;
        });
        const l=new Uint32Array(values[0].buffer),h=new Uint32Array(values[1].buffer),base=new Uint32Array(foundation.buffer);
        let changed=0,active=0;
        for(let j=0;j<l.length;j++){
          if(l[j]!==base[j])active++;
          if(l[j]===h[j])continue;
          const pos=j*4;let delta=0;
          for(let k=0;k<3;k++){
            const d=Math.abs(values[0][pos+k]-values[1][pos+k]);
            delta=Math.max(d,delta);result.summedRGB+=d;
          }
          if(delta>result.maxRGB){result.maxRGB=delta;result.worst={region,season,time,weather,sec,x:j%view.width,y:Math.floor(j/view.width)};}
          changed++;if(delta>8)result.above8++;
        }
        result.changed+=changed;result.activePixels+=active;result.activeFrames+=Number(active>0);result.frames++;
        // Sample the saved center-pinch projection also at the Android/iOS-like
        // phone dimensions. This enlarges the finished bitmap, like the game.
        if(sec===6 && weather==='sunny'){
          const zr=measure.zoom.canvas;
          const z=enlarged.map((ctx,i)=>{ctx.drawImage(outputs[i].canvas,...zr);return ctx.getImageData(0,0,view.width,view.height).data;});
          const a=new Uint32Array(z[0].buffer),b=new Uint32Array(z[1].buffer);
          for(let j=0;j<a.length;j++){
            if(a[j]===b[j])continue;
            const p=j*4,d=Math.max(...[0,1,2].map(k=>Math.abs(z[0][p+k]-z[1][p+k])));
            result.zoom.changed++;if(d>8)result.zoom.above8++;result.zoom.maxRGB=Math.max(result.zoom.maxRGB,d);
          }
          result.zoom.frames++;
        }
      }
      result.scenes++;
    }
  }
  return result;
}
