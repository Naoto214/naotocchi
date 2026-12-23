// Only remove exact adopted hooks; all original baseline hashes remain protected.
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const baseline={
  "script.js": "d3c610f1d6c03d38c6fe377d8453194b54cb911b",
  "prototypes/card-game/index.html": "ce413c0598e51e15f7f0145502b87793a4bf09f0",
  "prototypes/life-sugoroku/index.html": "193ea229c806041c9dc9ce93aca86bfb86d39c2c",
  "prototypes/naopoyo-time-hand-chapter1/index.html": "d34a826b9ae1cc00306624213a9967d33ccf8820",
  "prototypes/naopoyo-chapter1/index.html": "7ae48ffb5d4e24ea87b781cf097044582011a970",
  "prototypes/naopoyo-chapter2/index.html": "39b6f6d8300b87a0e20e2edbbd633a0c4e153751",
  "prototypes/naopoyo-rescue/index.html": "b1eb46f60f5305d236b7ba0ff2ded39bb5141a80"
};
const additions={
  "script.js": [
    "    if (audio.bgmJingle) audio.bgmJingle('var-ohayo-hatch2', { duckDb: -14 }); // BGM V2: たまごが かえる しゅんかんの ファンファーレ（配置表 scene-13）\n",
    "    if (event && event.achievement && audio.bgmJingle) audio.bgmJingle('jingle-achieve', { delay: .35 }); // BGM V2: 達成の お知らせ（配置表 scene-15）\n",
    "    getMinigameCategory: (game) => { try { return minigameCategoryOf.get(game) || null; } catch (err) { return null; } },\n",
    "        if (audio.bgmMoment) audio.bgmMoment('event-2', 20000); // BGM V2: 結婚した お知らせ（配置表 scene-10）\n"
  ],
  "prototypes/card-game/index.html": [
    "<script src=\"../../assets/bgm/catalog.js?v=20261114-0fdff208\"></script>\n<script src=\"../../bgm-v2.js?v=20261114-072fe9b2\"></script>\n<script src=\"../../bgm-subapps.js?v=20261114-f60de548\" data-app=\"card\"></script>\n"
  ],
  "prototypes/life-sugoroku/index.html": [
    "<script src=\"../../assets/bgm/catalog.js?v=20261114-0fdff208\"></script>\n<script src=\"../../bgm-v2.js?v=20261114-072fe9b2\"></script>\n<script src=\"../../bgm-subapps.js?v=20261114-f60de548\" data-app=\"naokoro\"></script>\n"
  ],
  "prototypes/naopoyo-time-hand-chapter1/index.html": [
    "<script src=\"../../assets/bgm/catalog.js?v=20261114-0fdff208\"></script>\n<script src=\"../../bgm-v2.js?v=20261114-072fe9b2\"></script>\n<script src=\"../../bgm-subapps.js?v=20261114-f60de548\" data-app=\"naopoyo\"></script>\n"
  ],
  "prototypes/naopoyo-chapter1/index.html": [
    "<script src=\"../../assets/bgm/catalog.js?v=20261114-0fdff208\"></script>\n<script src=\"../../bgm-v2.js?v=20261114-072fe9b2\"></script>\n<script src=\"../../bgm-subapps.js?v=20261114-f60de548\" data-app=\"naopoyo\"></script>\n"
  ],
  "prototypes/naopoyo-chapter2/index.html": [
    "<script src=\"../../assets/bgm/catalog.js?v=20261114-0fdff208\"></script>\n<script src=\"../../bgm-v2.js?v=20261114-072fe9b2\"></script>\n<script src=\"../../bgm-subapps.js?v=20261114-f60de548\" data-app=\"naopoyo\"></script>\n"
  ],
  "prototypes/naopoyo-rescue/index.html": [
    "<script src=\"../../assets/bgm/catalog.js?v=20261114-0fdff208\"></script>\n<script src=\"../../bgm-v2.js?v=20261114-072fe9b2\"></script>\n<script src=\"../../bgm-subapps.js?v=20261114-f60de548\" data-app=\"naopoyo-legacy\"></script>\n"
  ]
};
function restoredBlob(file,text=fs.readFileSync(file,'utf8')){
 // V17 restore first reverses the exact V18 delta, then its own frozen changes.
 text=require('./approved-kanji-v17.cjs').restore(file,text);
 for(const addition of additions[file]||[]){assert.equal(text.split(addition).length,2,'exact single BGM insertion: '+file);text=text.replace(addition,'');}
 // PR #565's approved design adds only these two includes to this protected file.
 // Accept the original page or the complete pair in their exact approved positions.
 // Partial, moved, duplicated or modified tags must still fail the original hash.
 if(file==='prototypes/card-game/index.html'){
  const includes=[
   ['<link rel="stylesheet" href="card-design/cards.css"></head>','</head>'],
   ['<script type="module" src="app.mjs"></script><script type="module" src="card-design/bootstrap.mjs"></script><dialog id="life-clock-dialog"','<script type="module" src="app.mjs"></script><dialog id="life-clock-dialog"']
  ];
  if(includes.every(([approved])=>text.split(approved).length===2)){
   for(const [approved,original] of includes)text=text.replace(approved,original);
  }
 }
 const bytes=Buffer.from(text);return crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
function verify(){
 const reunionScript = require('./approved-notation-v6.cjs').restoreBeforeShoreSound('script.js', fs.readFileSync('script.js'));
 assert.equal(crypto.createHash('sha256').update(reunionScript).digest('hex'),
   'dbe8ee0d982824402a1ef3e0774f4fe2925987f98a7034ad015c8bc32005a9ba', 'approved reunion release: script.js');
 for(const [file,hash] of Object.entries(baseline))assert.equal(restoredBlob(file),hash,'non-BGM bytes changed: '+file);}
module.exports={baseline,restoredBlob,verify};
