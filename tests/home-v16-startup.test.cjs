const test = require('node:test');
const assert = require('node:assert/strict');
const {residentGrid,residentInkBand} = require('../home-production-diorama.js');

test('camera reservation preserves each valid foot and both painted ink envelopes',()=>{
  const b={left:27.3,right:175.79,top:129.6,bottom:228.31};
  const nav={
    valid:({x,y})=>y>147 || x>62 && x<115,
    depthScale:({x,y})=>.72+Math.cos(x*.017)*.09+y*.001
  };
  for (const geometry of [nav,null,{...nav,valid:()=>false}]) {
    const grid=residentGrid(b,geometry,true);
    for (const [up,down] of [[108.2,8],[136.54,17.1]]) {
      const reference=new Map(),expected={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity,maxDepth:1};
      for(let y=b.top;y<=b.bottom+.001;y+=Math.min(8,Math.max(1,b.bottom-y))){
        for(let x=b.left;x<=b.right+.001;x+=Math.min(8,Math.max(1,b.right-x))){
          if(geometry&&!geometry.valid({x,y}))continue;
          expected.left=Math.min(expected.left,x);expected.right=Math.max(expected.right,x);
          expected.maxDepth=Math.max(expected.maxDepth,geometry?.depthScale({x,y})||1);
          for(const [sy,sup,sdown] of residentInkBand({x,y,top:b.top,bottom:b.bottom,up,down},geometry)){
            expected.top=Math.min(expected.top,sy);expected.bottom=Math.max(expected.bottom,sy);
            const prev=reference.get(sy)||[0,0];reference.set(sy,[Math.max(prev[0],sup),Math.max(prev[1],sdown)]);
          }
        }
      }
      assert.deepEqual(grid.extent,expected);
      assert.deepEqual([...grid.bands].map(([sy,d])=>[sy,[up*d+5,down*d+3]]),[...reference]);
    }
  }
});
