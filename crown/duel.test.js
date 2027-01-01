import test from 'node:test';
import assert from 'node:assert/strict';
import {Duel,deck,LENGTH,sample} from './duel.js';
import {homeomorphic,models} from '../special/rules.js';
import {cast} from './portraits.js';
import {makeModel} from './model.js';
import {Group} from '../three.module.js';

test('the original first and third uploads are used in that order',()=>{
  assert.deepEqual(cast.map(c=>c.file),['../special/assets/first-face.png','../special/assets/third-face.png']);
});
test('each tournament covers all families, with one answer and two distinct distractors',()=>{
  let n=9;
  const rng=()=>((n=n*16807%2147483647)/2147483647);
  const seen=new Set();
  for(let i=0;i<100;i++){
    const cards=deck(rng);
    assert.equal(new Set(cards.flatMap(c=>[c.target,c.answer])).size,8);
    for(const {options,target,answer} of cards){
      seen.add(target);
      assert.equal(new Set(options).size,3);
      assert.ok(!options.includes(target));
      assert.deepEqual(options.filter(id=>homeomorphic(target,id)),[answer]);
      assert.equal(options.filter(id=>models[id].dimension!==models[target].dimension).length,1);
    }
  }
  assert.equal(seen.size,8);
});
test('each single-player card wins exactly when homeomorphic, regardless of timing',()=>{
  for(const r of [0,.15,.33,.5,.62,.77,.99])for(const i of [0,1,2]){
    const d=new Duel(1,()=>r);
    for(let k=0;k<4;k++){
      const id=d.board.options[i];
      const right=homeomorphic(d.board.target,id);
      assert.equal(d.submit('x'),false);
      assert.equal(d.submit(id),true);
      assert.equal(d.submit(id),false);
      assert.deepEqual(d.right,[right,!right]);
      assert.ok(d.finish());assert.equal(d.finish(),false);
      assert.equal(d.scores[0]+d.scores[1],k+1);
      assert.ok(d.next());
    }
  }
});
test('every pair of outcomes scores independently and a zero-point tie has no champion',()=>{
  for(const a of [true,false])for(const b of [true,false]){
    const d=new Duel(2,()=>.25);
    for(let k=0;k<4;k++){
      const pick=yes=>d.board.options.find(id=>homeomorphic(d.board.target,id)===yes);
      assert.ok(d.submit(pick(a)));assert.equal(d.finish(),false);
      assert.equal(d.submit(pick(b)),false);
      assert.ok(d.handover());assert.equal(d.handover(),false);assert.ok(d.submit(pick(b)));
      assert.deepEqual(d.right,[a,b]);assert.ok(d.finish());d.next();
    }
    assert.deepEqual(d.scores,[a?4:0,b?4:0]);
    assert.deepEqual(d.champions,[0,1].filter(i=>i?b:a));
    assert.equal(d.history.length,4);
  }
});
test('the display keeps a gap between fighters and completes the comparison before the salute',()=>{
  for(let i=0;i<=480;i++){
    const pose=sample(i/100);
    assert.ok(pose.gap>=1.34);
    if(pose.cheer>0)assert.equal(pose.morph,1);
    assert.equal(pose.done,i/100>=LENGTH);
  }
});
test('continuous geometry ends at its paired model and releases all presentation objects',()=>{
  const parent=new Group();
  for(const id of Object.keys(models)){
    const mate=Object.keys(models).find(x=>x!==id&&homeomorphic(x,id));
    const a=makeModel(parent,id,0xffffff),b=makeModel(parent,mate,0xffffff);
    for(let i=0;i<=10;i++){
      a.update(i/10);b.update(1-i/10);
      const one=a.group.children[0],two=b.group.children[0];
      assert.ok(one.scale.distanceTo(two.scale)<1e-8);
      const p=one.geometry.attributes.position,q=two.geometry.attributes.position;
      for(let j=0;j<p.count;j+=2){
        assert.ok(Math.abs(p.getX(j)-q.getX(j))+Math.abs(p.getY(j)-q.getY(j))<1e-5);
      }
    }
    a.dispose();b.dispose();assert.equal(parent.children.length,0);
  }
});

