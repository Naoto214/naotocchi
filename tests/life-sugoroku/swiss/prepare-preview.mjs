// Invoke from the repository root. The existing exporter requires an empty target.
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {copyFileSync,cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
if(!process.argv[2])throw Error('試遊版の出力先を指定してください');
const out=resolve(process.argv[2]);
execFileSync(process.execPath,['tools/life-sugoroku/package.mjs',out],{stdio:'inherit'});
for(const name of ['bgm-v2.js','bgm-subapps.js'])copyFileSync(name,join(out,name));
cpSync('assets/bgm',join(out,'assets/bgm'),{recursive:true});
copyFileSync('tests/life-sugoroku/swiss/qa.html',join(out,'qa.html'));

mkdirSync(join(out,'qa'),{recursive:true});
copyFileSync('tests/life-sugoroku/swiss/qa.html',join(out,'qa/index.html'));
cpSync('docs/jungfrau-stage/qa',join(out,'qa/gallery'),{recursive:true});

mkdirSync(join(out,'qa/scenery'),{recursive:true});
copyFileSync('tests/life-sugoroku/swiss/scenery-review.html',join(out,'qa/scenery/index.html'));
cpSync('docs/jungfrau-stage/pilot',join(out,'qa/scenery/captures'),{recursive:true});

// Only the private playtest export adds the comparison shortcut to title screens.
for(const page of ['index.html','v4.html']){
 const path=join(out,'prototypes/life-sugoroku',page);
 const link='<aside class="scenery-preview-link"><a href="/qa/full/">48マスの景観を確認する →</a></aside>';
 const styles=`<style>.scenery-preview-link{display:none}body:has(.stage-list,.region-map) .scenery-preview-link{display:block;max-width:32rem;margin:.75rem auto 2rem;padding:0 1rem}.scenery-preview-link a{display:block;padding:.9rem 1rem;text-align:center;font-weight:bold;background:#315b47;color:white;border-radius:.75rem;text-decoration:none}</style>`;
 const html=readFileSync(path,'utf8').replace('</head>',styles+'</head>').replace('</body>',link+'</body>');
 writeFileSync(path,html);
}

cpSync('docs/jungfrau-stage/full-board',join(out,'qa/full'),{recursive:true});

cpSync('docs/life-sugoroku/qa/route-inspection',join(out,'qa/inspection'),{recursive:true});
