import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {createRequire} from 'node:module';import {execFileSync} from 'node:child_process';import {catalog,imageFor} from '../../prototypes/life-sugoroku/adapter.mjs';
const target=process.argv[2];if(!target||!path.isAbsolute(target))throw Error('Pass an absolute empty output directory');if(fs.existsSync(target)&&fs.readdirSync(target).length)throw Error('Output must be empty');fs.mkdirSync(target,{recursive:true});
const require=createRequire(import.meta.url),resolver=require('../../resident-expression.js');const ctx={window:{}};vm.runInNewContext(fs.readFileSync('character-world-master.v1.js','utf8'),ctx);
const paths=new Set(['ui-symbol-art.js','game-symbol-art.js','game-home-return.css','game-home-return.js','audio.js','character-world-master.v1.js','individuality-data.js','pet-expression.js','relationship-expression.js','resident-expression.js','assets/fonts/mplus-rounded-1c-regular.woff2','assets/fonts/OFL.txt','assets/characters/author/naoto.png',...['forest-v1.webp','sea-v1.webp','city-day-v2.webp','home-v1.webp'].map(n=>'assets/world/'+n)]);
for(const c of catalog(ctx.window.NAOTOCCHI_CHARACTER_WORLD_MASTER_V1))for(let stage=1;stage<=8;stage++)for(const emotion of ['normal','positive','strained'])paths.add(resolver.resolve({id:c.id,kind:c.kind,asset:imageFor(c,stage)},emotion).asset);
function collect(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=dir+'/'+entry.name;if(entry.isDirectory())collect(file);else paths.add(file);}}
collect('prototypes/life-sugoroku');
for(const file of JSON.parse(fs.readFileSync('prototypes/life-sugoroku/official/art-assets-v6.json','utf8')))paths.add(file);
for(const file of paths){if(!fs.existsSync(file))throw Error('Missing asset '+file);const dest=path.join(target,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(file,dest);}
// A standalone export opens the board game at its root. Its host has no pet home.
for (const name of ['index.html', 'v4.html', 'legacy.html']) {
  const page = path.join(target, 'prototypes/life-sugoroku', name);
  const html = fs.readFileSync(page, 'utf8');
  fs.writeFileSync(page, html.replace(/<div class="game-home-bar"><a\b[^>]*\bdata-game-home\b[^>]*>[^<]*<\/a><\/div>/, ''));
}
fs.writeFileSync(path.join(target,'index.html'),'<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>なおころ。</title><meta http-equiv="refresh" content="0;url=prototypes/life-sugoroku/"></head><body><a href="prototypes/life-sugoroku/">なおころ。を開く</a></body></html>');
const manifest={githubCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),fileCount:paths.size,files:[...paths].sort()};fs.writeFileSync(path.join(target,'build-manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({files:paths.size,githubCommit:manifest.githubCommit}));
