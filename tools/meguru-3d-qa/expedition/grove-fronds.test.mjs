import assert from 'node:assert/strict';
import test from 'node:test';
import { Triangle, Vector3 } from '../../../vendor/three-0.170.0/three.module.min.js';
import {strandGroundcover,strandForestFloor} from '../../../art/coast/strand-plants.mjs';

for(const [name,build] of [['浜の低木',strandGroundcover],['林床のシダ',strandForestFloor]]){
  test(name+'の葉のつけ根が、風が吹いても実際の茎の面に接している',()=>{
    const stalks=[],bases=new Set();
    build((a,b,c,tint,weight,cohort)=>{
      if(!cohort){stalks.push([a,b,c]);return;}
      for(const vertex of [a,b,c])if(vertex[4]===0 && vertex[5]===0)bases.add(vertex);
    },true);
    assert.ok(bases.size>=30);
    const closest=new Vector3();
    for(const gust of [0,1]){
      const bent=p=>new Vector3(p[0]+gust*(p[3]||0),p[1],p[2]);
      const faces=stalks.map(points=>new Triangle(...points.map(bent)));
      for(const base of bases){
        const point=bent(base);
        assert.ok(faces.some(tri=>tri.closestPointToPoint(point,closest).distanceToSquared(point)<1.e-9));
      }
    }
  });
}
