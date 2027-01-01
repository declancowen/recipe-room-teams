import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const script=resolve(root,'ios/scripts/sync.mjs');
for(const file of ['ios/Core/Sources/RecipeRoomCore/Generated/Protocol.swift','ios/Core/Sources/RecipeRoomUI/Design/Tokens.generated.swift','ios/Core/Sources/RecipeRoomUI/Design/Words.generated.swift']) {
 test(`sync rejects a deliberate edit to ${file}`,async()=>{
  const path=resolve(root,file),original=await readFile(path);
  try {
   await writeFile(path,Buffer.concat([original,Buffer.from('\n// deliberate drift\n')]));
   const result=spawnSync(process.execPath,[script,'--check'],{cwd:root,encoding:'utf8',env:process.env});
   assert.notEqual(result.status,0);
   assert.match(result.stderr,new RegExp(`Generated file drift: ${file.replaceAll('.','\\.')}`));
  } finally { await writeFile(path,original); }
 });
}
