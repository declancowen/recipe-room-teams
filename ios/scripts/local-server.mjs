// Isolated verification server. It never reads a deployment or a .env file.
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync, openSync, closeSync, statfsSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir, loadavg } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const tooling=join(root,'ios/.tooling');
await mkdir(tooling,{recursive:true});
const record=join(tooling,'local-processes.json');
if(process.argv.includes('--stop')) {
 const state=JSON.parse(await readFile(record,'utf8'));
 if(state.stopped) { process.stdout.write('The recorded verification processes are already stopped.\n');process.exit(0); }
 for(const [pid,expected] of [[state.serverPID,join(tooling,'register-loader.mjs')],[state.postgresPID,join(state.temporary,'db')]]) {
  if(!pid) continue;
  let command='';
  try { command=execFileSync('/bin/ps',['-p',String(pid),'-o','command='],{encoding:'utf8',stdio:['ignore','pipe','ignore']}); } catch {continue;}
  if(!command.includes(expected)) throw new Error('A recorded PID no longer belongs to this verification run; it was not stopped.');
  try {process.kill(pid,'SIGTERM');} catch(e) {if(e.code!=='ESRCH')throw e;}
 }
 await writeFile(record,JSON.stringify({...state,stopped:true}));
 process.stdout.write('Sent stop only to the verified, recorded local server and Postgres PIDs.\n');process.exit(0);
}
if(existsSync(record) && !JSON.parse(await readFile(record,'utf8')).stopped) throw new Error('A local verification server is already recorded. Stop it first.');
if(loadavg()[0]>20) throw new Error('Load above 20; local server not started.');
const disk=statfsSync(root);if(disk.bavail*disk.bsize<12*1024**3) throw new Error('Less than 12 GB free; stopped.');
const pg=process.env.PG_BIN ?? '/opt/homebrew/opt/postgresql@16/bin';
const temporary=await mkdtemp(join(tmpdir(),'recipe-room-ios-'));
const common=dirname(execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{cwd:root,encoding:'utf8'}).trim());
const dependencies=process.env.RECIPE_ROOM_NODE_MODULES ?? join(common,'node_modules');
// Resolve installed tools through their existing repository checkout, while
// the workspace contract always resolves to this exact worktree's source.
const fallback=join(tooling,'fallback-loader.mjs'),registration=join(tooling,'register-loader.mjs');
await writeFile(fallback,`import { createRequire } from 'node:module';\nimport { pathToFileURL } from 'node:url';\nconst fallback=createRequire(${JSON.stringify(join(common,'server/package.json'))});\nexport async function resolve(specifier,context,next) {\n if(specifier==='@tracker/shared-schema') return next(${JSON.stringify(fileURLToPath(new URL('../../shared-schema/src/index.ts',import.meta.url)))},context);\n try { return await next(specifier,context); } catch(error) {\n if(error.code!=='ERR_MODULE_NOT_FOUND' || specifier.startsWith('.') || specifier.startsWith('/')) throw error;\n return next(pathToFileURL(fallback.resolve(specifier)).href,context);\n }\n}\n`);
await writeFile(registration,`import { register } from 'node:module';register(${JSON.stringify(fallback)},import.meta.url);\n`);
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,LANG:'en_US.UTF-8',MIGRATE_ON_START:'1',PORT:'8821',APP_URL:'http://127.0.0.1:8821',DATABASE_URL:'postgres://tracker@127.0.0.1:5481/tracker',DATABASE_URL_APP:'postgres://tracker_app:tracker_app@127.0.0.1:5481/tracker',DATABASE_URL_WORKER:'postgres://tracker_worker:tracker_worker@127.0.0.1:5481/tracker',JWT_SECRET:randomBytes(48).toString('hex'),STORAGE_DIR:join(temporary,'storage'),SEED_STUDIOS:'3'};
let state={temporary,serverPID:null,postgresPID:null,stopped:false};
await writeFile(record,JSON.stringify(state));
try {
 execFileSync(join(pg,'initdb'),['-D',join(temporary,'db'),'-U','tracker','-A','trust','--no-locale','--encoding=UTF8'],{stdio:'ignore'});
 execFileSync(join(pg,'pg_ctl'),['-D',join(temporary,'db'),'-o',`-p 5481 -h 127.0.0.1 -k ${temporary}`,'-l',join(temporary,'postgres.log'),'-w','start'],{stdio:'ignore'});
 state.postgresPID=Number((await readFile(join(temporary,'db/postmaster.pid'),'utf8')).split('\n')[0]);await writeFile(record,JSON.stringify(state));
 execFileSync(join(pg,'createdb'),['-h','127.0.0.1','-p','5481','-U','tracker','tracker'],{stdio:'ignore'});
 execFileSync(join(pg,'psql'),['-h','127.0.0.1','-p','5481','-U','tracker','-d','tracker','-c',"CREATE ROLE tracker_app LOGIN PASSWORD 'tracker_app' NOBYPASSRLS; CREATE ROLE tracker_worker LOGIN PASSWORD 'tracker_worker' NOBYPASSRLS;"],{stdio:'ignore'});
 const args=['--import',join(dependencies,'tsx/dist/loader.mjs'),'--import',registration];
 const log=openSync(join(temporary,'server.log'),'a');
 const child=spawn(process.execPath,[...args,'server/src/main.ts'],{cwd:root,env,stdio:['ignore',log,log],detached:true});
 state.serverPID=child.pid;child.unref();closeSync(log);await writeFile(record,JSON.stringify(state));
 let ready=false;
 for(let i=0;i<180;i++) { try { ready=(await fetch('http://127.0.0.1:8821/health')).ok; } catch {} if(ready)break;if(child.exitCode!==null) throw new Error('The isolated server exited; inspect its temporary log.');await new Promise(r=>setTimeout(r,500)); }
 if(!ready) throw new Error('Local server did not become healthy; inspect its recorded temporary log.');
 for(const file of ['server/scripts/seed.ts','server/scripts/dev.ts']) {
  const output=openSync(join(temporary,'seed.log'),'a');
  try { execFileSync(process.execPath,[...args,file],{cwd:root,env,stdio:['ignore',output,output]}); } finally {closeSync(output);}
 }
 process.stdout.write('Isolated verification server ready on 8821; Postgres on 5481. PIDs and temporary paths are in ios/.tooling/local-processes.json.\n');
} catch(error) {
 for(const pid of [state.serverPID,state.postgresPID]) if(pid) { try {process.kill(pid,'SIGTERM');} catch {} }
 await writeFile(record,JSON.stringify({...state,stopped:true}));throw error;
}
