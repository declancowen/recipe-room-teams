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
const recordedFiles=await readdir(join(folder,'through-store')).catch(error=>{
 if(error.code==='ENOENT') return [];
 throw error;
});
for(const file of recordedFiles) files.add(`through-store/${file}`);
const reviewFiles=await readdir(join(folder,'review')).catch(error=>{
 if(error.code==='ENOENT') return [];
 throw error;
});
for(const file of reviewFiles) files.add(`review/${file}`);
const differences=await readFile(join(root,'ios/DESIGN-DIFFERENCES.md'),'utf8');
const link=(file,label=file)=>files.has(file)?`[${label}](${file})`:`${label} (not rendered)`;
let md=`# Recipe Room native screen gallery\n\nGenerated ${new Date().toISOString()}. These are macOS NSHostingView renders of SwiftUI content, with design-only bars and sidebar. They are not simulator screenshots.\n\nLogical sizes: iPhone 393×852, small iPhone 375×667, iPad landscape 1194×834, portrait 834×1194, narrow window 507×834. PNGs are 2× pixels. Each screen has both themes at all five widths, phone state variants and a full-height long-content image.\n\n[Visual index](index.html). [Implementation and wiring](${join(root,'ios/README.md')}).\n\n${differences}\n\n## Screens\n\n| Screen | Five widths, light | Five widths, dark | Phone states | Full content | Review sheets |\n|---|---|---|---|---|---|\n`;
let html='<!doctype html><meta charset="utf-8"><title>Recipe Room native gallery</title><style>body{font:16px system-ui;margin:24px;background:#eee;color:#222}nav{display:flex;gap:12px;flex-wrap:wrap;position:sticky;top:0;background:#eee;padding:12px}section{margin:32px 0}figure{display:inline-block;vertical-align:top;margin:8px}img{max-width:300px;max-height:600px;object-fit:contain;object-position:top}figcaption{max-width:300px;font-size:12px}summary{cursor:pointer}pre{white-space:pre-wrap}</style><h1>Recipe Room native gallery</h1><p>macOS design renders, not simulator screenshots. Select an image for its original PNG.</p><nav>'+screens.map(s=>`<a href="#${s}">${s}</a>`).join('')+'</nav>';
function figures(names){return names.filter(n=>files.has(n)).map(n=>`<figure><a href="${n}"><img loading="lazy" src="${n}" alt="${n}"></a><figcaption>${n}</figcaption></figure>`).join('');}
for(const s of screens){
 const ready=themes.map(t=>forms.map(f=>link(`${f}-${t}-${s}.png`,f)).join(' · '));
 const variants=themes.map(t=>states.map(v=>link(`iphone-${t}-${s}-${v}.png`,`${t} ${v}`)).join(' · ')).join('<br>');
 const full=themes.map(t=>link(`iphone-${t}-${s}-long-full.png`,t)).join(' · ');
 const contacts=['ready','states'].map(set=>link(`review/${s}-${set}.png`,set)).join(' · ');
 md+=`| ${s} | ${ready[0]} | ${ready[1]} | ${variants} | ${full} | ${contacts} |\n`;
 html+=`<section id="${s}"><h2>${s}</h2>${figures(themes.flatMap(t=>forms.map(f=>`${f}-${t}-${s}.png`)))}<details><summary>Empty, loading, offline, error and long</summary>${figures(themes.flatMap(t=>states.map(v=>`iphone-${t}-${s}-${v}.png`)))}</details><p>${themes.map(t=>`<a href="iphone-${t}-${s}-long-full.png">Full long ${t}</a>`).join(' · ')}</p></section>`;
}
if(recordedFiles.length){
 md+='\n## Recorded reading projections\n\nThese images pass captured local-server JSON through Client → Answers → WindowModel. They use no network and are not native interaction evidence. Sidebar and adjacent design panes remain samples.\n\n| Screen | Light | Dark |\n|---|---|---|\n';
 html+='<section><h2>Recorded reading projections</h2><p>Local fixture transport through Client → Answers → WindowModel; no network or native interaction proof. Sidebar and adjacent design panes remain samples.</p>';
 for(const screen of screens){
  const names=themes.flatMap(theme=>forms.map(form=>`through-store/${form}-${theme}-${screen}.png`));
  if(!names.some(name=>files.has(name))) continue;
  md+=`| ${screen} | ${themes.map(theme=>forms.map(form=>link(`through-store/${form}-${theme}-${screen}.png`,form)).join(' · ')).join(' | ')} |\n`;
  html+=`<h3>${screen}</h3>${figures(names)}`;
 }
 html+='</section>';
}
const proofs=['iphone-light-design.png','ipad-landscape-dark-design.png'].filter(file=>files.has(file));
if(proofs.length){
 md+='\n## Initial rendering proof\n\nThese first-screen proofs predate the final design refresh: '+proofs.map(file=>link(file)).join(' · ')+'.\n';
 html+='<section><h2>Initial rendering proof</h2><p>Predates the final design refresh.</p>'+figures(proofs)+'</section>';
}
html+='<h2>Known differences</h2><pre>'+differences.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre>';
await writeFile(join(folder,'index.md'),md);await writeFile(join(folder,'index.html'),html);
process.stdout.write(`Indexed ${screens.length} screens and ${[...files].filter(f=>f.endsWith('.png')).length} PNGs.\n`);
