'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {compare, defaults, keys, bounds, normalize} = require('../public/model');
const all = Object.fromEntries(keys.map(k=>[k,true]));
const lineCents = bill => bill.groups.flatMap(g=>g.lines.map(l=>l.cents));
const sum = arr => arr.reduce((a,b)=>a+b,0);

test('18 baseline line items reconcile independently in cents', () => {
  const {before,after,saved,percent} = compare();
  assert.deepEqual(lineCents(before), [
    56064,960,35040,5000,2000,6570,13824,1460,1024,256,17532,1643,1650,11776,0,0,250,80
  ]);
  assert.deepEqual(before.groups.map(g=>g.cents),[57024,42040,23134,20825,12106]);
  assert.equal(before.total,155129);
  assert.equal(after.total,before.total);
  assert.equal(saved,0);
  assert.equal(percent,0);
});

test('all five changes and unit costs match hand calculations', () => {
  const {after,saved,percent,per10k,perUser} = compare({},all);
  assert.deepEqual(lineCents(after),[
    28032,960,26280,5000,2000,6570,3456,1460,1024,256,10159,1643,995,5888,3200,102,250,80
  ]);
  assert.equal(after.total,97355);
  assert.equal(saved,57774);
  assert.equal(saved*12,693288);
  assert.equal(percent.toFixed(2),'37.24');
  assert.deepEqual(per10k.map(n=>n.toFixed(3)),['1.034','0.649']);
  assert.deepEqual(perUser.map(n=>n.toFixed(4)),['0.0310','0.0195']);
});

test('each isolated optimization changes its intended category', () => {
  const expected = [28032,8760,10368,8028,2586];
  keys.forEach((k,i)=>{
    const {before,after,saved} = compare(defaults,{[k]:true});
    assert.equal(saved,expected[i]);
    assert.equal(before.groups[i].cents - after.groups[i].cents,saved);
  });
});

test('all 32 combinations balance across 7 workloads and never double-count', () => {
  for (const work of [defaults,bounds,{requests:0},{storage:0,nat:0,egress:0},{egress:101},{allowance:false},{storage:1,egress:1,requests:1}]) {
    for (let mask=0;mask<32;mask++) {
      const flags=Object.fromEntries(keys.map((k,i)=>[k,Boolean(mask & 1<<i)]));
      const {before,after,saved,potential,percent} = compare(work,flags);
      assert.equal(sum(lineCents(before)),before.total);
      assert.equal(sum(lineCents(after)),after.total);
      assert.equal(after.total+saved,before.total);
      assert.equal(saved,sum(keys.filter(k=>flags[k]).map(k=>potential[k])));
      assert.ok(Number.isFinite(percent) && percent>=0 && percent<=100);
      assert.ok(lineCents(after).every(n=>Number.isSafeInteger(n)&&n>=0));
    }
  }
});

test('AWS calculator VPC result and endpoint residual charge', () => {
  const {before,after} = compare({allowance:false},all);
  const c=lineCents(before);
  assert.equal(sum(c.slice(5,9))+c[10],41310);
  assert.equal(c[5]+c[6],20394);
  assert.equal(after.processed,768);
  assert.equal(sum(lineCents(after).slice(5,7)),10026);
  assert.equal(before.total-compare().before.total,900);
});

test('compress GB before allowance, with a zero floor on paid egress', () => {
  const compressed = gb=>compare({egress:gb},{compression:true});
  assert.equal(compressed(100).before.paidGB,0);
  assert.equal(compressed(101).before.paidGB,1);
  assert.equal(compressed(150).after.paidGB,0);
  assert.equal(compressed(200).after.paidGB,20);
  assert.equal(compressed(150).after.lcuHours,105);
  assert.equal(compressed(0).after.paidGB,0);
});

test('zero demand preserves provisioned capacity and avoids division by zero', () => {
  const v=compare({requests:0,users:0,egress:0,nat:0,cross:0},all);
  assert.equal(v.before.total,118513);
  assert.equal(v.after.total,79135);
  assert.deepEqual(v.per10k,[null,null]);
  assert.deepEqual(v.perUser,[null,null]);
  assert.equal(v.before.lcuHours,0);
  assert.equal(v.before.groups[2].lines[0].cents,6570);
});

test('each numeric control bounds negative, fractional, blank and oversized values', () => {
  for(const [key,limit] of Object.entries(bounds)){
    for (const invalid of [-9,NaN,'',Infinity,null,'bad']) {
      assert.equal(normalize({[key]:invalid})[key],0);
    }
    assert.equal(normalize({[key]:8.5})[key],9);
    assert.equal(normalize({[key]:1e24})[key],limit);
  }
  const v=compare(bounds,all);
  assert.equal(v.work.users,10000000);
  assert.equal(v.before.total,612629);
  assert.equal(v.after.total,337040);
  assert.equal(compare({users:10000000}).before.total,compare().before.total);
});

test('both nodes keep an active ACU floor and a shared storage bill', () => {
  const {before,after}=compare({requests:0},{database:true});
  assert.equal(before.avgACU,2);
  assert.equal(after.avgACU,1.5);
  assert.equal(after.groups[1].lines[0].cents,26280);
  assert.equal(after.groups[1].lines[1].cents,5000);
});

test('tiering keeps hot requests intact and bills transitions', () => {
  const {before,after}=compare({storage:10000},{lifecycle:true});
  assert.deepEqual(after.groups[4].lines.map(l=>l.cents),[11500,6250,200,250,80]);
  assert.deepEqual(before.groups[4].lines.slice(3),after.groups[4].lines.slice(3));
});
