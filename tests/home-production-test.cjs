const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const cp=require('node:child_process');
// Workflows check out the exact PR head even though GITHUB_REF names the
// synthetic merge ref. Compare the main ancestor actually incorporated into
// that checkout; HEAD^1 is a previous PR commit in this configuration.
const testedMain=(process.env.GITHUB_EVENT_NAME==='push'&&process.env.GITHUB_REF==='refs/heads/main')
 ? cp.execFileSync('git',['rev-parse','HEAD^1'],{encoding:'utf8'}).trim()
 : cp.execFileSync('git',['merge-base','HEAD','origin/main'],{encoding:'utf8'}).trim();
test('production entry activates approved art and egg presentation without preview save keys',()=>{
 const html=fs.readFileSync('index.html','utf8');
 assert.match(html,/home-production-diorama\.js/);
 assert.match(html,/home-production-model\.js/);
 assert.match(html,/home-production-egg\.mjs/);
 assert.match(html,/home-art\.css/);assert.match(html,/home-v8\.css/);
 assert.doesNotMatch(html,/naotocchi-home-v9-(?:qa|play|sheet)/);
 assert.match(fs.readFileSync('script.js','utf8'),/const SAVE_KEY = 'naotocchi-save-v1'/);
});
test('all thirteen default scenes use approved source images and valid navigation',async()=>{
 assert.ok(fs.existsSync('home-production-manifest.mjs'),'production manifest is connected');
 const {ART_CANDIDATES,selectRecoveredScene}=await import('../home-production-manifest.mjs');
 const expected={home:'home-interior-c',forest:'forest-waterfall',river_lake:'water-g',city:'city',countryside:'countryside',mountain:'mountain',snow:'snow',sea:'sea-b2',jungle:'jungle',desert:'desert',deepsea:'deepsea',star_stop:'star-new',memory_lake:'lake-new'};
 assert.equal(ART_CANDIDATES.length,13);
 for(const [region,id] of Object.entries(expected)){const scene=selectRecoveredScene(region);assert.equal(scene.candidate,id,region);const asset=ART_CANDIDATES.find(a=>a.id===id);assert.ok(fs.existsSync(asset.src),asset.src);assert.ok(scene.ground.length>=3);assert.ok(scene.points.length>0);assert.equal(selectRecoveredScene(region,'water'),scene,'production ignores preview candidate');}
});
test('production distribution retains every existing main file and includes only approved home art',async()=>{
 const allow=JSON.parse(fs.readFileSync('tools/pages/allowlist.json'));
 assert.ok(allow.files.includes('home-production-world.mjs'));
 const main=JSON.parse(cp.execFileSync('git',['show',testedMain+':tools/pages/allowlist.json']));
 for(const f of main.files)assert.ok(allow.files.includes(f),'retained '+f);
 const {ART_CANDIDATES}=await import('../home-production-manifest.mjs');
 for(const a of ART_CANDIDATES)assert.ok(allow.files.includes(a.src),a.src);
 assert.ok(!allow.files.some(f=>/^assets\/home-.*\.png$/.test(f)));
});
test('QA measures the fixed notification slot rather than the optional message contents',()=>{
 assert.match(fs.readFileSync('tools/home-production-qa.cjs','utf8'),/notice:document.getElementById\('homeEventSlot'\).getBoundingClientRect\(\).height/);
});
test('QA measures the visible comment region for historical and current layouts',()=>{
 const source=fs.readFileSync('tools/home-production-qa.cjs','utf8');
 const match=source.match(/speech:(document\.getElementById\([^\n]*?\)\.getBoundingClientRect\(\)\.height)/);
 assert.ok(match,'the QA detail exposes its actual comment measurement');
 for(const version of [undefined,'8','9','10','11','12']){
  const dock=['10','11','12'].includes(version);
  const document={body:{dataset:{homeViewportVersion:version}},getElementById:id=>({getBoundingClientRect:()=>({height:{speechSlot:dock?0:76,homeCommentDock:dock?76:0}[id]})})};
  assert.equal(require('node:vm').runInNewContext(match[1],{document}),76,`visible comment in viewport ${version||'legacy'}`);
 }
});
test('production runtime harness loads the exact shipped presenter and model',()=>{
 const h=require('./helpers/runtime-harness.cjs').harness({homeDiorama:true,productionHome:true});
 assert.equal(h.window.NaotocchiHomeDiorama,require('../home-production-diorama.js'));
 assert.equal(h.window.NaotocchiHomeDioramaModel,require('../home-production-model.js'));
});
test('latest-main game catalogs, conversations, formal images and other games stay byte-identical',()=>{
 const cp=require('child_process');const unchanged=['assets/characters','prototypes','conversation-*.js','relationship-*.js','individuality*.js','item-*.js','games.js','quick.js','script.js','style.css','ui.css','character-world-master.v1.js'];
 // Pin the exact V1 choice, navigation and presentation edits. All other
 // files in the protected directories still go through the previous guards.
 const notation=require('./helpers/approved-notation-v6.cjs');
 notation.verifyCurrent();
 for(const file of Object.keys(notation.files))unchanged.push(':(exclude)'+file);
 const v18Scope=require('./helpers/approved-card459-v18.cjs');v18Scope.verify();
 for(const file of Object.keys(v18Scope.files))unchanged.push(':(exclude)'+file);
 const bgmScope=require('./helpers/approved-bgm-scope.cjs'); bgmScope.verify();
 for(const file of Object.keys(bgmScope.baseline))unchanged.push(':(exclude)'+file);
 const cardScope=require('./helpers/approved-card-integration-v16.cjs');cardScope.verify();
 for(const file of Object.keys(cardScope.files))unchanged.push(':(exclude)'+file);
 const kanjiScope=require('./helpers/approved-kanji-v17.cjs');kanjiScope.verify();
 for(const file of Object.keys(kanjiScope.files))unchanged.push(':(exclude)'+file);
 const checkedBlob=file=>Object.hasOwn(bgmScope.baseline,file)?bgmScope.restoredBlob(file):(cardScope.originalBlob(file)||kanjiScope.originalBlob(file)||v18Scope.originalBlob(file)||notation.files[file]?.before||cp.execFileSync('git',['hash-object','--',file],{encoding:'utf8'}).trim());
 const homeUI = {
  "individuality-data.js": "1f555e84bd5ebd56d1bcfa8cd4e313ad8f441e7c",
  "prototypes/card-game/app.mjs": "b3180cb0d788580a839521c55f76554bb8cf11a2",
  "prototypes/card-game/index.html": "ce413c0598e51e15f7f0145502b87793a4bf09f0",
  "prototypes/card-game/tests/browser.cjs": "b05d6899f9eb17c903df25e47188c9295c436abd",
  "prototypes/card-game/tests/home-return-browser.cjs": "8d15849f16840bb4f4db249e9d40d4c1d2e0dd3e",
  "prototypes/life-sugoroku/index.html": "193ea229c806041c9dc9ce93aca86bfb86d39c2c",
  "prototypes/life-sugoroku/legacy.html": "4a8608e1e96bcf87242ed45a84c393cc4f05d67c",
  "prototypes/life-sugoroku/main-v4.mjs": "737656fdc69b133f75401959f169c26054d6bec4",
  "prototypes/life-sugoroku/main.mjs": "16a57405d63c11e99f0ccf45135cf3a35e1bc6a1",
  "prototypes/life-sugoroku/v4.html": "193ea229c806041c9dc9ce93aca86bfb86d39c2c",
  "prototypes/naopoyo-time-hand-chapter1/build-preview.mjs": "949c11c5d16469277c3a2d0f1a333088e1b735d9",
  "prototypes/naopoyo-time-hand-chapter1/index.html": "d34a826b9ae1cc00306624213a9967d33ccf8820",
  "script.js": "d3c610f1d6c03d38c6fe377d8453194b54cb911b"
};
 for (const [file, blob] of Object.entries(homeUI)) {
  assert.equal(checkedBlob(file),blob,'home UI V1 reviewed bytes: '+file);
  unchanged.push(':(exclude)'+file);
 }
 // Owner-requested CARD GAME lover text rewording (doc 481, PR #538, 2026-11-12): text only,
 // no rule/CPU/art/save change. Permit only these exact bytes, not later CARD GAME edits.
 const loverText481 = {
  "prototypes/card-game/full-catalog.mjs": "a4d85838327a6206a7a2320a45d0462c40844213",
  "prototypes/card-game/tests/catalog.test.mjs": "41a3610307e7d3969c67c8218699c8934ff2acbc",
  "prototypes/card-game/tests/doodle-jump.test.mjs": "1163a0ccddb243a381ddb54233f0429d7abd8c3a",
  "prototypes/card-game/tests/lover-text-fix.test.mjs": "1b87d73b42899d78e07428d9c4331f8af3200c39",
  "prototypes/card-game/tests/lover-text-readability.test.mjs": "0e2c3775ab12e606434769d49f350c2640e2092d",
  "prototypes/card-game/tests/tier1-direct.test.mjs": "69d64fde257ba498d3fe451d3757653c7ae0a53e"
};
 for (const [file, blob] of Object.entries(loverText481)) {
  assert.equal(checkedBlob(file),blob,'doc 481 reviewed bytes: '+file);
  unchanged.push(':(exclude)'+file);
 }
 // FIRST START permits only the exact owner-approved files/bytes from PR #511.
 // Keep every other prototype (CARD GAME/naopoyo included) and asset protected.
 const firstStart='8de189af03dc3bf9ca0139982341edc5c33b5518';
 const approved=new Set(cp.execFileSync('git',['ls-tree','-r','--name-only',firstStart,'--','prototypes/life-sugoroku'],{encoding:'utf8'}).trim().split('\n'));
 // Owner approved PR #516 with FIRST START on 2026-11-04. Permit only
 // these exact files at that immutable merge, not future minigame edits.
 const polish='e834ae10f2f26aec7c99c7bb8cd3744acce184dc';
 // Compare the reconstructed sheets to the same immutable release, so an
 // unrelated edit still fails even when the current main includes this fix.
 for (const file of ['style.css', 'ui.css']) {
  const restored = notation.restorePerformanceRelease(file, fs.readFileSync(file));
  const historical = cp.execFileSync('git', ['show', polish + ':' + file]);
  assert.deepEqual(restored, historical, 'card layout delta only: ' + file);
  unchanged.push(':(exclude)' + file);
 }
 const polishFiles=new Set(['games.js','quick.js','script.js',
  'prototypes/life-sugoroku/official-host-v4.js',
  'prototypes/life-sugoroku/official/controls.css',
  'prototypes/life-sugoroku/official/controls.js',
  'prototypes/life-sugoroku/official/games.js',
  'prototypes/life-sugoroku/official/quick.js']);
 // Owner approved PR #519 (CARD GAME card-name display) on 2026-11-05. Permit only
 // these exact files at its reviewed head, not the CARD GAME directory or later edits.
 const cardNames='ed2ba9b895bef2ad5b165986ccc5fb870a6e744e';
 const cardNameFiles=new Set([
  'prototypes/card-game/card-name-display-20261104/README.md',
  'prototypes/card-game/card-name-display-20261104/app-390x844-collection.png',
  'prototypes/card-game/card-name-display-20261104/app-390x844-detail.png',
  'prototypes/card-game/card-name-display-20261104/app-844x390-collection.png',
  'prototypes/card-game/card-name-display-20261104/app-844x390-detail.png',
  'prototypes/card-game/card-name-display-20261104/browser-audit.json',
  'prototypes/card-game/card-name-display-20261104/compare-after.png',
  'prototypes/card-game/card-name-display-20261104/compare-before.png',
  'prototypes/card-game/card-name-display-20261104/match-hotseat-7-390x844.png',
  'prototypes/card-game/card-name-display-20261104/match-hotseat-8-390x844.png',
  'prototypes/card-game/card-name-display-20261104/match-hotseat-8-844x390.png',
  'prototypes/card-game/card-title-lines.mjs',
  'prototypes/card-game/rulebook-content.mjs',
  'prototypes/card-game/style.css',
  'prototypes/card-game/tests/card-name-display.test.mjs',
  'prototypes/card-game/tests/card-name-layout.browser.cjs',
  'prototypes/card-game/ui-context.mjs',
  'prototypes/card-game/ui-presentation.mjs',
  'prototypes/card-game/ui-session.mjs']);
 const reviewed=JSON.parse(fs.readFileSync('docs/naopoyo-time-hand-chapter1-20261102/ci-repair/reviewed-prototype-blobs.json')).files;
 // U18 (owner-approved 2026-11-05): Draft PR #498's experiment directory only. It is never served (checked here and in
 // tests/pages/test_experiment_not_served.py); every other protected path, including every other prototype, stays covered.
 const experiments=['prototypes/card-game/variable-life-20261031'];
 const allow=JSON.parse(fs.readFileSync(require('path').join(__dirname,'..','tools/pages/allowlist.json'),'utf8')).files;
 for(const dir of experiments)assert.equal(allow.filter(f=>f===dir||f.startsWith(dir+'/')).length,0,'experiment files must not be served: '+dir);
 const changed=cp.execFileSync('git',['diff','--name-only',testedMain,'--',...unchanged,...experiments.map(d=>':(exclude)'+d)],{encoding:'utf8'}).trim().split('\n').filter(Boolean);
 assert.deepEqual(changed.filter(file=>!approved.has(file)&&!polishFiles.has(file)&&!cardNameFiles.has(file)&&!Object.hasOwn(reviewed,file)),[],'unapproved protected file changes');
 const originalAdditions=changed.filter(file=>!polishFiles.has(file)&&!cardNameFiles.has(file)&&!Object.hasOwn(reviewed,file));
 const cardNameChanges=changed.filter(file=>cardNameFiles.has(file));
 if(cardNameChanges.length) assert.equal(cp.execFileSync('git',['diff','--name-only',cardNames,'--',...cardNameChanges],{encoding:'utf8'}).trim(),'','PR #519 files must match approved bytes');
 if(originalAdditions.length) assert.equal(cp.execFileSync('git',['diff','--name-only',firstStart,'--',...originalAdditions],{encoding:'utf8'}).trim(),'','FIRST START additions must match approved bytes');
 assert.equal(cp.execFileSync('git',['diff','--name-only',polish,'--',...[...polishFiles].filter(file=>!Object.hasOwn(homeUI,file)&&!Object.hasOwn(notation.files,file))],{encoding:'utf8'}).trim(),'','PR #516 files must match approved bytes');
 for(const [file,hash] of Object.entries(reviewed)){
  assert.ok(fs.existsSync(file),'retained approved file: '+file);
  assert.equal(checkedBlob(file),homeUI[file] || hash,'approved bytes: '+file);
 }
 const original=cp.execFileSync('git',['ls-tree','--name-only','e0c5c52671666e8ab06b37afabf3eeae29f530fa'],{encoding:'utf8'}).trim().split('\n').filter(p=>p.startsWith('home-')&&/\.(js|mjs|css)$/.test(p));
 // The startup repair only moves the pure route function out of the module
 // that imports optional 3D. Reconstruct the original files byte-for-byte;
 // Historical reconstruction is pinned; current opt-in changes are exercised
 // by the V2/V3 behavior tests. All unrelated rendering stays protected.
 // V2 deliberately changes the opt-in planner; legacy mode is compared
 // behaviorally against these pinned bytes in home-movement-v2-test.cjs.
 const route=cp.execFileSync('git',['show','6ab53fc23747fc1982089939206c1b6087643953:home-route-navigation.mjs'],{encoding:'utf8'}).replace('// Pure presentation routes, independent of the optional 3D renderer.\n','');
 const splitFiles=['home-art-navigation.mjs','home-terrain-navigation.mjs','home-recovered-navigation.mjs'];
 for(const file of splitFiles){
  let restored=fs.readFileSync(file,'utf8');
  if(file==='home-art-navigation.mjs')restored=cp.execFileSync('git',['show','e7032c2862320296b88969a6125ddb52af3d228a:'+file],{encoding:'utf8'}).replace(/from '\.\/home-route-navigation\.mjs(?:\?v=[^']+)?'/,"from './home-terrain-navigation.mjs'").replace('createArtNavigation(spec,host,stage,{stableGrid=false}={})','createArtNavigation(spec,host,stage)').replace(',gridOrigin:stableGrid?t.project({x:0,z:0}):null','');
  else if(file==='home-recovered-navigation.mjs')restored=notation.restoreBytes(file,Buffer.from(restored)).toString('utf8').replace(/from '\.\/home-art-navigation\.mjs(?:\?v=[^']+)?'/,"from './home-art-navigation.mjs'").replace('createRecoveredNavigation(spec,host,stage,options)','createRecoveredNavigation(spec,host,stage)').replace('createArtNavigation(spec,host,stage,options)','createArtNavigation(spec,host,stage)');
  else restored=restored.replace("import {createTerrainNavigation} from './home-route-navigation.mjs';\nexport {createTerrainNavigation} from './home-route-navigation.mjs';\n",route);
  assert.equal(restored,cp.execFileSync('git',['show','e0c5c52671666e8ab06b37afabf3eeae29f530fa:'+file],{encoding:'utf8'}),'mechanical route extraction only: '+file);
 }
 const namedHomeFiles=original.filter(file=>Object.hasOwn(kanjiScope.files,file));
 for(const file of namedHomeFiles)assert.equal(kanjiScope.restore(file,fs.readFileSync(file,'utf8')),cp.execFileSync('git',['show','e0c5c52671666e8ab06b37afabf3eeae29f530fa:'+file],{encoding:'utf8'}),'only exact V17 home display name: '+file);
 assert.equal(cp.execFileSync('git',['diff','--name-only','e0c5c52671666e8ab06b37afabf3eeae29f530fa','--',...original.filter(file=>!splitFiles.includes(file)&&!namedHomeFiles.includes(file))],{encoding:'utf8'}).trim(),'');
});
