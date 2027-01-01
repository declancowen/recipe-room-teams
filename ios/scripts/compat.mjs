import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Answers may grow. An existing answer or field may not disappear, change
// type or become nullable/optional during an installed build's lifetime.
const types=value=>new Set(Array.isArray(value.type)?value.type:value.type?[value.type]:[]);
function compareTypes(old,next,path,findings) {
 const before=types(old),after=types(next);
 if(before.size && !after.size) findings.push(`${path}: response type became unspecified`);
 for(const type of after) if(!before.has(type) && before.size) findings.push(`${path}: new response type ${type}`);
 for(const type of before) if(!after.has(type) && after.size) findings.push(`${path}: response type ${type} removed`);
}
function compareUnions(old,next,path,findings,visit) {
 for(const key of ['anyOf','oneOf']) {
  if(!old[key]) continue;
  if(!next[key] || next[key].length!==old[key].length) { findings.push(`${path}: union changed`);continue; }
  old[key].forEach((item,index)=>visit(item,next[key][index],`${path}.${key}[${index}]`));
 }
}
export function compatibility(oldSchema,newSchema) {
 const findings=[];
 const visit=(old,next,path)=>{
  if(!next){findings.push(`${path}: removed`);return;}
  if(old.$ref && old.$ref!==next.$ref){findings.push(`${path}: reference changed`);return;}
  compareTypes(old,next,path,findings);
  for(const [key,value] of Object.entries(old.properties??{})) visit(value,next.properties?.[key],`${path}.${key}`);
  for(const key of old.required??[]) if(!(next.required??[]).includes(key)) findings.push(`${path}.${key}: no longer required`);
  if(old.items)visit(old.items,next.items,`${path}[]`);
  compareUnions(old,next,path,findings,visit);
 };
 for(const [name,value] of Object.entries(oldSchema.$defs??{})) visit(value,newSchema.$defs?.[name],name);
 return [...new Set(findings)];
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
 const current=JSON.parse(readFileSync(resolve(root,'shared-schema/generated/api.schema.json'),'utf8'));
 const cutoff=Date.now()-90*86400000;
 const tags=execFileSync('git',['for-each-ref','--format=%(refname:short)|%(creatordate:unix)','refs/tags/ios-v*'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
 let compared=0,failures=0;
 for(const row of tags) {
  const [tag,seconds]=row.split('|');if(Number(seconds)*1000<cutoff)continue;
  const old=JSON.parse(execFileSync('git',['show',`${tag}:shared-schema/generated/api.schema.json`],{cwd:root,encoding:'utf8'}));
  const found=compatibility(old,current);compared++;failures+=found.length;
  if(found.length)process.stderr.write(`${tag}:\n${found.join('\n')}\n`);
 }
 process.stdout.write(`Compared ${compared} unexpired iOS tag(s); ${failures} incompatible changes.\n`);
 process.exitCode=failures?1:0;
}
