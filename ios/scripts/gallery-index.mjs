import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
if(!process.argv[2]) throw new Error('Pass the render folder outside the repository.');
const folder=resolve(process.argv[2]);
if(folder===root || folder.startsWith(root+'/')) throw new Error('Render evidence belongs outside the public repository.');
await mkdir(folder,{recursive:true});
const source=await readFile(join(root,'ios/Core/Sources/RecipeRoomUI/Screens/Screen.swift'),'utf8');
const block=source.slice(source.indexOf('case arrival'),source.indexOf('public var id:'));
const screens=block.replaceAll('case ','').split(/[\s,]+/).filter(Boolean);
const forms=['iphone','iphone-small','ipad-landscape','ipad-portrait','ipad-narrow'];
const themes=['light','dark'],states=['empty','loading','offline','error','long'];
const files=new Set(await readdir(folder));
const differences=await readFile(join(root,'ios/DESIGN-DIFFERENCES.md'),'utf8');
const link=(file,label=file)=>files.has(file)?`[${label}](${file})`:`${label} (not rendered)`;
let md=`# Recipe Room native screen gallery\n\nGenerated ${new Date().toISOString()}. These are macOS NSHostingView renders of SwiftUI content, with design-only bars and sidebar. They are not simulator screenshots.\n\nLogical sizes: iPhone 393×852, small iPhone 375×667, iPad landscape 1194×834, portrait 834×1194, narrow window 507×834. PNGs are 2× pixels. Each screen has both themes at all five widths, phone state variants and a full-height long-content image.\n\n[Visual index](index.html). [Implementation and wiring](${join(root,'ios/README.md')}).\n\n${differences}\n\n## Screens\n\n| Screen | Five widths, light | Five widths, dark | Phone states | Full content |\n|---|---|---|---|---|\n`;
let html='<!doctype html><meta charset="utf-8"><title>Recipe Room native gallery</title><style>body{font:16px system-ui;margin:24px;background:#eee;color:#222}nav{display:flex;gap:12px;flex-wrap:wrap;position:sticky;top:0;background:#eee;padding:12px}section{margin:32px 0}figure{display:inline-block;vertical-align:top;margin:8px}img{max-width:300px;max-height:600px;object-fit:contain;object-position:top}figcaption{max-width:300px;font-size:12px}summary{cursor:pointer}pre{white-space:pre-wrap}</style><h1>Recipe Room native gallery</h1><p>macOS design renders, not simulator screenshots. Select an image for its original PNG.</p><nav>'+screens.map(s=>`<a href="#${s}">${s}</a>`).join('')+'</nav>';
function figures(names){return names.filter(n=>files.has(n)).map(n=>`<figure><a href="${n}"><img loading="lazy" src="${n}" alt="${n}"></a><figcaption>${n}</figcaption></figure>`).join('');}
for(const s of screens){
 const ready=themes.map(t=>forms.map(f=>link(`${f}-${t}-${s}.png`,f)).join(' · '));
 const variants=themes.map(t=>states.map(v=>link(`iphone-${t}-${s}-${v}.png`,`${t} ${v}`)).join(' · ')).join('<br>');
 const full=themes.map(t=>link(`iphone-${t}-${s}-long-full.png`,t)).join(' · ');
 md+=`| ${s} | ${ready[0]} | ${ready[1]} | ${variants} | ${full} |\n`;
 html+=`<section id="${s}"><h2>${s}</h2>${figures(themes.flatMap(t=>forms.map(f=>`${f}-${t}-${s}.png`)))}<details><summary>Empty, loading, offline, error and long</summary>${figures(themes.flatMap(t=>states.map(v=>`iphone-${t}-${s}-${v}.png`)))}</details><p>${themes.map(t=>`<a href="iphone-${t}-${s}-long-full.png">Full long ${t}</a>`).join(' · ')}</p></section>`;
}
html+='<h2>Known differences</h2><pre>'+differences.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre>';
await writeFile(join(folder,'index.md'),md);await writeFile(join(folder,'index.html'),html);
process.stdout.write(`Indexed ${screens.length} screens and ${[...files].filter(f=>f.endsWith('.png')).length} PNGs.\n`);
