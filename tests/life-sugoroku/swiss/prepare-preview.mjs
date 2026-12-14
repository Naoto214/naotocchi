// Invoke from the repository root. The existing exporter requires an empty target.
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {copyFileSync,cpSync,mkdirSync} from 'node:fs';
if(!process.argv[2])throw Error('試遊版の出力先を指定してください');
const out=resolve(process.argv[2]);
execFileSync(process.execPath,['tools/life-sugoroku/package.mjs',out],{stdio:'inherit'});
for(const name of ['bgm-v2.js','bgm-subapps.js'])copyFileSync(name,join(out,name));
cpSync('assets/bgm',join(out,'assets/bgm'),{recursive:true});
copyFileSync('tests/life-sugoroku/swiss/qa.html',join(out,'qa.html'));

mkdirSync(join(out,'qa'),{recursive:true});
copyFileSync('tests/life-sugoroku/swiss/qa.html',join(out,'qa/index.html'));
cpSync('docs/jungfrau-stage/qa',join(out,'qa/gallery'),{recursive:true});
