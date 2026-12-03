async ({camera,w,h})=>{
  const variants=await Promise.all([15,16].map(v=>import('/home-environment/v'+v+'/wildlife.mjs')));
  const scenes=[
    ['forest','spring','day',1],['countryside','summer','day',1],['city','autumn','day',4],
    ['memory_lake','spring','day',4],['jungle','summer','day',4],['deepsea','summer','night',1],
    ['star_stop','autumn','night',1],['sea','summer','day',2],['home','winter','morning',9],
    ['desert','autumn','day',12],['snow','winter','day',3],['mountain','autumn','day',8],
    ['river_lake','summer','day',9]
  ];
  const canvas=document.createElement('canvas');
  document.body.replaceChildren(canvas);
  document.body.style.margin='0';
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const results=[];
  {
    canvas.width=w;canvas.height=h;
    const viewport={width:w,height:h};
    for(const zoom of [1,10]) {
      // The shipped camera enlarges the finished canvas with a CSS transform;
      // the backing bitmap, brush scale and trajectories are identical at 10x.
      canvas.style.transform='scale('+zoom+')';
      for(const tier of [0,1,2]) {
        const times=[[],[]],alpha=[0,0];
        for(let round=0;round<6;round++) {
          for(const k of (round%2 ? [1,0] : [0,1])){
            const start=performance.now();
            for(const [region,season,time,seed] of scenes) {
              const env={region,season,time,weather:'sunny'};
              const mode=zoom===1?'initial':'zoom';
              const [left,top,width,height]=camera[w+'x'+h+'/polished15/'+region][mode].paint;
              const rect={left,top,width,height},paint=variants[k].createWildlife(seed);
              for(let j=0;j<120;j++){
                // Emphasize the active section of the first visit including
                // approach, contact and takeoff. Never change the frame phase.
                paint(ctx,rect,env,j*.11,tier,1,{wind:1.1},viewport);
              }
            }
            // Fence all prior Canvas2D submissions before recording the batch.
            alpha[k]+=ctx.getImageData(w>>1,h>>1,1,1).data[3];
            const elapsed=performance.now()-start;
            if(round)times[k].push(+elapsed.toFixed(1));
            ctx.clearRect(0,0,w,h);
          }
        }
        results.push({w,h,zoom,tier,framesPerBatch:scenes.length*120,v15:times[0],v16:times[1]});
      }
    }
  }
  return {results};
}
