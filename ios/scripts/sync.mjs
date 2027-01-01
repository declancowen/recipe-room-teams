// Uses the repository's existing build tools; no app dependency is added.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, realpathSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { drawings } from './drawings.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const main = dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim());
const dependencies = process.env.RECIPE_ROOM_NODE_MODULES ?? [join(root,'node_modules'),join(main,'node_modules')].find(existsSync);
if (!dependencies) throw new Error('Install the repository dependencies before syncing.');
const require = createRequire(join(dependencies, '../package.json'));
const esbuild = createRequire(join(realpathSync(join(dependencies,'tsx')), 'package.json'))('esbuild');
const { chromium } = require('@playwright/test');
const check = process.argv.includes('--check');
const ui = 'ios/Core/Sources/RecipeRoomUI';
const core = 'ios/Core/Sources/RecipeRoomCore';
async function emit(path, value) {
  const file = join(root,path);
  if (check) {
    if (!existsSync(file) || await readFile(file,'utf8') !== value) throw new Error(`Generated file drift: ${path}`);
  } else { await mkdir(dirname(file),{recursive:true}); await writeFile(file,value); }
}
const swift = s => JSON.stringify(s).replaceAll('\\u2028','\\u{2028}').replaceAll('\\u2029','\\u{2029}');
const camel = s => s.replace(/-([a-z0-9])/g,(_,c)=>c.toUpperCase());
let protocol = await readFile(join(root,'shared-schema/generated/Protocol.swift'),'utf8');
protocol = protocol.replace(/(public enum (?!CodingKeys\b)\w+: String[^\n]*\{\n)/g, '$1        case unknown = "__unknown"\n        public init(from decoder: any Decoder) throws {\n            self = Self(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .unknown\n        }\n');
protocol = protocol.replace('let key = JSONCodingKey(stringValue: key)!', 'guard let key = JSONCodingKey(stringValue: key) else { continue }');
await emit(`${core}/Generated/Protocol.swift`,protocol);
// Import the real English registry and real web router. Browser-only edges are
// stubbed, not their pure parse/format/say implementations.
const files = ['access','account','activity','agents','app','calendar','channels','chat','chatComposer','chats','comments','doc','docs','editor','emoji','events','fileDetail','myTasks','new','nowhere','offlineBand','palette','personCard','phoneTabs','postDetail','project','projectSettings','projects','push','remind','reports','runs','said','schedule','scheduled','seen','settings','stats','taskCard','taskDetail','tasks','timeLog','timeline','tools','versionHistory'];
const entry = `${files.map(f=>`import ${JSON.stringify(join(root,`web/src/words/${f}.${existsSync(join(root,`web/src/words/${f}.tsx`))?'tsx':'ts'}`))};`).join('\n')}
import { english } from ${JSON.stringify(join(root,'web/src/data/words.ts'))};
import { parse, format, known } from ${JSON.stringify(join(root,'web/src/data/route.ts'))};
export { english, parse, format, known };`;
const bundle = await esbuild.build({ stdin:{contents:entry,resolveDir:root,sourcefile:'ios-sync.mjs'}, bundle:true,format:'esm',platform:'node',write:false,nodePaths:[dependencies,join(main,'web/node_modules')],plugins:[{name:'browser-edges',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',namespace:'stub'}));
 b.onResolve({filter:/\/host\.js$/},()=>({path:'host',namespace:'stub'}));
 b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:a.path==='react'?'export const useCallback=()=>{}; export const useEffect=()=>{}; export const useState=()=>{}; export const useSyncExternalStore=()=>{};':'export const leaveFor=()=>null;'}));
}}]});
globalThis.__TONGUE__='en';
globalThis.location = {origin:'https://fixture.invalid',pathname:'/',href:'https://fixture.invalid/'};
globalThis.localStorage = { getItem:()=>null, setItem:()=>{},removeItem:()=>{} };
const web = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const dictionary = web.english();
const plain = {}; const manual=[];
let words='// Generated from web/src/words by ios/scripts/sync.mjs.\npublic enum Words {\n';
for(const [file,parts] of Object.entries(dictionary)) {
 words+=`    public enum ${file[0].toUpperCase()+file.slice(1)} {\n`;
 for(const [part,values] of Object.entries(parts)) {
  words+=`        public enum ${part} {\n`;
  for(const [key,value] of Object.entries(values)) {
   if(typeof value==='string'){plain[`${file}.${part}.${key}`]=value; words+=`            public static let \`${key}\` = ${swift(value)}\n`;}
   else if(typeof value==='function') {
    try {
     if(value.length===1) {
      const marker='__VALUE__'; const marked=value(marker); const singular=value(1); const plural=value(2);
      const pluralTemplate=typeof plural==='string' ? plural.replaceAll('2',marker) : null;
      const numeric=typeof singular==='string' && pluralTemplate && value(5)===pluralTemplate.replaceAll(marker,'5') && value(21)===pluralTemplate.replaceAll(marker,'21') && singular!==pluralTemplate.replaceAll(marker,'1');
      if(numeric) {
       words+=`            public static func \`${key}\`(_ value: String) -> String { Int(value) == 1 ? ${swift(singular)} : ${swift(pluralTemplate)}.replacingOccurrences(of: "__VALUE__", with: value) }\n`;
      } else if(typeof marked==='string' && marked.includes(marker) && !/\bundefined\b/.test(marked)) {
       words+=`            public static func \`${key}\`(_ value: String) -> String { ${swift(marked)}.replacingOccurrences(of: "__VALUE__", with: value) }\n`;
      } else if(typeof singular==='string' && typeof plural==='string' && typeof value(5)==='string' && typeof value(21)==='string') {
       words+=`            public static func \`${key}\`(_ n: Int) -> String { n == 1 ? ${swift(singular)} : ${swift(plural.replaceAll('2','__VALUE__'))}.replacingOccurrences(of: "__VALUE__", with: String(n)) }\n`;
      } else manual.push(`${file}.${part}.${key}`);
     } else manual.push(`${file}.${part}.${key}`);
    } catch {manual.push(`${file}.${part}.${key}`);}
   }
  }
  words+='        }\n';
 }
 words+='    }\n';
}
words+='}\n';
words='import Foundation\n'+words;
await emit(`${ui}/Design/Words.generated.swift`,words);
await emit('ios/scripts/words-by-hand.txt',manual.join('\n')+'\n');
await emit(`${ui}/Resources/words.json`,JSON.stringify(plain,null,2)+'\n');
web.known({workspace:'studio',projects:[{id:'project-1',slug:'website'}]});
const room='11111111-1111-4111-8111-111111111111';
const addresses=['/studio','/studio/?tab=created','/studio/?view=calendar','/studio/projects','/studio/search?q=hello%20world','/studio/notifications','/studio/more','/studio/settings/preferences','/studio/account','/studio/chat',`/studio/chat/${room}`,`/studio/chat/${room}/${room}/${room}`,'/studio/website','/studio/website/tasks?view=board&who=mine','/studio/website/tasks/41','/studio/website/files/folder/12?type=docs','/studio/website/files/7','/studio/website/posts/8','/studio/website/events/9', '/studio/members/agents','/studio/reports?view=unassigned'];
await emit('ios/Core/Tests/RecipeRoomCoreTests/Fixtures/addresses.json',JSON.stringify(addresses.map(input=>({input,route:web.parse(input),canonical:web.format(web.parse(input))})),null,2)+'\n');
// The web's icons and empty-state drawings, as native paths.
const read = path => readFile(join(root,path),'utf8');
const icons = await read(`${ui}/Design/Icons.swift`);
const art = await esbuild.build({entryPoints:[join(root,'web/src/ui/illustrations/art.ts')],bundle:true,format:'esm',platform:'node',write:false});
const { drawing } = await import(`data:text/javascript;base64,${Buffer.from(art.outputFiles[0].text).toString('base64')}`);
const artNames = icons.match(/enum ArtName[^{]*\{\s*case ([^\n]+)/)[1].split(',').map(name=>name.trim());
await emit(`${ui}/Design/Drawings.generated.swift`,drawings({glyphs:await read('web/src/ui/glyphs.tsx'),icons,art:drawing,artNames}));
await emit(`${ui}/Resources/LUCIDE-LICENSE`,await read('web/public/lucide-LICENSE.txt'));
// Read every colour through Chromium's actual computed CSS, then a canvas
// pixel to resolve oklch and color-mix into sRGB. No handwritten colour maths.
const css=(await readFile(join(root,'web/src/theme.css'),'utf8')).replace(/^@import .*;$/gm,'').replaceAll('@theme inline',':root').replaceAll('@theme',':root');
const colourNames=['canvas','chrome','surface','sunken','panel','float','control','card','band','ink','ink-2','ink-3','side-ink','hover','track','track-on','line','line-strong','accent','accent-soft','on-accent','due','danger','side-on','art-edge','art-mid','art-lo','chart-week','chart-done','chart-added',...Array.from({length:10},(_,i)=>`tint-${i}`),...Array.from({length:10},(_,i)=>`tint-${i}-ink`)];
const sizeNames=['text-xs','text-sm','text-base','text-md','text-lg','text-xl','text-title','text-display','text-hero','text-badge','r-tile','r-row','r-field','r-card','r-pill','r-panel','row-h','control-h','nav-h','gutter','measure'];
const browser=await chromium.launch({headless:true,args:['--disable-gpu'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
let computed;
try {
 const page=await browser.newPage({viewport:{width:1194,height:834}}); await page.setContent(`<style>${css}</style><body></body>`);
 computed={};
 for(const theme of ['light','dark']) {
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  computed[theme]=await page.evaluate(({colourNames,sizeNames})=>{
   const s=getComputedStyle(document.documentElement);const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const c=canvas.getContext('2d');
   const colours={}; for(const name of colourNames){c.clearRect(0,0,1,1);c.fillStyle=s.getPropertyValue(`--${name}`).trim();c.fillRect(0,0,1,1);colours[name]=Array.from(c.getImageData(0,0,1,1).data).map(v=>v/255);}
   return {colours,sizes:Object.fromEntries(sizeNames.map(n=>[n,parseFloat(s.getPropertyValue(`--${n}`))]))};
  },{colourNames,sizeNames});
 }
 const brand = await readFile(join(root,'web/public/brand/chat-bubble-bottom-center.svg'),'utf8');
 await page.setViewportSize({width:160,height:160});
 await page.setContent(`<style>html,body{margin:0;background:transparent}svg{width:160px;height:160px;color:black}</style>${brand}`);
 const image = await page.screenshot({omitBackground:true});
 const target = join(root,`${ui}/Resources/brandmark.png`);
 if(check) { if(!existsSync(target) || !(await readFile(target)).equals(image)) throw new Error('Generated brand mark drift'); }
 else await writeFile(target,image);
 await emit(`${ui}/Resources/chat-bubble-bottom-center.svg`,brand);
 await emit(`${ui}/Resources/HEROICONS-LICENSE`,await readFile(join(root,'web/public/brand/HEROICONS-LICENSE'),'utf8'));
} finally {await browser.close();}
let tokens='// Generated from computed web/src/theme.css. Do not edit.\nimport SwiftUI\npublic enum Tokens {\n';
for(const name of colourNames){const l=computed.light.colours[name],d=computed.dark.colours[name];tokens+=`    public static let ${camel(name)} = ThemeColor(light: [${l.join(', ')}], dark: [${d.join(', ')}])\n`;}
for(const name of sizeNames)tokens+=`    public static let ${camel(name)}: CGFloat = ${computed.light.sizes[name]}\n`;
tokens+='}\n';
await emit(`${ui}/Design/Tokens.generated.swift`,tokens);
await emit('ios/scripts/tokens.snapshot.json',JSON.stringify(computed,null,2)+'\n');
process.stdout.write(check?'Generated assets match.\n':'Generated protocol, words, address fixtures and computed tokens.\n');
