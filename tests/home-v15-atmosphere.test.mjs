import assert from 'node:assert/strict';
import test from 'node:test';
import {cloudPalette} from '../home-environment/v15/clouds.mjs';
import {petalFlight} from '../home-environment/v15/atmosphere.mjs';
import {SKY_LIGHT} from '../home-environment/v15/sky-light.mjs';

test('painted light direction, warm direct light and cool ambient survive in sunset clouds', () => {
  const src = '/assets/home-seasons/summer/sea-evening.webp';
  const p = cloudPalette(src,'evening',.8);
  assert.ok(p.lit[0]>p.lit[2]+35);
  assert.ok(p.source>0 && p.source<1);
  assert.ok(p.shade[0]<p.lit[0]);
  assert.ok(Object.keys(SKY_LIGHT).length>128);
});

test('petals bank in moving air, slow down at landing and launch from another place on each pass', () => {
  const a=petalFlight(3,10,.2,.14), b=petalFlight(3,10,1.45,.14);
  assert.notEqual(a.x,b.x);
  assert.notEqual(a.roll,b.roll);
  assert.ok(Math.abs(a.y-petalFlight(3,10.001,.2,.14).y)<.001);
  assert.notEqual(a.x,petalFlight(3,10+a.duration,.2,.14).x);
  const late=petalFlight(3,20*86400,.9,.14);
  const settling=late.born+late.duration*.86;
  const lateFace=t=>Math.cos(petalFlight(3,t,.9,.14).roll);
  assert.ok(Math.abs(lateFace(settling)-lateFace(settling+.001))<.004);
  const landed=a.born+a.duration*.94;
  assert.equal(petalFlight(3,landed,.2,.14).y,petalFlight(3,landed+.2,.2,.14).y);
});

test('regional leaf waves keep roots and mask edges fixed', async()=>{
  const {regionalTip}=await import('../home-environment/v15/foliage.mjs');
  const spot=[250,400,50,60,.8,250,459],wind={bend:1,stir:.8},strength={bend:0,quick:true,flutter:1};
  for (const region of ['deepsea','countryside','jungle','river_lake','memory_lake']) {
    assert.equal(Object.values(regionalTip(region,spot,wind,15,2,250,459,strength)).every(v=>v===0),true);
    assert.deepEqual(regionalTip(region,spot,wind,15,2,300,400,strength),{dx:0,dy:0});
    assert.ok(Math.abs(regionalTip(region,spot,wind,15,2,250,400,strength).dx)<4);
  }
});

test('displayed cloud alpha, the stellar veil and the ground projection sample the same seeded banks',async()=>{
  const {cloudVeil,paintClouds,paintCloudRelief}=await import('../home-environment/v15/clouds.mjs');
  const {skyFound,cloudVeil:legacy}=await import('../home-environment/living/clouds.mjs');
  const oldPath=globalThis.Path2D;
  globalThis.Path2D=class {rect(){} addPath(){}};
  try {
    const writes=[];
    const doc={createElement:()=>({getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:img=>writes.push(img.data)
    })})};
    const ctx={drawImage(){},save(){},restore(){},clip(){},globalAlpha:1};
    const image={src:'/assets/home-seasons/summer/sea-night.webp'};
    const seconds=52, cover=.68, look={thick:.72,bright:.82,cover,travel:43,shift:[.23,.54,.33,.71]};
    const sky=skyFound(image,'sea',doc), scene={region:'sea',time:'night',season:'summer'};
    paintClouds(ctx,image,'sea','night',seconds,cover,doc,look);
    const raster=writes[0];
    const x=74,y=18, point=(y*200+x);
    const alpha=cloudVeil('sea',x*5,y*5,seconds,cover,look,'night',0);
    assert.ok(alpha>.03 && alpha<.95);
    assert.ok(Math.abs(raster[point*4+3]-alpha*sky.mask[point])<=1);
    paintCloudRelief(ctx,scene,sky,seconds,look,0,doc);
    const sx=14,sy=11,near=Math.sqrt((sy+.5)/20);
    const u=((sx+.5)/32-.5)*(1.04-.53*near)+.55, d=.75-.49*near;
    const shadow=cloudVeil('sea',1000*u,.244*d*1500,seconds,cover,look,'night',0);
    assert.ok(Math.abs(writes[1][(sy*32+sx)*4+3]-255*shadow*(.42+.58*near))<=1);
    assert.equal(cloudVeil('sea',x*5,y*5,seconds,cover,look,'night',2),legacy('sea',x*5,y*5,seconds,cover,look));
  } finally {
    if (oldPath) globalThis.Path2D=oldPath; else delete globalThis.Path2D;
  }
});
