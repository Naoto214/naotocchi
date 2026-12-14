import {stageFor} from './stage-registry.mjs';
// V4 authored snapshots. V3 source and mechanics remain independent.
import {BOARD} from './tiles-v4.mjs';
import {JAPAN_STAGE} from './stages.mjs';
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const EVENTS=freeze([
  {
    "id": "daily-01",
    "category": "daily",
    "title": "雲の落としもの",
    "text": "空に、さっき食べたおやつそっくりの雲。近くの絵はがき屋さんが「今日の空の絵も募集中だよ」と声をかけた。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "名前をつける",
        "text": "「おかわり雲」。呼ぶたび、少しだけ形が変わった。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "絵に残す",
        "text": "線がはみ出した。でも、おなかの音まで描けた気がする。絵はがき屋さんが気に入って、原画代をくれた。",
        "sodachi": 5,
        "money": 5
      }
    ],
    "album": "おやつに似た雲を眺めた。"
  },
  {
    "id": "daily-02",
    "category": "daily",
    "title": "箱の会議",
    "text": "ただのはこが、道の真ん中にいる。ふたは閉まっている。会議中かもしれない。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "npc": "box",
    "choices": [
      {
        "label": "隣で待つ",
        "text": "しばらくして、ふたが少し開いた。議題は、たぶん日なた。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "通り道を譲る",
        "text": "一歩よけると、はこがころんと動いた。通り道が広くなって、荷車もゆっくり通れた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "ただのはこと、言葉のない会議をした。"
  },
  {
    "id": "daily-03",
    "category": "daily",
    "title": "くつしたの旗",
    "text": "片方だけのくつしたが、枝でひらひらしている。落とし物係が、目印をつける人と、持ち主を探すお手伝いを募っている。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "square"
    ],
    "choices": [
      {
        "label": "見つけやすく結ぶ",
        "text": "結び目はちょうちょ。帰ってきた誰かが、遠くで手を振った。落とし物係から、目印をつけたお礼を受け取った。",
        "sodachi": 5,
        "money": 5
      },
      {
        "label": "持ち主を探す",
        "text": "長く歩いて、くつしたの話ばかり上手になった。今日は見つからず、くたびれた。落とし物係は、探して歩いた時間の手当を払ってくれた。",
        "sodachi": -5,
        "money": 5
      }
    ],
    "album": "片方のくつしたのために、少し寄り道した。"
  },
  {
    "id": "daily-04",
    "category": "daily",
    "title": "はじめての大きな声",
    "text": "声を出すと、向こうの壁から小さな声が返ってきた。自分の声なのに、誰かの返事みたいだ。",
    "stages": [
      1,
      3
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "もう一度呼ぶ",
        "text": "「こんにちは！」。返事も元気になった。世界が少し広くなった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "小さくお礼を言う",
        "text": "「ありがとう」。返ってきた声も、ちゃんと小さかった。声の大きさを変えると、響きも変わると気づいた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "返ってくる自分の声に気づいた。"
  },
  {
    "id": "daily-05",
    "category": "daily",
    "title": "背より高い草",
    "text": "壁みたいな草の間に、細い道が見える。先には、小さな光。",
    "stages": [
      1,
      3
    ],
    "regions": [
      "forest",
      "square"
    ],
    "choices": [
      {
        "label": "一歩ずつ進む",
        "text": "草を抜けたら、見覚えのある広場だった。でも、この道を自分で選んで来た。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "道の入口を覚える",
        "text": "今日はここまで。帰り道を覚えられたのも、ひとつの発見。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "大きな草の向こうの道を考えた。"
  },
  {
    "id": "daily-06",
    "category": "daily",
    "title": "寝ぐせの王冠",
    "text": "水面に映った姿に、寝ぐせみたいに立った葉っぱが乗っている。そっと動くと、王冠も揺れた。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "葉っぱの王冠でポーズ",
        "text": "今日はこれが目印。水面の王冠に、思わず胸を張った。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "水で直してからポーズ",
        "text": "直した葉っぱと、別の葉っぱが立った。王冠は引っ越しただけだった。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "水面に映る、寝ぐせみたいな葉っぱを見つけた。"
  },
  {
    "id": "daily-07",
    "category": "daily",
    "title": "雨の拍手",
    "text": "雨が屋根をたたいている。今日は空が演奏係。店先には、向かいの軒まで包みを届けるお手伝いの札も出ている。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "音を数える",
        "text": "数えきれなくなって、ただ聴いた。雨上がりに、気持ちが軽くなった。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "雨の切れ間に届ける",
        "text": "あと一歩でまた雨。包みはぬらさず届いたけれど、自分はびしょぬれでくたびれた。店主が雨の日の配達手当を渡してくれた。",
        "sodachi": -5,
        "money": 10
      }
    ],
    "album": "雨の降る日の過ごし方を選んだ。"
  },
  {
    "id": "daily-08",
    "category": "daily",
    "title": "おやつ半分の計算",
    "text": "お店の試食で、隣の席の人とおやつを半分にした。片方だけ少し大きい。店先には、分け方を決めるお遊びのくじがある。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "小皿を買い、大きい方を譲る",
        "text": "大きい方を譲ると、相手がまた半分をくれた。計算は難しくなったけれど、うれしかった。分けるための小皿をお店で買った。",
        "sodachi": 10,
        "money": -5
      },
      {
        "label": "お店のくじで決める",
        "text": "引いた紙には「大きい方。ゆっくり食べること」。二人で笑って、その通りにした。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "半分のおやつから、分ける楽しさを知った。"
  },
  {
    "id": "daily-09",
    "category": "daily",
    "title": "道案内は反対向き",
    "text": "おしゃべりオウムが「こっち！」と呼ぶ。よく聞くと、さっき自分が言った声だった。手元の地図と、道を見比べた。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "npc": "parrot",
    "choices": [
      {
        "label": "地図を一緒に見る",
        "text": "「ここ！」と指すと「ここ！」が返る。地図と景色を見比べて、道が決まった。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "声の方へ行く",
        "text": "ぐるっと回って同じ場所。「おかえり！」だけは、とても上手だった。遠回りでへとへとになった。",
        "sodachi": -5,
        "money": 0
      }
    ],
    "album": "おしゃべりオウムと、道を探した。"
  },
  {
    "id": "daily-10",
    "category": "daily",
    "title": "ゆっくりのお茶",
    "text": "お茶屋さんの試飲席で、湯気を眺める。夕方になった気がしても、時計はまだ少ししか進んでいない。",
    "stages": [
      6,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "お店の人と今日の話をする",
        "text": "特別なことのない日にも、話すことはちゃんとあった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "味わって感想を書く",
        "text": "言葉を急がず味わい、香りの感想をカードに書いた。最後の一口が、いちばん甘く感じた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "温かいお茶の時間を過ごした。"
  },
  {
    "id": "daily-11",
    "category": "daily",
    "title": "昔の歩幅",
    "text": "前に歩いた道が、少し短く感じる。角の石だけは、昔と同じ顔をしている。",
    "stages": [
      6,
      8
    ],
    "regions": [
      "forest",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "小さい歩幅で歩く",
        "text": "忘れていた景色が、足元から戻ってきた。急がなくても、今日が進む。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "新しい道を探す",
        "text": "曲がった先に、知らなかったベンチ。昔の道の隣にも、初めてがあった。",
        "sodachi": 10,
        "money": 0
      }
    ],
    "album": "昔も歩いた道に立った。"
  },
  {
    "id": "daily-12",
    "category": "daily",
    "title": "予定のない一日",
    "text": "手帳を開くと、今日の欄だけまっしろ。何も書いていないのに、少しわくわくする。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "気になる方へ行く",
        "text": "小さな寄り道が三つ。手帳には、書ききれない一日になった。途中で買ったおやつの代金を払った。",
        "sodachi": 10,
        "money": -5
      },
      {
        "label": "何もしない日と書く",
        "text": "予定どおり、よく休んだ。まっしろな欄に、小さな丸をつけた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "予定のない日に、自分で予定を選んだ。"
  },
  {
    "id": "friend-01",
    "category": "friend",
    "title": "木の実の行方",
    "text": "おっちょこちょいリスが、落とした木の実を探している。足元で、葉っぱが少しふくらんでいた。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "square"
    ],
    "npc": "squirrel",
    "choices": [
      {
        "label": "葉っぱをそっとめくる",
        "text": "葉っぱの下に木の実があった。リスは抱えて、今度はゆっくり歩き出した。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "一緒に広く探す",
        "text": "見つからず、休憩のおやつを分け合った。別の場所も探してみようと、リスが立ち上がった。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "リスと木の実を探した。"
  },
  {
    "id": "friend-02",
    "category": "friend",
    "title": "ふくろうの小さな授業",
    "text": "ものしりふくろうが、木の影を指している。「朝と夕方、長さは似ていても向きが違うんだ」。",
    "stages": [
      1,
      5
    ],
    "regions": [
      "forest",
      "square"
    ],
    "npc": "owl",
    "choices": [
      {
        "label": "自分の影で試す",
        "text": "知っているだけの話が、自分の発見になった。ふくろうも、うなずいた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "話を最後まで聞く",
        "text": "影が伸びるまでの間、まだ知らない話をたくさん聞けた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "ふくろうに、影の向きを教わった。"
  },
  {
    "id": "friend-03",
    "category": "friend",
    "title": "となりの日なた",
    "text": "きまぐれなねこが、隣で眠っている。起こすほどの用事は、特にない。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "city",
      "square"
    ],
    "npc": "cat_friend",
    "choices": [
      {
        "label": "静かに座る",
        "text": "しばらくして、しっぽがそっと触れた。何も言わなくても、隣にいた。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "少し場所を空ける",
        "text": "ねこは伸びをして、その分だけ近づいた。日なたは、二人分あった。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "ねこと、何も話さない時間を過ごした。"
  },
  {
    "id": "friend-04",
    "category": "friend",
    "title": "せっかちなお誘い",
    "text": "せっかちなカタツムリが、雨上がりの葉っぱへ誘ってくれた。気持ちはもう到着しているらしい。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "square"
    ],
    "npc": "snail",
    "choices": [
      {
        "label": "歩調を合わせる",
        "text": "着くまでに、道端の花を全部見つけた。到着より先に、楽しくなった。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "先で場所を用意する",
        "text": "乾いた葉を一枚。あとから来たカタツムリは、すぐ次の遊びを提案した。",
        "sodachi": 10,
        "money": 0
      }
    ],
    "album": "カタツムリと、雨上がりの道を楽しんだ。"
  },
  {
    "id": "friend-05",
    "category": "friend",
    "title": "すべりすぎた日",
    "text": "すべりたがりペンギンが、勢いよく遠くまで滑った。戻る途中、ちょっと困った顔でこちらを見た。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "sea",
      "square"
    ],
    "npc": "penguin_friend",
    "choices": [
      {
        "label": "帰り道を一緒に歩く",
        "text": "今度は一歩ずつ。さっきの失敗の話が、少しずつ笑い話になった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "滑らない場所を探す",
        "text": "遠回りになったけれど、足元を確かめながら並んで進めた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "ペンギンの失敗から、一緒の帰り道が生まれた。"
  },
  {
    "id": "friend-06",
    "category": "friend",
    "title": "待ち合わせの時計",
    "text": "道で会ったじかんにルーズなとけいに「この先で待っていて」と頼まれた。やって来たのは、ずいぶんあと。「花の開く音を待っていたんだ」。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "npc": "clock",
    "choices": [
      {
        "label": "聞こえた音を教わる",
        "text": "二人で耳をすませた。聞こえたかどうかより、待つ時間を覚えていたい。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "次の約束を決める",
        "text": "「日がこの木に届くころ」。時計は、いつもより真剣にうなずいた。時刻を景色で伝える方法を見つけた。",
        "sodachi": 10,
        "money": 0
      }
    ],
    "album": "時計と、待つ時間の話をした。"
  },
  {
    "id": "friend-07",
    "category": "friend",
    "title": "旅立つ背中",
    "text": "ひとなつっこいしばいぬが、少しの間こちらの隣を歩いた。分かれ道で、遠くの道を見ている。今日は、あちらまで散歩に行くらしい。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "forest",
      "city",
      "square"
    ],
    "npc": "shiba",
    "choices": [
      {
        "label": "笑顔で見送る",
        "text": "しっぽが一度、大きく動いた。帰ってきたら聞きたい話が増えた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "角まで一緒に歩く",
        "text": "角まで並んで進み、分かれ道で歩みを止めた。短い散歩でも、一緒に歩いた時間は残った。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "しばいぬの新しい散歩に立ち会った。"
  },
  {
    "id": "friend-08",
    "category": "friend",
    "title": "言えなかったありがとう",
    "text": "風の強い道でふらつくと、ふわふわヒツジがそっと体を寄せ、支えてくれた。驚いて言えなかったお礼を、ひと息ついた今なら伝えられそうだ。",
    "stages": [
      5,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "npc": "sheep",
    "choices": [
      {
        "label": "ありがとうを伝える",
        "text": "ヒツジは少し照れたように、こちらへ寄った。言ってよかった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "小さな贈り物を買って渡す",
        "text": "返事の代わりに、隣の場所が空いた。ゆっくり座って、同じ景色を見た。贈り物は、道端のお店で代金を払って選んだ。",
        "sodachi": 5,
        "money": -5
      }
    ],
    "album": "ヒツジへの感謝を形にした。"
  },
  {
    "id": "romance-01",
    "category": "romance",
    "title": "会議の前のひと休み",
    "text": "ビルのねこ社長が、書類を閉じた。「会議の前に、少し空を見よう」。展望席には入場券、外のベンチなら飲み物。知り合うきっかけになりそうだ。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "npc": "cat_ceo",
    "choices": [
      {
        "label": "展望席で並んで空を見る",
        "text": "並んで空を見た。仕事の話をしない時間も、心地よかった。展望席の入場料を払った。",
        "sodachi": 10,
        "money": -10
      },
      {
        "label": "飲み物を買ってくる",
        "text": "戻ると、二人分の場所が空いていた。今日の出来事をゆっくり話した。飲み物の代金を払った。",
        "sodachi": 5,
        "money": -5
      }
    ],
    "album": "ねこ社長と、夕焼けを見た。"
  },
  {
    "id": "romance-02",
    "category": "romance",
    "title": "「うれしい」の意味",
    "text": "となりまちのロボットが「誰かに会うと、うれしい？」と尋ねた。答えを、ゆっくり考える時間になった。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "npc": "robot_neighbor",
    "choices": [
      {
        "label": "自分の気持ちも伝える",
        "text": "「会えてうれしい」と返すと、ロボットはうなずいた。気持ちを表す言葉を、また一つ覚えた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "急がず隣で過ごす",
        "text": "答えを急がず、並んで歩いた。うれしい気持ちを、ゆっくり確かめた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "ロボットと、気持ちを表す言葉を考えた。"
  },
  {
    "id": "romance-03",
    "category": "romance",
    "title": "半分ずつの雨",
    "text": "もりのクマさんが、傘をこちらへ傾けてくれた。やさしさを、一人だけでもらわない方法を考えた。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "forest",
      "square"
    ],
    "npc": "forest_bear",
    "choices": [
      {
        "label": "傘を真ん中へ戻す",
        "text": "二人の肩が、同じくらいぬれた。クマさんと笑って、歩幅を合わせた。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "お茶屋で雨宿りに誘う",
        "text": "雨音の下で、好きなものの話をした。クマさんのことを、少し知ることができた。雨宿りしたお茶屋さんで、お茶の代金を払った。",
        "sodachi": 10,
        "money": -5
      }
    ],
    "album": "クマさんと、雨を分け合った。"
  },
  {
    "id": "romance-04",
    "category": "romance",
    "title": "海と陸の絵はがき",
    "text": "うみのにんぎょが、陸の景色に興味を持っている。今見えるものを教え合うことになった。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "sea"
    ],
    "npc": "sea_mermaid",
    "choices": [
      {
        "label": "見えるものから話す",
        "text": "遠くへ急がず、今日見える景色を一緒に覚えた。次は別の景色を教え合うことにした。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "小さな絵を描く",
        "text": "絵はあまり似ていない。それでも、にんぎょは教えてもらった景色を大切に受け取った。絵を残す紙と絵の具を、お店で買った。",
        "sodachi": 5,
        "money": -5
      }
    ],
    "album": "にんぎょと、海と陸の景色を教え合った。"
  },
  {
    "id": "romance-05",
    "category": "romance",
    "title": "旅人とのひととき",
    "text": "休憩所で出会った旅人と、今日の道の話をした。明日からは別々の道。短い出会いも、覚えていたい。",
    "stages": [
      6,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "話せてよかったと伝える",
        "text": "「話せてよかった」と伝えた。別々の道でも、今日のことは覚えていよう。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "次の景色を便りにすると話す",
        "text": "新しい景色を見つけたら、休憩所の旅だよりに書こうと話した。今日の話も旅だよりに寄稿すると、休憩所から原稿料をもらった。",
        "sodachi": 5,
        "money": 5
      }
    ],
    "album": "旅先で出会った人と、それぞれの明日について話した。"
  },
  {
    "id": "romance-06",
    "category": "romance",
    "title": "ありがとうの下書き",
    "text": "休憩所の机で、お礼の手紙を書く練習を始めた。宛先はまだ決めていない。「ありがとう」の後に、どんな言葉を続けよう。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "飾らない言葉で書く",
        "text": "「助けてくれてありがとう」と、飾らない言葉で書いた。誰かを大切に思う気持ちが、紙の上に残った。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "今日はしまっておく",
        "text": "今は、下書きのままでいい。言葉になる途中の気持ちも、大切にすることにした。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "手紙にしたい気持ちを、下書きで考えた。"
  },
  {
    "id": "work-01",
    "category": "work",
    "title": "一日だけのお店番",
    "text": "小さなお店で、留守番を頼まれた。最初のお客さんは、値札をじっと見ている。",
    "stages": [
      3,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "ゆっくり説明する",
        "text": "焦らず伝えると、笑顔で買ってもらえた。初めての仕事の手応えが残った。約束していた店番代を受け取った。",
        "sodachi": 10,
        "money": 10
      },
      {
        "label": "大きな声で呼びこむ",
        "text": "張り切りすぎて、値段を言い間違えた。店主と訂正し、差額を引いた分の店番代を受け取った。次は落ち着いて伝えよう。",
        "sodachi": -5,
        "money": 5
      }
    ],
    "album": "お店番で、伝える難しさを知った。"
  },
  {
    "id": "work-02",
    "category": "work",
    "title": "箱いっぱいの書類",
    "text": "ビルのねこ社長の机には、書類が山になっている。「上から片づけたら、下から出てくるんだ」。",
    "stages": [
      4,
      8
    ],
    "regions": [
      "city"
    ],
    "npc": "cat_ceo",
    "choices": [
      {
        "label": "種類ごとに分ける",
        "text": "山が小さな丘になった。社長は「これなら空が見える」と喜んだ。社長から、書類整理の手当を受け取った。",
        "sodachi": 5,
        "money": 10
      },
      {
        "label": "一気に運ぶ",
        "text": "途中で書類が雪のように舞った。拾い直してくたびれたけれど、全部届けられた。社長から約束の運搬代を受け取り、次は少しずつ運ぼうと思った。",
        "sodachi": -5,
        "money": 10
      }
    ],
    "album": "ねこ社長の書類の山を片づけた。"
  },
  {
    "id": "work-03",
    "category": "work",
    "title": "小さな手づくり市",
    "text": "作ったものを並べてみた。隣のお店より、少しだけ形がいびつ。でも、全部自分で作った。",
    "stages": [
      3,
      8
    ],
    "regions": [
      "forest",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "作った理由を話す",
        "text": "話を聞いた人が、一つを選んだ。形だけではないところが届いた。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "まとめて安く売る",
        "text": "机の上がすっきりした。次に作りたいものの材料代になった。",
        "sodachi": 5,
        "money": 15
      }
    ],
    "album": "手づくり市で、自分の作品を届けた。"
  },
  {
    "id": "work-04",
    "category": "work",
    "title": "海辺の配達",
    "text": "潮風で、配達の宛先が少しにじんでいる。読めるのは「いつもの、あの場所」だけ。",
    "stages": [
      3,
      8
    ],
    "regions": [
      "sea"
    ],
    "choices": [
      {
        "label": "近くで聞いて回る",
        "text": "何度か聞いて、いつもの岩場に着いた。待っていた人が、ほっと笑った。荷物を手渡し、約束の配達代を受け取った。",
        "sodachi": 10,
        "money": 10
      },
      {
        "label": "似た岩場を順に回る",
        "text": "似た岩場を三つ回り、くたくたに。最後はちゃんと届けられた。配達代に、遠くの岩場まで回った分の距離手当がついた。",
        "sodachi": -5,
        "money": 15
      }
    ],
    "album": "海辺で、にじんだ宛先の荷物を届けた。"
  },
  {
    "id": "work-05",
    "category": "work",
    "title": "あこがれの仕事",
    "text": "前から気になっていた仕事を、少しだけ手伝えることになった。見ていた時より、道具が重い。",
    "stages": [
      4,
      7
    ],
    "regions": [
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "教わった通りに試す",
        "text": "一度ではできなかった。二度目に少しできた。その違いが、うれしかった。教わりながら手伝った分の体験手当をもらった。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "得意な方法を試す",
        "text": "工夫した部分はうまくいった。難しいところは、素直に教わることにした。得意な部分を仕上げた分の作業代を受け取った。",
        "sodachi": 5,
        "money": 10
      }
    ],
    "album": "あこがれの仕事に、自分の手で触れた。"
  },
  {
    "id": "work-06",
    "category": "work",
    "title": "最後まで引き継ぐ",
    "text": "道具屋さんで、使い込まれた道具を次に使う人へ渡す手伝いを頼まれた。試しに使うと、説明書にはない小さなコツや、つまずきやすい所がわかった。",
    "stages": [
      6,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "試して気づいたコツを伝える",
        "text": "試しに使ってつまずいた話もすると、相手の緊張がほどけた。道具が、安心して次へ渡った。道具屋さんから、使い方を伝えた説明役の手当をもらった。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "手入れをして渡す",
        "text": "使い込んだ傷も、きれいに残った。次の仕事が、ここから始まる。道具屋さんから、手入れの作業代を受け取った。",
        "sodachi": 5,
        "money": 10
      }
    ],
    "album": "使い込まれた道具を、次の人に引き継ぐ手伝いをした。"
  },
  {
    "id": "adventure-01",
    "category": "adventure",
    "title": "波の向こうの光",
    "text": "浅い波の向こうで、何かがきらり。波が引けば、足元まで来そうだ。浜の店には、持ち帰るための小箱がある。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "sea"
    ],
    "choices": [
      {
        "label": "安全な足場から見る",
        "text": "光は、小さな貝の内側だった。濡れずに見つけた宝物を、心にしまった。",
        "sodachi": 5,
        "money": 0
      },
      {
        "label": "波が引くのを待って拾う",
        "text": "足元まで来た貝を拾えた。タイミングを待つ冒険もあると知った。貝をつぶさず持ち帰れるよう、小箱を買った。",
        "sodachi": 10,
        "money": -5
      }
    ],
    "album": "波の中に光るものを見つけた。"
  },
  {
    "id": "adventure-02",
    "category": "adventure",
    "title": "橋の一歩目",
    "text": "小さな橋が、風で少し鳴っている。渡った先の景色は、まだ見えない。",
    "stages": [
      1,
      4
    ],
    "regions": [
      "forest",
      "sea"
    ],
    "choices": [
      {
        "label": "ゆっくり渡る",
        "text": "足元を確かめて、一歩ずつ。向こう岸から見る橋は、さっきより小さかった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "別の道を選ぶ",
        "text": "遠回りの道に、花が咲いていた。今日は、この冒険でよかった。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "橋の向こうへ進む方法を、自分で選んだ。"
  },
  {
    "id": "adventure-03",
    "category": "adventure",
    "title": "地図のない寄り道",
    "text": "道の先に、小さな坂がある。地図には何も書かれていないけれど、風だけは気持ちよさそう。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "帰り道を覚えて登る",
        "text": "坂の上から、さっきまでいた場所が見えた。地図に小さな印を増やした。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "宝物を探してみる",
        "text": "見つかったのは、丸い石。期待とは違って少しがっかり。坂を歩き回って、足もくたびれた。",
        "sodachi": -5,
        "money": 0
      }
    ],
    "album": "地図にない坂へ、寄り道した。"
  },
  {
    "id": "adventure-04",
    "category": "adventure",
    "title": "ころがる荷物",
    "text": "坂道を、誰かの荷物がころころ転がってくる。追いかけるには、少し距離がある。",
    "stages": [
      2,
      8
    ],
    "regions": [
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "先で受け止める",
        "text": "両側を確かめて待つと、荷物が足元へ。持ち主のお礼が、息を切らして届いた。持ち主から、荷物を助けたお礼のお金を受け取った。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "声をかけて知らせる",
        "text": "近くの人が止めてくれた。一人で全部しなくても、助けることはできた。持ち主を呼び、荷物の届け先まで案内すると、その分も含めたお礼をもらった。",
        "sodachi": 5,
        "money": 5
      }
    ],
    "album": "転がる荷物に気づいて行動した。"
  },
  {
    "id": "adventure-05",
    "category": "adventure",
    "title": "暗い道の小さな灯り",
    "text": "海辺の暗い観察路で、ひかるチョウチンアンコウが水中から明かりを向けてくれた。明るい入口では照れていたのに、ここでは楽しそう。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "sea"
    ],
    "npc": "anglerfish",
    "choices": [
      {
        "label": "光を頼りに進む",
        "text": "暗さの中に、今まで見えなかった色があった。少しだけ、夜が好きになった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "見つけたものを教える",
        "text": "小さな影や波の形を、順番に教え合った。道が短く感じた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "チョウチンアンコウと、夜の景色を見た。"
  },
  {
    "id": "adventure-06",
    "category": "adventure",
    "title": "風に飛んだ帽子",
    "text": "風が、誰かの帽子をさらった。枝に引っかかった帽子は、すっかり鳥の巣の顔をしている。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "square"
    ],
    "choices": [
      {
        "label": "届く道具を借りる",
        "text": "長い枝を借りて、そっと下ろした。帽子は、また帽子の顔に戻った。持ち主から、帽子を下ろしたお礼を受け取った。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "落ちるまで待つ",
        "text": "次の風で、さらに高い枝へ。長く待ってくたびれた。今日は届かず、持ち主に場所を伝えた。",
        "sodachi": -5,
        "money": 0
      }
    ],
    "album": "風に飛んだ帽子を見つけた。"
  },
  {
    "id": "adventure-07",
    "category": "adventure",
    "title": "お祭りの迷子係",
    "text": "にぎやかな広場で、離ればなれになった二人を探すことになった。手がかりは「一番楽しそうなところ」。",
    "stages": [
      3,
      8
    ],
    "regions": [
      "square",
      "city"
    ],
    "choices": [
      {
        "label": "待ち合わせ場所を作る",
        "text": "目印を決めて呼びかけたら、二人とも来た。再会の笑顔が、今日のお祭りになった。お祭りの係から、呼びかけを手伝ったお礼をもらった。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "会場を一周する",
        "text": "同じ人と三度すれ違って、くたくた。最後は係の場所で会えて、みんなで笑った。お祭りの係から、長く会場を巡回した分の手当をもらった。",
        "sodachi": -5,
        "money": 10
      }
    ],
    "album": "お祭りで、離ればなれの二人をつないだ。"
  },
  {
    "id": "adventure-08",
    "category": "adventure",
    "title": "こわれた看板",
    "text": "分かれ道の看板が、反対を向いている。誰かが迷う前に、できることはあるだろうか。",
    "stages": [
      2,
      8
    ],
    "regions": [
      "forest",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "向きを確かめて直す",
        "text": "道を確かめ、看板を戻した。後から来た人が、迷わず進んでいった。道の管理係から、看板を直した作業代をもらった。",
        "sodachi": 10,
        "money": 5
      },
      {
        "label": "案内役になる",
        "text": "しばらく立って案内した。声は少しかれたけれど、町の道に詳しくなった。道の管理係から、案内役を続けた時間の手当をもらった。",
        "sodachi": 5,
        "money": 10
      }
    ],
    "album": "分かれ道の案内に力を貸した。"
  },
  {
    "id": "adventure-09",
    "category": "adventure",
    "title": "忘れていた挑戦",
    "text": "輪投げに一度挑んだら、最後の輪だけ届かなかった。少し休んで、もう一度見つめる。自分で再挑戦するか、次の人を応援するか。",
    "stages": [
      5,
      8
    ],
    "regions": [
      "sea",
      "square"
    ],
    "choices": [
      {
        "label": "もう一度挑む",
        "text": "途中までは同じ。狙いを定めた最後の一投だけ、今度は届いた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "挑む人を応援する",
        "text": "応援しているうち、自分の時に欲しかった言葉がわかった。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "届かなかった輪投げに、違う気持ちで向き合った。"
  },
  {
    "id": "adventure-10",
    "category": "adventure",
    "title": "遠くへ続く道",
    "text": "旅の終わりが近づいても、道はまだ続いている。全部を見ることはできない。それでも、今日の景色は選べる。",
    "stages": [
      6,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "まだ知らない方へ",
        "text": "初めての風を受けた。年を重ねても、初めてはなくならない。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "好きだった場所へ戻る",
        "text": "同じ場所に、違う自分で立った。懐かしさと新しさが、並んでいた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "旅の終わりに、行きたい道を選んだ。"
  },
  {
    "id": "fate-01",
    "category": "fate",
    "title": "時計の忘れもの",
    "text": "じかんにルーズなとけいが、古い風景画を見つけた。「この景色、今はどうなっているのかな」。",
    "stages": [
      2,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "npc": "clock",
    "choices": [
      {
        "label": "絵の景色を探す",
        "text": "似た景色を見つけた。絵にはなかった若木が、風に揺れていた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "今の景色を描く",
        "text": "時計の隣で今の道を描いた。今日もいつか、懐かしい景色になる。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "時計と、昔の絵と今の景色を見比べた。"
  },
  {
    "id": "fate-02",
    "category": "fate",
    "title": "もう一枚のページ",
    "text": "アルバムの間に、白いページが見つかった。今日の思い出を、どんな形で残そう。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "今日の絵を描く",
        "text": "うまく描けないところも残した。今日の自分にしか描けない一枚になった。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "短い言葉を書き添える",
        "text": "忘れたくないひと言を記した。読み返すと、今日の空気まで思い出せた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "白いページに、今日の思い出を残した。"
  },
  {
    "id": "fate-03",
    "category": "fate",
    "title": "時間のいたずら",
    "text": "道ばたの不思議な時計の針が、くるりと回る。足元の影は動かない。風だけが、事情を知っていそう。",
    "stages": [
      1,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "影の動きを見守る",
        "text": "しばらく待つと、影が少し伸びた。針を見なくても、夕方は近づいていた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "風の音を覚える",
        "text": "目を閉じて聴いた。時計では測れない、短くて豊かなひとときだった。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "不思議な時計のそばで、時間を感じた。"
  },
  {
    "id": "fate-04",
    "category": "fate",
    "title": "八つ目の窓",
    "text": "並んだ窓の一つに、まだ見たことのない景色が映る。今まで歩いてきた道が、後ろに続いている。",
    "stages": [
      6,
      8
    ],
    "regions": [
      "forest",
      "sea",
      "city",
      "square"
    ],
    "choices": [
      {
        "label": "窓を開ける",
        "text": "新しい風が入ってきた。窓から見つけた小道を、地図に書き留めた。",
        "sodachi": 10,
        "money": 0
      },
      {
        "label": "後ろの道を眺める",
        "text": "失敗も寄り道も、ここへ続いていた。一つずつ思い出して、静かにうなずいた。",
        "sodachi": 5,
        "money": 0
      }
    ],
    "album": "八つ目の窓で、これまでとこれからを眺めた。"
  }
]);

export function eligibleEvents(s,p){
 const stage=stageFor(s.stageId);
 const region=stage.events?stage.board[p.pos].region:JAPAN_STAGE.events.regionPools[BOARD[p.pos]?.worldRegion];
 const pool=(stage.events||EVENTS).filter(e=>!(p.seen||[]).includes(e.id)&&p.stage>=e.stages[0]&&p.stage<=e.stages[1]&&(!e.regions||e.regions.includes(region))&&(!stage.events||companions(e,p)));
 const fresh=pool.filter(e=>!(s.recent||[]).includes(e.id));
 return fresh.length?fresh:pool;
}
export function offerEvent(s,p,draw){
 const pool=eligibleEvents(s,p);
 if(!pool.length)return {kind:'result',title:'ひと息の景色',text:'今日は道の景色をゆっくり眺めた。静かな時間も、旅のひとこまになった。',delta:{sodachi:0,money:0}};
 const index=draw(pool.length);
 if(!Number.isInteger(index)||index<0||index>=pool.length)throw Error('イベントの抽選が不正です');
 return {kind:'event',eventId:pool[index].id};
}
export function applyEvent(s,p,pending,index){
 const event=(stageFor(s.stageId).events||EVENTS).find(e=>e.id===pending?.eventId);
 // Recheck stage and geography without rejecting a legitimate offered recent event.
 const stage=stageFor(s.stageId);
 const region=stage.events?stage.board[p.pos].region:JAPAN_STAGE.events.regionPools[BOARD[p.pos]?.worldRegion];
 if(pending?.kind!=='event'||!event||!Number.isInteger(index)||!event.choices[index]||(p.seen||[]).includes(event.id)||p.stage<event.stages[0]||p.stage>event.stages[1]||(event.regions&&!event.regions.includes(region))||(stage.events&&!companions(event,p)))throw Error('今はそのイベントを選べません');
 const choice=event.choices[index];
 let sodachi=choice.sodachi+(p.youth>0?1:0),money=choice.money,text=choice.text;
 if((sodachi<0||money<0)&&p.charm){p.charm=false;sodachi=Math.max(0,sodachi);money=Math.max(0,money);text=`おまもりが守ってくれた。${text}`;}
 const before={sodachi:p.sodachi,money:p.money};
 p.sodachi=Math.max(0,Math.min(100,p.sodachi+sodachi));p.money=Math.max(0,p.money+money);
 if(p.youth>0)p.youth--;
 const delta={sodachi:p.sodachi-before.sodachi,money:p.money-before.money};
 p.seen=[...(p.seen||[]),event.id];s.recent=[...(s.recent||[]),event.id].slice(-3);
 (p.history??=[]).push({round:s.round,type:'event',eventId:event.id,choice:index,title:event.title,text,category:event.category,npc:event.npc||null,album:event.album,stage:p.stage,sodachi:p.sodachi,money:p.money,delta});
 return {kind:'result',title:event.title,text,delta};
}

function companions(event,p){return (!event.tiles||event.tiles.includes(p.pos))&&(event.category!=='friend'||p.friends.length>0)&&(event.category!=='partner'||!!p.partner);}
