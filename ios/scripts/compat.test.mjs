import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compatibility } from './compat.mjs';
const old={$defs:{Answer:{type:'object',required:['id'],properties:{id:{type:'string'},state:{type:'string',enum:['a']}}}}};
test('allows additive fields and enum values',()=>{
 const next=structuredClone(old);next.$defs.Answer.properties.extra={type:'string'};next.$defs.Answer.properties.state.enum.push('b');assert.deepEqual(compatibility(old,next),[]);
});
test('catches removed, retyped, nullable and optional fields',()=>{
 for(const change of [next=>delete next.$defs.Answer.properties.id,next=>next.$defs.Answer.properties.id.type='number',next=>next.$defs.Answer.properties.id.type=['string','null'],next=>next.$defs.Answer.required=[]]) {
  const next=structuredClone(old);change(next);assert.notEqual(compatibility(old,next).length,0);
 }
});
