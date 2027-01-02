// 게임 규칙만 담은 파일. 화면(view.js)과 검사(test.js)가 같이 쓴다.
if(typeof module!=='undefined') globalThis.World=require('./world.js');
const Farm = (() => {
const RES = { // [이름, 아이콘 모양, 색, 음식 힘]
  wood:['나무','log','#8a5a3a'], stone:['돌','rock','#8b8894'], fiber:['풀줄기','leaf','#7f9b45'], seed:['씨앗','drop','#b98a3c'],
  berry:['열매','round','#b8405e',4], meat:['날고기','drop','#c65a52'], hide:['가죽','cloth','#a9764b'], fish:['물고기','leaf','#5b8fa8',8],
  wheat:['밀','grain','#d9a62e'], bean:['콩','round','#6f9a3e',6], cooked:['구운 고기','drop','#8a3f2a',12], milk:['젖','drop','#e9dcc8',9], bread:['빵','round','#c98a45',20],
  clay:['점토','rock','#b3694a'], brick:['벽돌','ingot','#b4523a'], copper:['구리 광석','rock','#c97b4a'], bronze:['청동','ingot','#c08a3a'],
  iron:['철광석','rock','#7c5d58'], coal:['석탄','rock','#3a3a42'], ironbar:['쇠','ingot','#7d8794'], cotton:['목화','round','#efe9e2'], cloth:['천','cloth','#7a86b8'],
  steel:['강철','ingot','#55708a'], oil:['원유','drop','#2f2b36'], sand:['규석','rock','#d8c7a0'], plastic:['플라스틱','cloth','#e0719a'], cell:['전지','bolt','#e8b21f'], chip:['반도체','chip','#2f8f7f'],
  alloy:['합금','ingot','#6fb7c9'], lumen:['빛열매','round','#58c9b0',45],
  hard:['단단한 나무','log','#5f3d2a'], herb:['약초','leaf','#4f9a6a'], mush:['숲버섯','round','#c98f6a',7], wool:['양털','cloth','#f3ead8'], pearl:['진주','round','#e8dff0'], crystal:['수정','drop','#8fb8f0'],
  amber:['호박','drop','#e59a2f'], cactus:['선인장 열매','round','#d8527a',14], salt:['소금','rock','#eef2f4'], rubber:['고무','drop','#4a4038'], sulfur:['유황','rock','#e6cf3a'], obsid:['흑요석','rock','#2c2438'], frost:['서리꽃','leaf','#a8d8ee'], star:['별조각','bolt','#ffe37a'],
  carrot:['당근','drop','#f08a2c',10], pumpkin:['호박','round','#e88420',16], cabbage:['배추','leaf','#7cc86a',11], melon:['수박','round','#3f9a4c',22], tomato:['토마토','round','#e0362c',13],
  fuel:['로켓 연료','drop','#f06a3c'], hull:['선체판','ingot','#dfe6ee'], dust:['별먼지','bolt','#c8b8ff'], sprout:['별새싹','leaf','#9ff0c8'],
  kelp:['다시마','leaf','#3f8f6a'], nodule:['검은 구슬돌','rock','#3b3550'], gpearl:['빛진주','round','#9fe8ff'],
  redsoil:['붉은 흙','rock','#c8603c'], dryice:['마른 얼음','round','#e8f4ff'], firegem:['노을 수정','round','#ff9a5c'],
  oldstone:['옛 돌','rock','#b9b2a0'], ember:['불씨돌','round','#ffb04a'], glowcap:['빛버섯','leaf','#7fe8d8'],
  cloudsilk:['구름솜','round','#f4f0ff'], windgem:['바람수정','rock','#9fe8ff'], skyseed:['하늘씨앗','leaf','#ffd86a'],
  regolith:['달흙','rock','#b8b4c8'], ice:['그늘 얼음','round','#bfe8ff'], helium:['달빛 가스','round','#ffe9a0'],
  plank:['들보','log','#c08a52'], potion:['약','drop','#58b07a',30], jerky:['절인 생선','leaf','#a8785a',24], glass:['유리','chip','#a8dce0'], powder:['발파약','cloth','#8a7a3a'], coldwire:['초전도선','ingot','#7ac8f0'], relic:['옛 조각','chip','#b88a5a'],
};
const EAT = ['berry','mush','milk','bean','fish','carrot','cabbage','cooked','tomato','cactus','pumpkin','bread','melon','jerky','lumen'];
const SEASONS = ['봄','여름','가을','겨울'], SEASON_SEC = 450, DAY = 225; // 한 해가 30분, 한 철에 하루가 두 번 지난다
const CROPS = { // sec: 다 자라는 데 걸리는 시간. 한 해 30분에 맞춰 한 철에 서너 번 거둔다
  wheat:{name:'밀', era:0, sec:120, seasons:[0,1,2], soil:-16, out:4, tip:'땅의 힘을 씁니다'},
  bean:{name:'콩', era:1, sec:126, seasons:[0,1,2], soil:18, out:4, tip:'땅의 힘을 되살립니다'},
  cotton:{name:'목화', era:3, sec:144, seasons:[1,2], soil:-22, out:4, tip:'땅의 힘을 많이 씁니다'},
  lumen:{name:'빛열매', era:6, sec:165, seasons:[0,1,2,3], soil:-6, out:3, cost:{cell:1}, tip:'사철 자라고 전지가 듭니다'},
  // 그 지역에서만 찾는 작물(wild). 씨앗 대신 한 포기를 심는다
  carrot:{name:'당근', era:1, sec:105, seasons:[0,2], soil:-10, out:4, wild:'plain', tip:'바람누리 평원에서만 찾습니다. 들말이 좋아합니다'},
  pumpkin:{name:'호박', era:2, sec:180, seasons:[1,2], soil:-14, out:3, wild:'valley', tip:'깊은숨 골짜기에서만 찾습니다. 든든한 먹을거리'},
  cabbage:{name:'배추', era:3, sec:135, seasons:[2,3,0], soil:-12, out:4, wild:'lake', tip:'달그릇 호수에서만 찾습니다. 겨울에도 자랍니다'},
  melon:{name:'수박', era:4, sec:165, seasons:[1], soil:-18, out:3, wild:'waste', tip:'붉은결 협곡에서만 찾습니다. 여름에만 자랍니다'},
  tomato:{name:'토마토', era:4, sec:128, seasons:[0,1], soil:-12, out:5, wild:'isle', tip:'흩은별 섬들에서만 찾습니다. 많이 열립니다'},
};
const WILD = {}; for(const c in CROPS) if(CROPS[c].wild) WILD[CROPS[c].wild]=c; // 지역 -> 그곳의 작물
// 길들이는 생물. r 사는 지역, eat 좋아하는 먹이와 한 번에 주는 양 n, ride 타고 달리는 빠르기, swim 물 위 빠르기, out 1분마다 물어 오는 것
const PET = {
  horse:{name:'들말', r:'plain', era:1, eat:'carrot', n:3, ride:1.35, tip:'타고 달립니다'},
  hog:{name:'새끼 멧돼지', r:'valley', era:2, eat:'pumpkin', n:3, out:{mush:1,hard:1}, tip:'숲버섯과 단단한 나무를 찾아 옵니다'},
  swan:{name:'호수 고니', r:'lake', era:3, eat:'cabbage', n:4, out:{pearl:1}, tip:'물밑에서 진주를 물어 옵니다'},
  camel:{name:'협곡 낙타', r:'waste', era:4, eat:'melon', n:3, ride:1.45, tip:'타고 더 빨리 달립니다'},
  turtle:{name:'큰바다거북', r:'isle', era:4, eat:'tomato', n:4, swim:1.25, tip:'배를 끌어 물 위에서 빨라집니다'},
  newt:{name:'불도롱뇽', r:'ember', era:5, eat:'cactus', n:5, out:{sulfur:1,obsid:1}, tip:'유황과 흑요석을 물어 옵니다'},
  rein:{name:'흰순록', r:'snow', era:6, eat:'mush', n:6, ride:1.6, tip:'타고 가장 빨리 달립니다'},
};
const PETGROW = [0,4,10]; // 집에서 먹이를 준 횟수가 이만큼이면 2단계, 3단계
// 살아 있는 것들: K 땅이 버티는 수, r 늘어나는 빠르기, winter 겨울 빠르기
const ECO = {
  tree:{name:'나무', K:26, r:.046, winter:.3}, grass:{name:'풀', K:14, r:.09, winter:.25}, berry:{name:'열매 덤불', K:10, r:.08, winter:0},
  fish:{name:'물고기', K:8, r:.046, winter:.6}, rabbit:{name:'토끼', K:10, r:.046, winter:.4}, deer:{name:'사슴', K:12, r:.025, winter:.5}, wolf:{name:'늑대', K:5},
};
// 농장 둘레의 돌무더기와 광맥. 하나마다 캘 수 있는 횟수가 있고, 다 캐면 사라졌다가 cd초 뒤 다른 자리에 새로 생긴다 (자리는 SPOTS곳 가운데 하나, 한 번에 MAX곳까지). 일손은 깊은 데서 캐 와서 이것을 줄이지 않는다
const VEIN = {stone:{name:'돌무더기', cd:35, n:4}, clay:{name:'점토 더미', cd:40, n:4}, copper:{name:'구리 광맥', cd:50, n:4}, iron:{name:'철 광맥', cd:60, n:3}, coal:{name:'석탄 광맥', cd:60, n:3}, oil:{name:'원유 샘', cd:75, n:3}, sand:{name:'규석 더미', cd:75, n:3}}, VEIN_SPOTS = 8, VEIN_MAX = 3; // 귀할수록 덜 들어 있고 늦게 생긴다
function sprout(V,k){ const free=[...Array(VEIN_SPOTS).keys()].filter(i=>i!==V.last&&!V.r.some(r=>r[0]===i)), of=VEIN[k].n+Math.floor(Math.random()*4); V.r.push([free[Math.floor(Math.random()*free.length)],of,of]); } // [자리, 남은 횟수, 처음 횟수]
const veins = () => { const o={}; for(const k in VEIN){ o[k]={r:[],t:0}; for(let i=0;i<VEIN_MAX;i++) sprout(o[k],k); } return o; };
const JOBS = {
  wood:{name:'나무 베기', eco:'tree', en:2}, fiber:{name:'풀 뜯기', eco:'grass', en:1, out:{fiber:2}}, berry:{name:'열매 따기', eco:'berry', en:1, out:{berry:3}},
  stone:{name:'돌 캐기', en:2}, rabbit:{name:'토끼 사냥', eco:'rabbit', en:3, tool:'spear', out:{meat:2,hide:1}},
  fish:{name:'낚시', eco:'fish', en:2, tool:'rod', out:{fish:2}}, clay:{name:'점토 파기', era:1, en:2, out:{clay:3}},
  deer:{name:'사슴 사냥', era:1, eco:'deer', en:4, tool:'bow', out:{meat:5,hide:3}}, wolf:{name:'늑대 사냥', era:1, eco:'wolf', en:6, tool:'bow', out:{hide:5}},
  copper:{name:'구리 캐기', era:1, en:3, tool:'pick1', out:{copper:2}}, iron:{name:'철광석 캐기', era:2, en:3, tool:'pick2', out:{iron:2}},
  coal:{name:'석탄 캐기', era:3, en:3, tool:'pick2', out:{coal:2}}, oil:{name:'원유 뽑기', era:4, en:4, tool:'drill', out:{oil:3}}, sand:{name:'규석 캐기', era:5, en:3, tool:'drill', out:{sand:4}},
  farm:{name:'밭 돌보기', worker:true, tool:'hoe1'},
};
const TOOLS = {
  axe1:{name:'돌도끼', era:0, cost:{wood:3,stone:3}, tip:'나무를 통째로 벱니다'},
  hoe1:{name:'돌괭이', era:0, cost:{wood:3,stone:2,fiber:2}, tip:'땅을 갈아 밭을 만듭니다'},
  spear:{name:'돌창', era:0, cost:{wood:3,stone:2,fiber:3}, tip:'토끼를 사냥합니다'},
  rod:{name:'낚싯대', era:0, cost:{wood:3,fiber:5}, tip:'바다에서 물고기를 낚습니다'},
  pick1:{name:'돌곡괭이', era:0, cost:{wood:4,stone:5,fiber:3}, tip:'돌을 더 캐고, 정착 시대부터 구리를 캡니다'},
  bow:{name:'활', era:1, cost:{wood:8,fiber:10,hide:3}, tip:'사슴과 늑대를 사냥합니다'},
  axe2:{name:'청동 도끼', era:2, cost:{bronze:5,wood:8,hide:2}, tip:'나무를 더 많이 얻습니다'},
  pick2:{name:'청동 곡괭이', era:2, cost:{bronze:6,wood:8,bread:4}, tip:'철광석과 석탄을 캡니다'},
  plow:{name:'쇠쟁기', era:3, cost:{ironbar:8,wood:12,hide:5}, tip:'거두는 양이 절반 더 늘어납니다'},
  pick3:{name:'쇠곡괭이', era:3, cost:{ironbar:10,wood:10}, tip:'모든 광물을 1.5배로 캡니다'},
  drill:{name:'시추 드릴', era:4, cost:{steel:12,coal:10,cloth:4}, tip:'원유를 뽑고 모든 광물을 2배로 캡니다'},
  saw:{name:'기계톱', era:4, cost:{steel:10,oil:6}, tip:'나무 한 그루에서 14개를 얻습니다'},
  boots:{name:'가죽 장화', era:1, cost:{hide:6,fiber:12}, tip:'더 빨리 걷고 달립니다'},
  rod2:{name:'질긴 낚싯대', era:2, cost:{hard:5,fiber:15,hide:2}, tip:'큰 물고기가 물고, 줄이 잘 끊어지지 않습니다'},
  raft:{name:'뗏목', era:2, cost:{hard:14,fiber:25}, tip:'강과 호수를 건넙니다'},
  torch:{name:'횃불', era:3, cost:{hard:6,cloth:4,coal:6}, tip:'어두운 동굴에 들어갑니다'},
  ship:{name:'돛배', era:4, cost:{plank:30,cloth:18,ironbar:15}, tip:'바다로 나가 먼 섬에 닿습니다'},
  flask:{name:'물주머니', era:4, cost:{hide:12,pearl:4,cloth:6}, tip:'목마른 협곡을 건넙니다'},
  suit:{name:'방열복', era:5, cost:{rubber:14,amber:10,cloth:20}, tip:'뜨거운 화산에 오릅니다'},
  coat:{name:'털외투', era:6, cost:{wool:20,hide:20,obsid:8}, tip:'눈 덮인 고원의 추위를 견딥니다'},
  hover:{name:'바람 신', era:6, cost:{coldwire:6,rubber:10,alloy:6}, tip:'땅 위를 미끄러지듯 아주 빠르게 다닙니다'},
  tractor:{name:'트랙터', era:5, cost:{steel:20,oil:15,plastic:8}, tip:'밭일에 기력이 들지 않습니다'},
};
// 시대마다 하나씩 만드는 탈것. go 달리는 빠르기
const RIDE = {
  roller:{name:'통나무 굴림차', era:0, go:1.12, cost:{wood:40,stone:12,fiber:16}, tip:'통나무를 굴려 나아갑니다'},
  wagon:{name:'양 수레', era:1, go:1.22, cost:{wood:70,hide:10,copper:8}, tip:'든든한 양이 끕니다'},
  chariot:{name:'청동 전차', era:2, go:1.34, cost:{bronze:24,plank:10,hide:12}, tip:'말이 끄는 두 바퀴 전차입니다'},
  coach:{name:'사륜 마차', era:3, go:1.44, cost:{ironbar:36,plank:20,cloth:20}, tip:'말 두 마리가 끕니다'},
  steamer:{name:'증기차', era:4, go:1.54, cost:{steel:44,coal:50,bronze:16}, tip:'석탄을 때서 김으로 달립니다'},
  truck:{name:'들판 트럭', era:5, go:1.64, cost:{steel:60,plastic:30,oil:40}, tip:'짐칸이 달린 튼튼한 차입니다'},
  glider:{name:'떠오름 차', era:6, go:1.8, cost:{alloy:50,coldwire:16,cell:40}, tip:'땅에 닿지 않고 떠서 달립니다'},
};
const BUILD = {
  plot:{name:'밭', era:0, cost:{}, tool:'hoe1', tip:'씨를 뿌릴 땅'},
  fire:{name:'모닥불', era:0, cost:{wood:6,stone:5}, max:1, tip:'고기를 굽고 겨울에도 기력이 제대로 돌아옵니다'},
  hut:{name:'움막', era:0, cost:{wood:10,fiber:10,wheat:4}, hands:1, tip:'일손 1명'},
  house:{name:'흙집', era:1, cost:{wood:12,clay:15,wheat:6}, hands:2, tip:'일손 2명'},
  kiln:{name:'가마', era:1, cost:{clay:12,stone:12}, max:1, tip:'점토를 벽돌로 굽습니다'},
  pen:{name:'가축 우리', era:1, cost:{wood:15,fiber:15,wheat:10,meat:4}, auto:{sec:8,out:{milk:1}}, aura:{soil:.5}, tip:'젖을 얻고, 거름이 둘레 밭을 살립니다'},
  well:{name:'우물', era:1, cost:{stone:20,clay:8}, aura:{grow:.4}, tip:'둘레 밭이 40% 빨리 자랍니다'},
  scare:{name:'허수아비', era:1, cost:{wood:8,fiber:12,hide:2}, max:1, tip:'늘어난 사슴이 밭을 망치지 못합니다'},
  // 꾸밈: 하는 일은 없고 마을을 꾸민다. hit은 몸이 막히는 반쪽 너비 [가로,세로], 없으면 밟고 지나간다
  flowers:{name:'꽃길', era:0, cost:{fiber:6,seed:2}, deco:1, tip:'꾸밈. 꽃이 핀 디딤돌 길. 밟고 지나갈 수 있습니다'},
  fence:{name:'울타리 (가로)', era:0, cost:{wood:6}, deco:1, hit:[1,.16], tip:'꾸밈. 옆 칸의 울타리와 이어집니다'},
  fence2:{name:'울타리 (세로)', era:0, cost:{wood:6}, deco:1, hit:[.16,1], tip:'꾸밈. 위아래 칸의 울타리와 이어집니다'},
  bench:{name:'벤치', era:1, cost:{wood:12,fiber:4}, deco:1, hit:[.62,.26], tip:'꾸밈. 쉬어 가는 나무 의자'},
  lamp:{name:'가로등', era:1, cost:{wood:8,clay:4}, deco:1, hit:[.16,.16], tip:'꾸밈. 밤에 불이 켜집니다'},
  hotbed:{name:'짚 온상', era:0, cost:{wood:14,fiber:24}, aura:{winter:.5}, tip:'둘레 밭이 겨울에도 절반 빠르기로 자랍니다'},
  forge:{name:'대장간', era:2, cost:{brick:12,stone:20,copper:5}, max:1, tip:'구리를 청동으로 녹입니다'},
  mill:{name:'방앗간', era:2, cost:{wood:25,stone:25,wheat:15}, max:1, tip:'밀로 빵을 굽습니다'},
  nursery:{name:'나무 모판', era:2, cost:{wood:15,seed:15,bean:8}, max:1, tip:'숲이 두 배 빨리 되살아납니다'},
  carp:{name:'목공소', era:2, cost:{hard:12,stone:20}, max:1, tip:'단단한 나무를 들보로 켭니다'},
  shouse:{name:'돌집', era:3, cost:{stone:40,wood:20,bread:8}, hands:4, tip:'일손 4명'},
  bloom:{name:'제철소', era:3, cost:{brick:25,bronze:8,plank:12}, max:1, tip:'철광석과 석탄으로 쇠를 만듭니다'},
  loom:{name:'베틀집', era:3, cost:{wood:30,bronze:5,hide:5}, max:1, tip:'목화로 천을 짭니다'},
  compost:{name:'퇴비장', era:3, cost:{wood:15,bean:20}, max:1, tip:'모든 밭의 힘이 천천히 돌아옵니다'},
  factory:{name:'증기 공장', era:4, cost:{ironbar:20,brick:40,crystal:10}, max:1, tip:'강철을 만들고, 미래에는 합금을 만듭니다'},
  steam:{name:'증기 광산', era:4, cost:{ironbar:25,wood:30,coal:20}, auto:{sec:5,out:{stone:3,iron:2,coal:2}}, tip:'돌, 철광석, 석탄이 저절로 나옵니다'},
  apt:{name:'벽돌 연립', era:4, cost:{brick:50,ironbar:10,cloth:10,bread:15}, hands:8, tip:'일손 8명'},
  plant:{name:'태양광 발전소', era:5, cost:{steel:25,brick:30}, auto:{sec:5,out:{cell:1}}, tip:'전지가 저절로 찹니다'},
  refinery:{name:'정유소', era:5, cost:{steel:25,brick:25,glass:12}, max:1, tip:'원유로 플라스틱을 만듭니다'},
  fab:{name:'반도체 공장', era:5, cost:{steel:30,cell:10,obsid:12}, max:1, tip:'규석으로 반도체를 만듭니다'},
  green:{name:'유리 온실', era:5, cost:{steel:15,glass:20}, aura:{winter:1,grow:.4}, tip:'둘레 밭이 겨울에도 자랍니다'},
  tower:{name:'고층 주택', era:5, cost:{steel:30,plastic:10,bread:30}, hands:14, tip:'일손 14명'},
  fusion:{name:'핵융합로', era:6, cost:{alloy:30,chip:20,coldwire:20}, max:1, auto:{sec:5,out:{cell:6}}, tip:'전지가 쏟아집니다'},
  drone:{name:'드론 기지', era:6, cost:{chip:25,plastic:25,cell:20}, max:2, hands:20, robot:true, tip:'먹지 않는 일손 20'},
  cloudwell:{name:'구름 물뿌리개', era:3, cost:{cloudsilk:30,windgem:10,brick:30}, max:2, aura:{grow:.8}, tip:'하늘섬의 구름솜이 이슬을 모아 뿌려, 둘레 밭이 80% 빨리 자랍니다'},
  emberbed:{name:'불씨돌 온돌밭', era:3, cost:{ember:20,oldstone:30,brick:20}, max:2, aura:{winter:1,grow:.6}, tip:'땅속 옛 도시의 불씨돌이 땅을 덥혀, 둘레 밭이 겨울에도 자라고 60% 빨리 자랍니다'},
  starbed:{name:'별빛 모판', era:7, cost:{sprout:40,dust:20,hull:10}, max:2, aura:{winter:1,grow:1.6,soil:1.5}, tip:'정거장에서 가져온 별새싹이 둘레 밭을 사철 훨씬 빨리 키웁니다'},
  redhouse:{name:'붉은 흙 온실', era:10, cost:{redsoil:80,glass:100,dryice:20}, max:2, auto:{sec:6,out:{tomato:2,pumpkin:2}}, tip:'화성에서 온 붉은 흙이 기름져서 겨울에도 토마토와 호박이 열립니다'},
  helio:{name:'달빛 발전소', era:9, cost:{regolith:60,helium:20,hull:20}, max:2, auto:{sec:5,out:{cell:8,fuel:1}}, tip:'달에서 온 달빛 가스를 태워 전지와 로켓 연료를 만듭니다'},
  tidal:{name:'밀물 발전소', era:8, cost:{nodule:40,gpearl:15,hull:20}, max:2, auto:{sec:5,out:{cell:10}}, tip:'바다 밑 구슬돌과 빛진주로 밀물의 힘을 전지에 담습니다'},
  dome:{name:'생태 돔', era:6, cost:{alloy:20,lumen:10,glass:40}, aura:{winter:1,grow:1,soil:1}, tip:'둘레 밭이 사철 두 배로 자라고 땅도 살아납니다'},
};
const RECIPES = {
  cooked:{at:'fire', in:{meat:2,wood:1}, n:2}, potion:{at:'fire', era:1, in:{herb:3,berry:2}, n:1}, jerky:{at:'fire', era:4, in:{fish:3,salt:1}, n:2}, plank:{at:'carp', in:{hard:2,wood:2}, n:2},
  glass:{at:'kiln', era:4, in:{sand:2,coal:1}, n:2}, powder:{at:'factory', era:5, in:{sulfur:2,coal:2}, n:2}, coldwire:{at:'fab', era:6, in:{frost:2,star:1,alloy:1}, n:2}, brick:{at:'kiln', in:{clay:3,wood:1}, n:3}, bronze:{at:'forge', in:{copper:3,wood:2}, n:2}, bread:{at:'mill', in:{wheat:3,wood:1}, n:2},
  ironbar:{at:'bloom', in:{iron:3,coal:1}, n:2}, cloth:{at:'loom', in:{cotton:2}, n:2}, steel:{at:'factory', in:{ironbar:2,coal:2}, n:2},
  fuel:{at:'refinery', era:7, in:{oil:3,frost:1}, n:2}, hull:{at:'factory', era:7, in:{alloy:2,obsid:1}, n:1},
  plastic:{at:'refinery', in:{oil:2}, n:2}, chip:{at:'fab', in:{sand:3,copper:1,cell:1}, n:2}, alloy:{at:'factory', era:6, in:{steel:2,chip:1,cell:1}, n:2},
};
const ERAS = [
  {name:'움막 시대', need:{fire:1,plot:3}, tools:['axe1','hoe1','spear'], pay:{wheat:30,wood:30,stone:20,hide:4}, story:'비바람만 겨우 막는 움막 한 채. 줍고, 뜯고, 첫 씨앗을 뿌립니다.'},
  {name:'정착 시대', need:{house:2,kiln:1,pen:1}, tools:['bow'], pay:{wheat:60,bean:40,brick:50,copper:40}, story:'떠돌지 않아도 됩니다. 흙집이 서고 짐승이 곁에 머뭅니다.'},
  {name:'청동 시대', need:{forge:1,mill:1,house:3}, tools:['pick2'], pay:{bread:70,bronze:50,brick:105,iron:50}, story:'돌에서 녹아 나온 붉은 쇳물이 도구를 바꿉니다.'},
  {name:'철기 시대', need:{bloom:1,loom:1,shouse:2}, tools:['plow'], pay:{ironbar:140,cloth:80,bread:140,coal:120}, story:'쇠쟁기가 깊은 땅을 엎고, 거두는 양이 달라집니다.'},
  {name:'산업 시대', need:{factory:1,steam:1,apt:1}, tools:['drill'], pay:{steel:200,cloth:160,bread:270,oil:180}, story:'김이 바퀴를 돌립니다. 한 사람이 열 사람 몫을 합니다.'},
  {name:'현대', need:{refinery:1,plant:2,fab:1,green:1}, tools:['tractor'], pay:{chip:200,plastic:200,cell:200,bean:400,steel:300}, story:'햇빛이 전기가 되고, 유리 아래에서는 겨울에도 싹이 틉니다.'},
  {name:'미래 시대', need:{fusion:1,drone:1,dome:1}, tools:[], pay:{lumen:250,alloy:300,chip:300,cell:600}, story:'작은 별을 가두어 밭을 비춥니다. 이제 하늘에도 씨를 뿌릴 차례입니다.'},
  // more: 건물 말고 갖출 것. 다음 곳(달, 화성)을 이을 때는 시대를 하나 더 적고 PLACE에 그곳을 더한다
  {name:'우주 시대', need:{starbed:1}, tools:[], pay:{sprout:150,dust:90,fuel:200,hull:120}, story:'궤도 온실이 떠 있는 하늘로 사람이 올라갑니다. 로켓을 세우고, 별 사이에 마을을 잇습니다.',
   more:G=>[{t:'우주',name:'로켓 쏘아 올리기',have:G.orb?1:0,need:1},{t:'우주',name:'정거장 모듈',have:mods(G),need:10},{t:'우주',name:MOD.dock.name,have:mods(G,'dock'),need:1}]},
  {name:'바닷속 시대', need:{tidal:1}, tools:[], pay:{kelp:120,nodule:80,gpearl:40,hull:100}, story:'정거장에서 내려다본 밤바다 밑에 푸른 빛이 깜박입니다. 잠수정을 지어 그 빛을 찾아 내려갑니다.',
   more:G=>[{t:'바다',name:'잠수정으로 내려가기',have:G.sea?1:0,need:1},{t:'바다',name:'바닷속 돔',have:mods(G,0,'sea'),need:8},{t:'바다',name:SEAMOD.lab.name,have:mods(G,'lab','sea'),need:1},{t:'우주',name:MOD.pond.name,have:mods(G,'pond'),need:1}]},
  {name:'달 시대', need:{helio:1}, tools:[], pay:{regolith:120,ice:60,helium:40,kelp:100}, story:'하늘 마을과 바다 마을의 불빛 사이로 달이 떠오릅니다. 정거장의 먼 길 나루를 거쳐 달까지 갈 달배를 짓습니다.',
   more:G=>[{t:'달',name:'달배로 달에 가기',have:G.moon?1:0,need:1},{t:'달',name:'달 기지',have:mods(G,0,'moon'),need:8},{t:'달',name:MOONMOD.lab.name,have:mods(G,'lab','moon'),need:1},{t:'달',name:MOONMOD.garden.name,have:mods(G,'garden','moon'),need:2},{t:'바다',name:SEAMOD.icewell.name,have:mods(G,'icewell','sea'),need:1},{t:'우주',name:MOD.mirror.name,have:mods(G,'mirror'),need:1}]},
  {name:'화성 시대', need:{redhouse:1}, tools:[], pay:{redsoil:150,dryice:60,firegem:40,ice:60}, story:'달의 정원 너머로 붉은 별 하나가 보입니다. 달의 얼음과 가스, 바다의 다시마, 하늘의 새싹을 모두 싣고 붉은별 배를 띄웁니다.',
   more:G=>[{t:'화성',name:'붉은별 배로 화성에 가기',have:G.mars?1:0,need:1},{t:'화성',name:'화성 기지',have:mods(G,0,'mars'),need:8},{t:'화성',name:MARSMOD.hut.name,have:mods(G,'hut','mars'),need:1},{t:'달',name:MOONMOD.brick.name,have:mods(G,'brick','moon'),need:1},{t:'바다',name:SEAMOD.coral.name,have:mods(G,'coral','sea'),need:1},{t:'우주',name:MOD.gemlamp.name,have:mods(G,'gemlamp'),need:1}]},
];
// ---- 넓은 세상 ----
const EASY={cd:300};
const NODE = { // 들에 놓인 것들. cd초가 지나면 다시 생긴다
  bushw:{name:'산딸기 따기', en:1, out:{berry:5}}, deerw:{name:'들사슴 사냥', era:1, en:4, tool:'bow', out:{meat:6,hide:3}, live:1}, herb:{name:'약초 캐기', en:1, out:{herb:3}}, rockw:{name:'바위 깨기', en:3, tool:'pick1', out:{stone:8}},
  woolly:{name:'들양 털 깎기', era:1, en:2, out:{wool:4}, live:1}, rabbitw:{name:'들토끼 사냥', en:3, tool:'spear', out:{meat:3,hide:2}, live:1}, copperw:{name:'구리 바위 캐기', era:1, en:3, tool:'pick1', out:{copper:6}},
  hard:{name:'아름드리나무 베기', era:2, en:4, tool:'axe2', out:{hard:5}}, boar:{name:'멧돼지 사냥', era:2, en:6, tool:'bow', out:{meat:10,hide:4}, live:1}, mush:{name:'숲버섯 따기', era:1, en:1, out:{mush:4}}, stag:{name:'흰사슴 지켜보기', en:0, out:{relic:1}, live:1, cd:1500},
  pearl:{name:'물에 들어가 진주 찾기', era:3, en:5, tool:'raft', out:{pearl:3}}, duck:{name:'물새 사냥', era:2, en:3, tool:'bow', out:{meat:4,fiber:3}, live:1},
  ironw:{name:'철 바위 캐기', era:2, en:3, tool:'pick2', out:{iron:6}}, coalw:{name:'석탄 바위 캐기', era:3, en:3, tool:'pick2', out:{coal:7}}, goat:{name:'산양 사냥', era:3, en:5, tool:'bow', out:{meat:7,wool:4}, live:1}, crystal:{name:'수정 캐기', era:3, en:4, tool:'pick2', out:{crystal:4}},
  fossil:{name:'화석 발굴', era:4, en:5, tool:'pick2', out:{amber:3,stone:4}}, cactus:{name:'선인장 열매 따기', era:4, en:2, out:{cactus:5}}, sandw:{name:'규석 바위 캐기', era:4, en:3, tool:'pick2', out:{sand:8}}, oilw:{name:'기름 웅덩이 푸기', era:4, en:4, tool:'drill', out:{oil:8}}, gazelle:{name:'영양 사냥', era:4, en:5, tool:'bow', out:{meat:9,hide:6}, live:1},
  palm:{name:'고무나무 수액 받기', era:4, en:3, out:{rubber:4}}, salt:{name:'소금 긁기', era:4, en:2, out:{salt:5}}, crab:{name:'게 잡기', era:4, en:2, out:{fish:4}, live:1}, turtle:{name:'바다거북 지켜보기', en:0, out:{relic:1}, live:1, cd:1500},
  sulfur:{name:'유황 캐기', era:5, en:4, tool:'pick2', out:{sulfur:5}}, obsid:{name:'흑요석 캐기', era:5, en:4, tool:'pick2', out:{obsid:4}}, lizard:{name:'불도마뱀 사냥', era:5, en:6, tool:'bow', out:{meat:8,hide:8}, live:1},
  frost:{name:'서리꽃 꺾기', era:6, en:3, out:{frost:4}}, star:{name:'별조각 줍기', era:6, en:4, out:{star:3}}, reindeer:{name:'순록 사냥', era:6, en:5, tool:'bow', out:{meat:12,hide:6}, live:1}, wolfw:{name:'눈늑대 사냥', era:6, en:7, tool:'bow', out:{hide:12}, live:1},
};
// 거점: 단계마다 드는 재료. 세우면 순간 이동, 일손, 저절로 모이는 자원이 생긴다. big은 한 번 짓고 마는 큰 공사
const SITE = {
  field:{name:'느린볕 야영지', era:0, cost:[{wood:25,stone:12,wheat:7},{plank:20,brick:45,wheat:60},{ironbar:40,plank:60,bread:80}], out:{berry:2,fiber:2,herb:1}},
  bridge:{name:'달강 다리', era:1, big:1, cost:[{wood:75,stone:50,fiber:30}], tip:'강 건너 평원으로 가는 길'},
  plain:{name:'바람누리 목장', era:1, cost:[{wood:60,clay:30,hide:12,wheat:30},{plank:40,ironbar:20,wool:40},{steel:35,cloth:60,bread:120}], out:{wool:1,copper:2,milk:1}},
  valley:{name:'깊은숨 벌목장', era:2, cost:[{hard:40,brick:40,bronze:16},{plank:70,ironbar:35,bread:50},{steel:55,brick:170,jerky:30}], out:{hard:2,mush:1}},
  lake:{name:'달그릇 나루', era:3, cost:[{plank:70,brick:60,cloth:19},{steel:40,pearl:55,plank:85},{glass:90,steel:75,jerky:60}], out:{fish:3,pearl:1}},
  cave:{name:'하늘지붕 갱도', era:3, cost:[{plank:70,ironbar:40,bread:70},{steel:55,crystal:85,brick:140},{powder:60,steel:90,glass:60}], out:{iron:3,coal:3,crystal:1}},
  waste:{name:'붉은결 발굴지', era:4, cost:[{steel:55,cloth:55,brick:140},{glass:75,steel:75,amber:75},{plastic:75,powder:60,bread:180}], out:{sand:3,oil:2,amber:1}},
  isle:{name:'흩은별 항구', era:4, cost:[{plank:140,ironbar:70,cloth:55},{steel:90,glass:60,rubber:90},{plastic:75,cell:60,jerky:90}], out:{rubber:1,salt:1,fish:3}},
  light:{name:'먼바다 등대', era:5, big:1, cost:[{glass:120,steel:120,crystal:120,oil:90}], tip:'밤바다를 비추고 바다 지도를 밝힙니다'},
  ember:{name:'잿불 관측소', era:5, cost:[{steel:105,glass:75,rubber:60},{plastic:105,cell:75,obsid:90},{alloy:45,chip:45,powder:90}], out:{sulfur:2,obsid:1}},
  snow:{name:'긴겨울 기지', era:6, cost:[{alloy:40,wool:90,plastic:120},{alloy:75,frost:90,potion:60},{coldwire:40,chip:90,lumen:60}], out:{frost:1,star:1}},
  // 땅 가꾸기: 먼 곳에서 가져온 것으로 땅의 모습을 바꾼다
  grove:{name:'푸른 협곡 가꿈터', era:9, cost:[{ice:30,sprout:40,kelp:40},{ice:60,regolith:60,kelp:80},{ice:120,sprout:120,helium:30}], step:['달 얼음으로 물길 내기','달흙과 다시마로 흙 살리기','숲으로 키우기'], out:{wood:3,herb:1,berry:2}, tip:'마른 붉은결 협곡에 달 얼음을 녹여 물을 대고 숲을 가꿉니다'},
  calm:{name:'잿불 온천 마을', era:10, cost:[{dryice:40,nodule:30},{dryice:80,redsoil:80,ice:40},{dryice:120,firegem:20,gpearl:10}], step:['마른 얼음으로 용암 식히기','붉은 흙으로 둑 쌓기','온천 마을 열기'], out:{sulfur:2,obsid:1}, tip:'화성의 마른 얼음으로 화산 기슭을 식혀 온천 마을을 엽니다'},
  memorial:{name:'먼 길 기념탑', era:10, big:1, cost:[{stone:500,firegem:30,gpearl:20,helium:40,dust:80}], tip:'움막 남쪽 들머리에 하늘과 바다, 달과 화성의 것을 모아 세우는 탑. 여기까지 온 길을 기억합니다'},
  lift:{name:'우주 승강기', era:9, big:1, cost:[{steel:400,hull:150,regolith:100},{coldwire:200,helium:80,nodule:60},{alloy:200,gpearl:30,helium:120,cell:300}], step:['달흙으로 바닥 다지기','빛줄 올리기','오르내리는 칸 달기'], tip:'발사장 곁에서 정거장까지 빛줄을 올립니다. 다 지으면 연료 없이 정거장을 오갑니다'},
  mars:{name:'붉은별 조립장', era:10, cost:[{steel:300,hull:100,regolith:80},{hull:120,fuel:300,helium:60},{ice:80,kelp:100,sprout:60},{gpearl:30,dust:60}], step:['조립장 놓기','붉은별 배 몸통 짓기','얼음과 다시마, 새싹 싣기','빛진주 등 달기'], tip:'붉은별 배를 지어 화성으로 갑니다. 달과 바다, 하늘에서 온 것이 모두 들어갑니다'},
  moon:{name:'달맞이 조립장', era:9, cost:[{steel:200,hull:80,plastic:100},{hull:100,fuel:200,alloy:80},{kelp:80,sprout:60},{gpearl:30,dust:40}], step:['조립장 놓기','달배 몸통 짓기','다시마 공기통 싣기','빛진주 등 달기'], tip:'달배를 지어 정거장 나루를 거쳐 달로 갑니다'},
  sub:{name:'물마루 잠수 나루', era:8, cost:[{wood:300,steel:100,rubber:60},{hull:60,glass:150,alloy:60},{sprout:40,cell:200},{dust:40,coldwire:40}], step:['나루 놓기','잠수정 몸통 짓기','별새싹 공기 주머니 달기','별먼지 등불 켜기'], tip:'잠수정을 지어 바다 밑으로 내려갑니다'},
  pad:{name:'별마루 발사장', era:7, cost:[{hull:30,steel:200,glass:100},{hull:50,alloy:80,coldwire:40},{hull:60,plastic:150,rubber:80},{hull:40,chip:120,glass:120,cloth:60},{fuel:200,cell:300}], step:['발사대 세우기','엔진 달기','연료통 올리기','조종실 얹기','연료 채우기'], tip:'로켓을 한 단씩 조립해 쏘아 올립니다'},
  obs:{name:'하늘 관측탑', era:6, big:1, cost:[{coldwire:70,glass:180,star:120,alloy:90}], tip:'궤도 온실의 길을 별에서 찾습니다'},
};
const toward=(k,d)=>{ const [x,z]=World.SITES[k],l=Math.hypot(x,z-10); return [Math.round((x-x/l*d)*10)/10,Math.round((z-(z-10)/l*d)*10)/10]; };
const SIGN = [ // 곳곳의 안내판 [x, z, 이름, 글]
  [4.6,15.2,'농장 어귀','나무와 돌로 도구를 만들고 밭을 일구세요. 막히면 과업 탭의 찾아가기를 누르세요. 빛기둥이 길을 알려 줍니다.'],
  [6.5,-21,'강가 낚시터','낚싯대를 만들면 물가에서 낚시합니다. 물었을 때 누르고, 초록 칸 안에 물고기를 붙잡으세요.'],
  [...toward('field',9),'느린볕 들','산딸기와 약초, 큰 바위가 흩어져 있습니다. 야영지를 세우면 지도에서 눌러 바로 올 수 있어요.'],
  [...toward('bridge',8),'달강 나루','다리를 놓으면 강 건너 평원으로 갑니다. 평원에는 들말이 살고 야생 당근이 납니다.'],
  [...toward('plain',10),'바람누리 평원','무엇이든 캐다 보면 야생 당근이 나옵니다. 밭에 심어 불리고, 당근을 좋아하는 들말에게 세 번 주면 타고 달릴 수 있어요.'],
  [...toward('valley',10),'깊은숨 골짜기','아름드리나무와 숲버섯, 호박은 여기서만 납니다. 새끼 멧돼지는 호박을 좋아합니다.'],
  [...toward('lake',10),'달그릇 호수','뗏목이 있어야 물에 들어가 진주를 찾습니다. 배추는 여기서만 나고, 호수 고니가 좋아합니다.'],
  [...toward('cave',10),'하늘지붕 산','철과 석탄은 산에서, 수정은 동굴에서만 캡니다. 동굴 깊은 곳은 횃불이 있어야 들어갑니다.'],
  [...toward('waste',10),'붉은결 협곡','물주머니가 있어야 건넙니다. 호박(화석), 규석, 원유가 나고 수박은 여기서만 납니다. 낙타는 수박을 좋아합니다.'],
  [...toward('isle',9),'흩은별 섬들','돛배로만 닿습니다. 고무와 소금, 토마토는 여기서만 납니다. 큰바다거북은 토마토를 좋아합니다.'],
  [...toward('ember',22),'잿불 화산','방열복이 있어야 오릅니다. 유황과 흑요석이 나고, 불도롱뇽은 선인장 열매를 좋아합니다.'],
  [...toward('snow',10),'긴겨울 고원','털외투가 있어야 견딥니다. 서리꽃과 별조각이 나고, 흰순록은 숲버섯을 좋아합니다.'],
];
const FISH = { // [이름, 물, 귀한 정도, 마릿수, 조건]
  f1:['은비늘 피라미','river',10,2], f2:['돌밑 메기','river',5,3,'night'], f3:['무지개 송어','river',4,3,'rain'], f4:['비탈 산천어','river',3,3,'fog'],
  l1:['달붕어','lake',10,2], l2:['유리 잉어','lake',7,3], l3:['수염 가물치','lake',4,5,'rain'], l4:['안개 뱀장어','lake',3,4,'fog'], l5:['별점 쏘가리','lake',3,4,'night'], l6:['호수의 주인','lake',1,14,'storm'],
  s1:['모래 숭어','sea',10,3], s2:['줄무늬 돔','sea',7,4], s3:['바람 고등어','sea',7,4], s4:['등푸른 방어','sea',4,7,'cold'], s5:['불빛 오징어','sea',4,4,'night'], s6:['구름 가오리','sea',3,7,'cloud'], s7:['천둥 청새치','sea',2,16,'storm'], s8:['달무리 해파리','sea',2,1,'night'],
};
const WX = { clear:'맑음', cloud:'흐림', rain:'비', storm:'폭풍', snow:'눈', fog:'안개' };
const WXPOOL = [['clear','clear','cloud','rain','fog','rain'],['clear','clear','clear','rain','storm','cloud'],['clear','clear','cloud','fog','rain','storm'],['snow','snow','clear','cloud','fog','snow']];
const PERK = { // 옛 조각으로 배우는 지혜
  walk:{name:'나그네의 걸음', cost:2, tip:'모든 걸음이 12% 빨라집니다'}, lungs:{name:'깊은 숨', cost:2, tip:'기력이 30 늘어납니다'}, green:{name:'푸른 손', cost:3, tip:'작물이 20% 빨리 자랍니다'}, eye:{name:'매의 눈', cost:3, tip:'걸을 때 지도가 더 넓게 열립니다'},
  hunt:{name:'사냥꾼의 귀', cost:4, tip:'사냥에서 절반을 더 얻습니다'}, vein:{name:'돌의 결', cost:4, tip:'들의 광물에서 절반을 더 얻습니다'}, team:{name:'함께 부르는 노래', cost:5, tip:'일손이 25% 빨라집니다'}, line:{name:'물의 마음', cost:4, tip:'귀한 물고기가 자주 뭅니다'},
  camp:{name:'떠돌이의 살림', cost:6, tip:'거점에서 모이는 자원이 절반 늘어납니다'}, sleep:{name:'달게 자는 법', cost:5, tip:'기력이 40% 빨리 돌아옵니다'},
};
const SKY = {home:'쟁기자리',field:'씨앗자리',plain:'들양자리',valley:'흰사슴자리',lake:'그물자리',mount:'곡괭이자리',waste:'마른뼈자리',ember:'불씨자리',isle:'돛자리',snow:'움막자리'};
// 과업. c는 [지금, 목표], go는 찾아갈 곳, give는 건네야 끝나는 것, get은 보상
const see=(r,p)=>({t:`${World.REGIONS[r][0]} ${p}% 둘러보기`,c:G=>[Math.floor(seenPct(G,r)),p],go:['region',r]});
const poi=n=>({t:`옛사람의 자취 ${n}곳 찾기`,c:G=>[Object.keys(G.poi).length,n],go:['poi']});
const site=(k,l=1)=>({t:l>1?`${SITE[k].name} ${l}단계로 키우기`:`${SITE[k].name} 세우기`,c:G=>[G.site[k]||0,l],go:['site',k]});
const did=(k,n,t,kind)=>({t,c:G=>[G.st[k]||0,n],go:kind?['node',kind]:null});
const give=(res,n,t)=>({t:`${t}, ${RES[res][0]} ${n}개`,c:G=>[Math.floor(has(G,res)),n],give:{[res]:n}});
const species=n=>({t:`물고기 ${n}종 낚기`,c:G=>[Object.keys(G.fish).length,n],go:['water']});
const sky=n=>({t:`맑은 밤하늘에서 별자리 ${n}개 찾기`,c:G=>[Object.keys(G.sky).length,n]});
const pet=k=>({t:`${PET[k].name} 길들이기`,c:G=>[tamed(G,k)?3:(G.pet[k]||{}).b||0,3],go:['pet',k]}), grown=(n,l)=>({t:`동물 ${n}마리를 ${l}단계로 키우기`,c:G=>[Object.keys(G.pet).filter(k=>G.pet[k].lv>=l).length,n]}), signs=n=>({t:`안내판 ${n}곳 읽기`,c:G=>[SIGN.filter((_,i)=>G.done['sg'+i]).length,n],go:['sign']});
const people=n=>({t:`일손 ${n}명 모으기`,c:G=>[hands(G),n]}), wise=n=>({t:`옛 지혜 ${n}가지 배우기`,c:G=>[Object.keys(G.perk).length,n],go:['poi']});
const QUEST = [
  [did('harvest',30,'밀을 30번 거두기'), see('home',75), site('field'), did('n_rockw',8,'들판의 바위 8개 깨기','rockw'), did('n_bushw',10,'산딸기 덤불 10곳 따기','bushw'), poi(4), {t:'첫 겨울 넘기기',c:G=>[year(G)-1,1]}, species(3), people(3), give('cooked',20,'굶주린 나그네에게 고기 건네기'), signs(2)],
  [did('n_herb',30,'약초 30포기 캐기','herb'), did('potion',20,'모닥불에서 약 20개 달이기'), site('bridge'), see('field',70), see('plain',60), did('n_woolly',26,'들양 털 26번 깎기','woolly'), site('plain'), did('n_deerw',14,'들사슴 14마리 사냥','deerw'), did('fishing',14,'물고기 14번 낚기'), poi(9), sky(1), wise(2), people(10), give('bean',90,'이웃 마을에 씨콩 보내기'), did('event',4,'들판에 찾아온 일 4번 겪어 내기'), did('h_carrot',12,'당근 12번 거두기'), pet('horse'), signs(5)],
  [see('valley',55), see('home',95), did('n_copperw',24,'구리 바위 24개 캐기','copperw'), did('harvest',220,'작물을 220번 거두기'), did('n_hard',50,'아름드리나무 50그루 베기','hard'), did('n_stag',1,'골짜기의 흰사슴 지켜보기','stag'), site('valley'), did('n_mush',26,'숲버섯 26무더기 따기','mush'), did('n_boar',22,'멧돼지 22마리 사냥','boar'), did('n_duck',12,'호수의 물새 12마리 사냥','duck'), site('field',2), did('bronze',120,'청동 120개 녹이기'), poi(15), species(7), wise(4), people(18), give('plank',90,'나무꾼의 오두막 고쳐 주기'), did('event',9,'찾아온 일 9번 겪어 내기'), did('h_pumpkin',10,'호박 10번 거두기'), pet('hog')],
  [see('lake',90), see('valley',80), did('n_coalw',26,'석탄 바위 26개 캐기','coalw'), did('n_pearl',36,'호수에서 진주조개 36번 찾기','pearl'), site('lake'), species(10), see('mount',60), did('n_ironw',30,'철 바위 30개 캐기','ironw'), did('n_goat',16,'산양 16마리 사냥','goat'), did('n_crystal',55,'동굴에서 수정 55번 캐기','crystal'), site('cave'), site('plain',2), did('cloth',90,'천 90필 짜기'), sky(3), poi(22), wise(5), people(30), give('bread',160,'갱도의 광부들에게 빵 보내기'), did('event',14,'찾아온 일 14번 겪어 내기'), did('h_cabbage',14,'배추 14번 거두기'), pet('swan'), signs(8)],
  [see('waste',75), see('mount',80), did('n_sandw',26,'규석 바위 26개 캐기','sandw'), did('n_oilw',22,'기름 웅덩이 22번 푸기','oilw'), did('n_salt',24,'바닷가에서 소금 24번 긁기','salt'), did('n_fossil',42,'화석 42번 발굴하기','fossil'), site('waste'), did('n_gazelle',20,'협곡 영양 20마리 사냥','gazelle'), did('n_cactus',26,'선인장 열매 26번 따기','cactus'), see('isle',75), did('n_palm',40,'고무나무 수액 40번 받기','palm'), did('n_crab',26,'바닷가에서 게 26마리 잡기','crab'), site('isle'), species(13), did('steel',160,'강철 160개 만들기'), site('valley',2), site('lake',2), poi(30), wise(6), people(44), give('jerky',90,'먼 배에 절인 생선 실어 보내기'), did('event',19,'찾아온 일 19번 겪어 내기'), did('h_melon',8,'수박 8번 거두기'), did('h_tomato',14,'토마토 14번 거두기'), pet('camel'), pet('turtle')],
  [site('light'), did('n_turtle',1,'바다거북 지켜보기','turtle'), see('ember',80), did('harvest',700,'작물을 700번 거두기'), did('fishing',90,'물고기 90번 낚기'), did('n_obsid',42,'흑요석 42번 캐기','obsid'), did('n_sulfur',42,'유황 42번 캐기','sulfur'), did('n_lizard',18,'불도마뱀 18마리 사냥','lizard'), site('ember'), site('cave',2), site('waste',2), site('isle',2), did('powder',90,'발파약 90개 만들기'), sky(6), poi(38), wise(8), people(64), give('potion',110,'돌림병 도는 마을에 약 보내기'), did('event',24,'찾아온 일 24번 겪어 내기'), pet('newt'), grown(2,2), signs(11)],
  [see('snow',80), see('field',95), see('plain',90), did('n_frost',50,'서리꽃 50번 꺾기','frost'), did('n_star',45,'별조각 45번 줍기','star'), site('snow'), did('n_reindeer',22,'순록 22마리 사냥','reindeer'), did('n_wolfw',14,'눈늑대 14마리 사냥','wolfw'), site('field',3), site('valley',3), site('cave',3), site('snow',2), site('ember',2), site('plain',3), site('lake',3), site('waste',3), site('isle',3), did('coldwire',90,'초전도선 90가닥 잇기'), species(15), sky(9), poi(46), wise(10), people(90), give('lumen',60,'섬의 모든 마을에 빛열매 나누기'), site('obs'), pet('rein'), grown(3,3)],
  [did('hull',150,'선체판 150장 찍어 내기'), site('pad'), site('pad',3), did('fuel',260,'로켓 연료 260통 만들기'), site('pad',5), did('launch',1,'로켓을 타고 날아오르기'), {t:'정거장에 모듈 4칸 잇기',c:G=>[mods(G),4]}, {t:'우주에서 작물 40번 거두기',c:G=>[G.st.oharv||0,40]}, {t:'별먼지 60줌 모으기',c:G=>[G.st.dust||0,60]}, {t:'정거장에 모듈 8칸 잇기',c:G=>[mods(G),8]}, {t:'정거장과 땅을 6번 오가기',c:G=>[G.st.trip||0,6]}, give('sprout',40,'섬의 아이들에게 별새싹 맛보이기'), {t:'우주에서 작물 120번 거두기',c:G=>[G.st.oharv||0,120]}],
  [site('sub'), site('sub',2), site('sub',4), did('dive',1,'잠수정을 타고 바다 밑으로'), {t:'바닷속 돔 3칸 잇기',c:G=>[mods(G,0,'sea'),3]}, {t:'다시마 30번 거두기',c:G=>[G.st.sharv||0,30]}, {t:'검은 구슬돌 12번 줍기',c:G=>[G.st.s_nodule||0,12]}, {t:'빛나는 큰 조개 8번 열기',c:G=>[G.st.s_clam||0,8]}, {t:'가라앉은 배 찾기',c:G=>[G.st.s_wreck||0,1]}, {t:'바닷속 돔 6칸 잇기',c:G=>[mods(G,0,'sea'),6]}, {t:'별먼지 등대 2개 밝히기',c:G=>[mods(G,'lamp','sea'),2]}, give('kelp',40,'섬의 아이들에게 다시마 국 끓여 주기'), {t:'바다 밑과 땅을 6번 오가기',c:G=>[G.st.strip||0,6]}, {t:'가라앉은 배 3척 찾기',c:G=>[G.st.s_wreck||0,3]}],
  [site('moon'), site('moon',2), site('moon',4), did('moonshot',1,'달배를 타고 달에 내리기'), {t:'달 기지 3칸 잇기',c:G=>[mods(G,0,'moon'),3]}, {t:'달흙 더미 12번 푸기',c:G=>[G.st.m_heap||0,12]}, {t:'달빛 가스 샘 8번 담기',c:G=>[G.st.m_vent||0,8]}, {t:'바위 위 그늘 얼음 6번 캐기',c:G=>[G.st.m_ice||0,6]}, {t:'옛 탐사선 찾기',c:G=>[G.st.m_probe||0,1]}, {t:'달 기지 6칸 잇기',c:G=>[mods(G,0,'moon'),6]}, {t:'도약 훈련장 잇기',c:G=>[mods(G,'spring','moon'),1]}, {t:'신호탑 2개 세우기',c:G=>[mods(G,'beacon','moon'),2]}, give('ice',20,'바다 마을에 달 얼음 나눠 주기'), {t:'달과 땅을 5번 오가기',c:G=>[G.st.mtrip||0,5]}, {t:'옛 탐사선 3대 찾기',c:G=>[G.st.m_probe||0,3]}, {t:'달 정원 돔 2개 가꾸기',c:G=>[mods(G,'garden','moon'),2]}, {t:'달 호수 돔 만들기',c:G=>[mods(G,'lake','moon'),1]}, {t:'달 정원 돔 4개로 달을 푸르게',c:G=>[mods(G,'garden','moon'),4]}, site('grove'), site('lift')],
  [site('mars'), site('mars',2), site('mars',4), did('marsshot',1,'붉은별 배를 타고 화성에 내리기'), {t:'화성 기지 3칸 잇기',c:G=>[mods(G,0,'mars'),3]}, {t:'붉은 흙 언덕 12번 푸기',c:G=>[G.st.r_dune||0,12]}, {t:'마른 얼음 8번 줍기',c:G=>[G.st.r_frost||0,8]}, {t:'노을 수정 8번 캐기',c:G=>[G.st.r_gem||0,8]}, {t:'멈춘 옛 수레 찾기',c:G=>[G.st.r_probe||0,1]}, {t:'화성 기지 6칸 잇기',c:G=>[mods(G,0,'mars'),6]}, {t:'수레 차고 잇기',c:G=>[mods(G,'garage','mars'),1]}, {t:'노을 등대 2개 세우기',c:G=>[mods(G,'tower','mars'),2]}, {t:'화성 과수원 돔 2개 가꾸기',c:G=>[mods(G,'orchard','mars'),2]}, give('firegem',20,'달 마을에 노을 수정 나눠 주기'), {t:'화성과 땅을 5번 오가기',c:G=>[G.st.rtrip||0,5]}, {t:'화성에 움막 짓고 불 켜기',c:G=>[mods(G,'hut','mars'),1]}, site('calm'), site('memorial')],
];
// 찾아온 일. go가 있으면 지도에 표시된 곳으로 가야 하고, 아니면 고른다. 늦으면 miss
// 철마다의 축제: 마을 앞마당에 이웃이 모인다. 한 해에 둘(이태에 네 가지가 한 번씩)만 열려 잦지 않다. 놓쳐도 잃는 것이 없다
const FEST = [8,15];
const EVENT = {
  fest0:{t:'봄 꽃놀이', m:'이웃들이 마을 앞마당에 꽃을 걸었습니다. 지도에 표시된 앞마당으로 가서 함께 놀아요.', sec:240, go:1, at:FEST, fest:1, out:()=>({seed:10,berry:12}), miss:()=>'꽃놀이가 끝났어요. 꽃놀이는 이태에 한 번 봄에 열려요'},
  fest1:{t:'여름 낚시 대회', m:'이웃들이 앞마당에 잡은 물고기를 내걸었습니다. 지금까지 낚아 본 물고기 가짓수가 많을수록 상이 커요. 지도에 표시된 앞마당으로 가세요.', sec:240, go:1, at:FEST, fest:1, out:G=>({fish:8+3*Object.keys(G.fish).length}), miss:()=>'낚시 대회가 끝났어요. 이태에 한 번 여름에 열려요'},
  fest2:{t:'가을 추수제', m:'이웃들이 거둔 것을 앞마당에 쌓아 놓고 기다립니다. 지도에 표시된 앞마당으로 가서 함께 나눠요.', sec:240, go:1, at:FEST, fest:1, out:G=>({[G.era>1?'bread':'berry']:14,seed:12}), miss:()=>'추수제가 끝났어요. 이태에 한 번 가을에 열려요'},
  fest3:{t:'겨울 등불 축제', m:'이웃들이 앞마당에 등불을 걸고 모닥불을 피웠습니다. 지도에 표시된 앞마당으로 가서 몸을 녹여요.', sec:240, go:1, at:FEST, fest:1, out:()=>({cooked:10,relic:1}), miss:()=>'등불 축제가 끝났어요. 이태에 한 번 겨울에 열려요'},
  trader:{t:'떠돌이 상인', m:'짐을 잔뜩 진 상인이 들판에 쉬어 갑니다.', sec:120, trade:1},
  wolves:{t:'늑대 떼', m:'굶주린 늑대들이 우리를 맴돕니다.', sec:60, opt:[['횃불을 휘둘러 쫓기, 기력 15',{en:15},'hide',4],['고기 던져 주기',{res:'meat',n:6},'hide',1]], miss:G=>{ G.res.meat=Math.floor(has(G,'meat')*.6); return '늑대들이 고기를 훔쳐 갔어요'; }},
  drought:{t:'마른 땅', m:'비가 오지 않아 잎이 말라 갑니다.', sec:75, era:1, opt:[['강물 길어 나르기, 기력 25',{en:25},'seed',12]], miss:G=>{ G.tiles.forEach(t=>t&&t.crop&&(t.g*=.5)); return '작물이 절반쯤 시들었어요'; }},
  locust:{t:'메뚜기 떼', m:'하늘 한쪽이 어두워지더니 메뚜기가 내려앉습니다.', sec:60, era:1, opt:[['젖은 나무로 연기 피우기',{res:'wood',n:15},'seed',8]], miss:G=>{ G.tiles.forEach(t=>t&&t.crop&&(t.g*=.4)); return '메뚜기가 밭을 훑고 갔어요'; }},
  sick:{t:'앓는 일손', m:'일손들이 열이 올라 자리에 누웠습니다.', sec:90, era:1, opt:[['약 먹이기',{res:'potion',n:3},'relic',1],['따뜻한 끼니와 쉬는 날 주기',{res:'cooked',n:12},'berry',10]], miss:G=>{ G.slow=G.t+180; return '한동안 일손이 느려집니다'; }},
  feast:{t:'들판 잔치', m:'이웃들이 먹을 것을 들고 모였습니다.', sec:90, opt:[['함께 먹고 노래하기, 콩',{res:'bean',n:15},'boost',1],['함께 먹고 노래하기, 구운 고기',{res:'cooked',n:10},'boost',1]], miss:()=>'이웃들이 조용히 돌아갔어요'},
  meteor:{t:'별똥별', m:'밤하늘이 갈라지더니 어딘가에 떨어졌습니다. 지도에 표시된 곳으로 가 보세요.', sec:300, go:1, out:G=>({[['stone','copper','iron','coal','crystal','sulfur','star','star','star','star','star'][G.era]]:12+G.era*3,relic:1}), miss:()=>'별똥별의 열기가 식어 버렸어요'},
  lost:{t:'길 잃은 아이', m:'들에서 우는 소리가 납니다. 지도에 표시된 곳에서 찾아 주세요.', sec:300, go:1, out:()=>({bread:10,relic:1}), miss:()=>'아이는 다른 이가 데려다주었대요'},
  cart:{t:'엎어진 수레', m:'짐수레가 길에서 엎어졌습니다. 지도에 표시된 곳으로 가서 도와주세요.', sec:300, go:1, out:G=>({[['wood','brick','bronze','ironbar','steel','glass','chip','alloy','hull','hull','hull'][G.era]]:14,seed:10}), miss:()=>'수레 주인이 혼자 짐을 꾸려 떠났어요'},
  herd:{t:'큰 짐승 떼', m:'짐승 떼가 들을 지나갑니다. 지도에 표시된 곳에서 사냥할 수 있어요.', sec:240, go:1, era:1, out:()=>({meat:24,hide:12}), miss:()=>'짐승 떼가 멀리 사라졌어요'},
};
// 마을 땅은 가로 12칸, 세로 8칸. 시대마다 BASE칸은 저절로 열리고, 나머지는 LAND칸까지 재료를 들여 원하는 칸부터 일군다
const BASE = [16,22,28,34,40,48,56,56,56,56,56], LAND = [16,30,42,54,68,82,96,96,96,96,96], COLS = 12, ROWS = 8, OC = 8, OR = 6;
// 땅이 가로 8칸, 세로 6칸이던 때의 칸 번호를 지금 번호로. 옛 땅은 한가운데에 그대로 놓인다
const fromOld = i => (Math.floor(i/OC)+(ROWS-OR)/2)*COLS + i%OC+(COLS-OC)/2, INNER = [...Array(OC*OR).keys()].map(fromOld), OUTER = [...Array(COLS*ROWS).keys()].filter(i=>!INNER.includes(i));
// 움막에서 가까운 칸부터 열린다. 옛 땅 48칸은 예전에 열리던 차례 그대로 (이미 열린 칸이 닫히지 않게), 그 바깥은 가까운 순서
const ORDER = [...[...Array(OC*OR).keys()].sort((a,b) => Math.hypot(a%OC-3.5,Math.floor(a/OC)-2.5)-Math.hypot(b%OC-3.5,Math.floor(b/OC)-2.5) || a-b).map(fromOld), ...OUTER.slice().sort((a,b) => dist(a)-dist(b) || a-b)];
function dist(i){ return Math.hypot((i%COLS)-(COLS-1)/2, Math.floor(i/COLS)-(ROWS-1)/2); }
const near = i => { const x=i%COLS, y=Math.floor(i/COLS), o=[]; for(let a=-1;a<2;a++) for(let b=-1;b<2;b++){ const X=x+a,Y=y+b; if((a||b)&&X>=0&&Y>=0&&X<COLS&&Y<ROWS) o.push(Y*COLS+X); } return o; };

// ---- 도감: 처음 만난 것을 지역별로 모은다. key는 j:둘레의 일, n:들의 것, p:길들인 동물, c:작물, f:물고기 ----
const NEWS = 11; // 새로 생긴 것을 옛 기록에 한 번 알릴 때 올리는 번호
const DEXN = {bushw:'산딸기',deerw:'들사슴',herb:'약초',rockw:'바위',woolly:'들양',rabbitw:'들토끼',copperw:'구리 바위',hard:'아름드리나무',boar:'멧돼지',mush:'숲버섯',stag:'흰사슴',pearl:'진주조개',duck:'물새',ironw:'철 바위',coalw:'석탄 바위',goat:'산양',crystal:'수정',fossil:'화석',cactus:'선인장',sandw:'규석 바위',oilw:'기름 웅덩이',gazelle:'영양',palm:'고무나무',salt:'소금밭',crab:'게',turtle:'바다거북',sulfur:'유황',obsid:'흑요석',lizard:'불도마뱀',frost:'서리꽃',star:'별조각',reindeer:'순록',wolfw:'눈늑대'};
const DEX = (() => { const L=[['home','움막 들판',['wood','fiber','berry','stone','rabbit','clay','deer','wolf','copper','iron','coal','oil','sand'].map(j=>'j:'+j)],['crop','밭 작물',Object.keys(CROPS).map(c=>'c:'+c)]];
  for(const r of ['field','plain','valley','lake','mount','waste','isle','ember','snow']) L.push([r,World.REGIONS[r][0],[...new Set(World.nodes.filter(n=>n.r===r).map(n=>'n:'+n.kind)),...Object.keys(PET).filter(p=>PET[p].r===r).map(p=>'p:'+p)]]);
  for(const [w,n] of [['river','강'],['lake','호수'],['sea','바다']]) L.push(['w_'+w,n+' 물고기',Object.keys(FISH).filter(k=>FISH[k][1]===w).map(k=>'f:'+k)]);
  const seen=new Set(); for(const g of L) g[2]=g[2].filter(k=>!seen.has(k)&&seen.add(k)); // 여러 지역에 있는 것은 처음 지역에만
  return L; })(), DEXALL = new Set(DEX.flatMap(g=>g[2]));
const meet = (G,key) => { if(DEXALL.has(key)&&!G.dex[key]){ G.dex[key]=1; G.ev.push({dex:key}); } };
function dexInfo(G,key){ const [t,k]=key.split(':'), lock=o=>(o.era||0)>G.era?ERAS[o.era].name+'부터':o.tool&&!G.tools[o.tool]?TOOLS[o.tool].name+' 필요':''; // [이름, 찾는 실마리]
  if(t==='j') return [VEIN[k]?VEIN[k].name:ECO[JOBS[k].eco].name, lock(JOBS[k])||'농장 둘레'];
  if(t==='n') return [DEXN[k], lock(NODE[k])||(NODE[k].live?'들짐승':'')];
  if(t==='p') return [PET[k].name, (PET[k].era||0)>G.era?ERAS[PET[k].era].name+'부터':josa(RES[PET[k].eat][0],'을','를')+' 좋아해요'];
  if(t==='c') return [CROPS[k].name, CROPS[k].wild?World.REGIONS[CROPS[k].wild][0]:ERAS[CROPS[k].era].name+'부터'];
  return [FISH[k][0], {night:'밤에',cold:'겨울에',cloud:'흐린 날에',rain:'비 오는 날에',storm:'폭풍 치는 날에',fog:'안개 낀 날에'}[FISH[k][4]]||'언제나']; }
function dexClaim(G,g){ const D=DEX.find(d=>d[0]===g); if(!D||G.dex['!'+g]) return '이미 받았어요'; if(D[2].some(k=>!G.dex[k])) return '아직 다 찾지 못했어요';
  G.dex['!'+g]=1; gain(G,'relic',1,'ui'); say(G,`${D[1]}의 것을 모두 찾았어요. 옛 조각을 받았습니다`,'good'); return null; }
// 옛 기록에 남은 것으로 이미 만난 것을 채운다. 남은 기록으로 알 수 없는 것은 비워 둔다
function recall(G){ const D=G.dex={}, used={}; for(const k in G.tools) Object.assign(used,(TOOLS[k]||{}).cost); for(const t of G.tiles) if(t&&t.b!=='hut') Object.assign(used,BUILD[t.b].cost); // 첫 움막은 거저 받은 것
  for(const k in FISH) if(G.fish[k]) D['f:'+k]=1; for(const k in PET) if(tamed(G,k)) D['p:'+k]=1; for(const k in NODE) if(G.st['n_'+k]) D['n:'+k]=1;
  for(const k in CROPS) if(G.st['h_'+k]||has(G,k)>0||G.tiles.some(t=>t&&t.crop===k)) D['c:'+k]=1;
  for(const key of DEX[0][2]){ const j=key.slice(2), J=JOBS[j], out=j==='wood'||j==='stone'?[j]:Object.keys(J.out); // 사슴과 늑대는 가죽만으로는 알 수 없어 일손을 맡긴 적이 있을 때만
    if((J.era||0)<=G.era&&(G.work[j]>0||(j!=='deer'&&j!=='wolf'&&out.some(k=>has(G,k)>0||used[k])))) D[key]=1; } }

// ---- 마을 사람들: 시대와 집 수에 맞춰 한 명씩 찾아오는 이웃. 이미 있는 일손에게 이름이 생기는 것이라 일손 수와 먹을 것은 바뀌지 않는다 ----
const FOLKLV=[0,4,10,18,28], FOLKNAME=['처음 본 사이','아는 사이','이웃','친구','단짝'], FOLKGAP=200; // 친해진 단계의 문턱, 다음 이웃이 오기까지(초)
// like 좋아하는 것(선물), gift 고마움으로 주는 것, ask 부탁 [종류, 대상, 수, 시대]: 도감 dex, 낚시 fish, 들의 것 node, 거두기 crop, 자취 poi, 별자리 sky, 길들이기 pet, 가져다주기 res
const FOLK={
  dalle:{name:'달래',job:'나물 캐는 아이',era:0,hands:2,like:['berry','herb','mush'],gift:['herb',4],ask:[['dex','',2],['node','herb',3],['res','berry',8],['node','mush',3,1],['dex','n:',2]],
    say:{hi:'안녕하세요! 저는 달래예요. 나물 캐러 왔다가 여기가 좋아서 눌러앉기로 했어요.',rain:'비 오는 날엔 버섯이 쑥쑥 올라와요. 저는 그게 제일 신기해요!',cold:'겨울엔 캘 게 없어서 심심해요. 눈 밑에서 뭐가 자는지 궁금하지 않아요?',night:'밤에는 풀벌레 소리가 달라져요. 들어 봤어요?',fish:'물고기 낚았다면서요? 얼마나 컸어요? 이만큼?',dex:'도감에 새것 올렸죠! 저도 보여 주세요!',era:'마을이 자꾸 커져요. 길 잃어버리면 어떡하죠?',
      idle:['저기 들 너머엔 뭐가 있어요? 가 봤어요?','오늘은 쑥이랑 냉이를 한 바구니 캤어요!','풀줄기로 반지 만들 줄 알아요? 가르쳐 줄게요!'],like:'저는 열매가 제일 좋아요. 약초 냄새도 좋고요!',ask:'부탁이 하나 있어요!',thx:'우와, 정말 해 줬네요! 고마워요!',wait:'제 부탁 잊지 않았죠?',gift:'저 주는 거예요? 아껴 먹을게요!'}},
  gomchi:{name:'곰치',job:'낚시꾼 할아버지',era:0,hands:3,like:['fish','jerky'],gift:['fish',5],ask:[['fish','',2],['fish','river',2],['dex','f:',1],['res','fish',6],['fish','lake',2,3],['fish','sea',2,4]],
    say:{hi:'허허, 나는 곰치라네. 물 좋은 데를 찾아 평생을 돌았는데 여기 강이 으뜸이구먼.',rain:'비 오는 날 무지개 송어가 문다는 말, 들어 봤는가?',cold:'겨울 물은 차도 고기는 살이 오르지. 바다에 나가 보게.',night:'밤낚시가 진짜 낚시일세. 돌 밑 메기는 어두워야 나오거든.',fish:'오, 손맛 좀 봤구먼! 찌가 쑥 들어갈 때 그 맛이지.',dex:'도감이 두툼해졌다지? 물고기 쪽도 채워 보게나.',era:'세상이 빨리도 바뀌는구먼. 강물만 그대로일세.',
      idle:['낚시는 기다리는 게 절반이야. 나머지 절반도 기다리는 거고.','안개 낀 날엔 산천어가 강에 나온다네.','큰 놈은 폭풍 치는 날 호수에 있다더구먼. 나는 무서워서 못 가 봤네.'],like:'나는 물고기면 다 좋아. 절인 생선이면 더 좋고.',ask:'자네, 내 부탁 하나 들어주겠나.',thx:'허허, 고맙네. 이 은혜는 잊지 않음세.',wait:'천천히 하게. 낚시꾼은 기다릴 줄 알지.',gift:'이런, 귀한 걸. 잘 먹겠네.'}},
  sori:{name:'솔이',job:'목수',era:1,hands:4,like:['wood','hard','plank'],gift:['wood',15],ask:[['res','wood',20],['dex','',2],['node','hard',3,2],['res','plank',4,2],['poi','',1]],
    say:{hi:'반갑습니다, 목수 솔이예요! 집 지을 일 있으면 제가 제일 먼저 달려갑니다.',rain:'비 오면 나무가 불어요. 오늘은 대패질 쉬는 날이죠!',cold:'겨울 나무가 단단해서 집 짓기엔 제일 좋아요.',night:'밤에 창마다 불 켜진 걸 보면 지은 보람이 있죠.',fish:'낚싯대 부러지면 말해요. 튼튼한 걸로 깎아 줄게요!',dex:'도감 보니까 나무도 종류가 많더라고요. 아름드리나무 봤어요?',era:'새 시대엔 새 집이죠! 손이 근질근질합니다.',
      idle:['지은 건물은 옮길 수도 있어요. 기둥째 들면 되죠, 하하!','좋은 집은 터가 절반이에요. 밭 옆 자리를 잘 골라 봐요.','망치 소리가 시끄러웠다면 미안해요. 곧 끝나요!'],like:'선물요? 나무면 충분해요. 단단한 나무나 들보면 춤을 추죠!',ask:'일손이 모자라서 그러는데, 좀 도와줄래요?',thx:'역시! 덕분에 일이 확 줄었어요. 고마워요!',wait:'부탁한 건 어떻게 돼 가요?',gift:'오, 좋은 나무네요! 잘 쓸게요!'}},
  bori:{name:'보리',job:'빵 굽는 이',era:1,hands:6,like:['bread','wheat','carrot','pumpkin'],gift:['wheat',8],ask:[['crop','wheat',6],['crop','bean',6],['dex','c:',1],['res','bread',5,2],['crop','wheat',10]],
    say:{hi:'어서 오세요, 보리랍니다. 밀 익는 냄새를 따라왔더니 여기였어요.',rain:'비가 오네요. 밭이 좋아하겠어요.',cold:'겨울엔 온상 곁의 밭만 자란답니다. 나머지는 푹 쉬게 두세요.',night:'밤새 반죽이 부풀어요. 아침에 들르면 따뜻한 걸 드릴게요.',fish:'물고기는 소금에 절이면 오래간답니다.',dex:'새것을 찾으셨다고요? 들에는 아직 모르는 씨앗이 많대요.',era:'시대가 바뀌어도 사람은 먹어야 살지요. 밭이 으뜸이에요.',
      idle:['밀만 심으면 땅이 지쳐요. 콩을 번갈아 심어 보세요.','다 익은 밭은 오래 두지 말고 거두세요. 그래야 다음 씨가 들어가지요.','밥은 드셨어요? 일도 먹고 해야지요.'],like:'저는 빵과 밀이면 돼요. 당근이나 호박 같은 들 작물도 반갑고요.',ask:'저, 부탁 하나 드려도 될까요?',thx:'어머, 고마워요. 복 받으실 거예요.',wait:'부탁드린 건 천천히 하셔도 된답니다.',gift:'어머나, 이걸로 맛있는 걸 구워야겠어요.'}},
  miru:{name:'미루',job:'길잡이',era:2,hands:6,site:1,like:['hide','jerky','potion'],gift:['hide',4],ask:[['poi','',1],['pet','',1],['dex','n:',2],['sky','',1],['poi','',2]],
    say:{hi:'미루다. 길 위에서만 살았는데, 쉬어 갈 곳이 생겼군.',rain:'비 오는 날은 발자국이 깊지. 짐승 따라가기 좋아.',cold:'고원은 지금보다 훨씬 춥다. 가 보면 알지.',night:'맑은 밤엔 하늘을 올려다봐. 지역마다 별자리가 달라.',fish:'섬 쪽 바다엔 이상한 게 산다더군. 나는 못 낚았어.',dex:'도감이 늘었군. 아직 못 본 땅이 더 많을걸.',era:'새 도구가 생기면 막혔던 길이 열리지.',
      idle:['옛사람이 남긴 자취가 곳곳에 있어. 지도를 잘 봐.','거점을 세워 두면 먼 길이 가까워져.','지도에서 어두운 곳이 제일 재미있는 곳이야.'],like:'가죽이나 절인 생선. 먼 길엔 그게 최고지.',ask:'부탁 하나 하지.',thx:'고맙군. 빚은 갚는 성미야.',wait:'서두를 것 없어. 길은 어디 안 가.',gift:'받아 두지. 잘 쓸게.'}},
  soedol:{name:'쇠돌',job:'대장장이',era:3,hands:8,like:['ironbar','iron','coal'],gift:['iron',6],ask:[['node','ironw',4],['node','coalw',4],['node','crystal',2],['res','ironbar',5],['dex','',2]],
    say:{hi:'...쇠돌이오. 쇠 만질 일 있으면 부르시오.',rain:'비 오는 날은 불이 잘 안 붙소.',cold:'겨울엔 화덕 옆이 제일이지.',night:'달군 쇠는 밤에 봐야 빛깔을 아오.',fish:'낚싯바늘 무뎌지면 가져오시오.',dex:'산에 수정이 있다던데. 봤소?',era:'좋은 쇠가 나오는 시대요. 일할 맛이 나오.',
      idle:['...말주변이 없소.','철 바위는 산에 많소. 좋은 곡괭이를 들고 가시오.','석탄이 있어야 쇠가 나오오. 잊지 마시오.'],like:'쇠, 철광석, 석탄. 그거면 되오.',ask:'부탁이 있소.',thx:'...고맙소.',wait:'급할 것 없소.',gift:'...잘 쓰겠소.'}},
  hanui:{name:'하늬',job:'별 보는 이',era:4,hands:10,like:['star','crystal','pearl'],gift:['crystal',2],ask:[['sky','',1],['dex','f:',1],['poi','',1],['res','pearl',2],['sky','',1]],
    say:{hi:'안녕하세요, 하늬예요. 별이 잘 보이는 곳을 찾다가 여기까지 왔네요.',rain:'구름 뒤에도 별은 그대로 있대요. 그래서 괜찮아요.',cold:'겨울 하늘이 제일 맑아요. 손은 시리지만요.',night:'지금이에요. 고개를 들어 오래 보고 있으면 별자리가 보여요.',fish:'밤바다엔 해파리가 뜬대요. 꼭 별 같겠죠.',dex:'도감은 땅의 별자리 같아요. 하나씩 이어 가는 거죠.',era:'불빛이 늘어서 별이 조금 흐려졌어요. 그래도 좋아요.',
      idle:['지역마다 숨은 별자리가 하나씩 있어요. 맑은 밤에 찾아보세요.','낮에도 별은 떠 있어요. 우리가 못 볼 뿐이죠.','별똥별이 떨어지면 꼭 가 보세요. 저 대신에요.'],like:'수정이나 진주처럼 반짝이는 게 좋아요. 별조각이면 더요.',ask:'혹시 부탁 하나 해도 될까요?',thx:'고마워요. 오늘 밤 별은 더 밝겠네요.',wait:'제 부탁은 천천히요. 별은 기다려 주니까요.',gift:'예뻐요. 창가에 둘게요.'}},
  nuri:{name:'누리',job:'발명가',era:5,hands:12,like:['chip','cell','glass'],gift:['sand',6],ask:[['dex','',3],['pet','',1],['res','glass',4],['node','fossil',3],['res','chip',3]],
    say:{hi:'안녕하세요! 누리예요! 여기서는 뭐든 만들 수 있다고 해서 왔거든요!',rain:'비로 전기를 만들 수 있을까요? 지금 재 보는 중이거든요!',cold:'추우면 전지가 빨리 닳아요. 그것도 고쳐 볼 거예요!',night:'밤에도 공장이 돌아가요. 멋지지 않아요?',fish:'물고기 크기 재는 기계를 만들까 봐요. 도감에 바로 적히게요!',dex:'도감 다 채우면 저한테 제일 먼저 보여 주세요!',era:'새 시대예요! 만들 게 또 늘었어요!',
      idle:['반도체는 규석에서 시작해요. 모래가 생각을 한다니 신기하죠!','동물도 친해지면 타고 다닐 수 있다면서요? 기계보다 멋져요!','실패는 아직 안 된 성공이거든요!'],like:'반도체랑 전지요! 유리도 좋아요!',ask:'부탁이 있어요! 꼭이요!',thx:'최고예요! 이걸로 또 하나 만들 수 있겠어요!',wait:'부탁한 거 기다리고 있어요!',gift:'우와! 이걸로 뭘 만들까요!'}},
};
// 먼 곳이 열리면 이웃마다 그곳 이야기를 한 번씩 한다. 그곳에서만 나는 것을 부탁하기도 한다
const FOLKFAR={
  dalle:{orb:'하늘에도 밭이 있다면서요? 별새싹은 무슨 맛이에요? 나물로 무쳐도 돼요?', sea:'바다 밑에도 풀이 자란대요! 다시마 숲에 숨바꼭질하러 가고 싶어요.', moon:'달에 정원을 만든다고요? 제가 캔 씨앗도 가져가 심어 주세요!', mars:'붉은 별에도 움막을 짓는다면서요. 우리 처음 움막이랑 똑같이요? 저도 꼭 보고 싶어요.'},
  gomchi:{orb:'하늘 위에 못을 팠다고? 허허, 거기 고기는 떠다니면서 헤엄치겠구먼.', sea:'평생 위에서 낚싯대만 드리웠는데, 자네는 아예 밑으로 내려갔구먼. 고래 보거든 안부 전해 주게.', moon:'달에 호수를 만든다지. 내 물고기가 거기서도 잘 논다니 오래 살고 볼 일이야.', mars:'붉은 별에는 물이 없다지. 마른 얼음이 녹으면 언젠가 거기서도 낚시를 하겠지. 기다리는 건 내가 잘하네.'},
  sori:{orb:'정거장도 결국 기둥과 들보예요. 하늘에서는 못질을 어떻게 하나 했더니 이어 붙인다면서요, 하하!', sea:'물속 돔은 나무로는 못 짓겠죠? 그래도 잠수 나루 기둥은 제 솜씨랍니다.', moon:'달에 벽돌집도 짓는다고요? 지붕 물매는 제가 그려 드릴게요.', mars:'화성 움막에 들어갈 나무는 제가 고를게요. 맨 처음 움막 기둥하고 같은 숲에서 난 걸로요.'},
  bori:{orb:'별새싹으로 빵을 구워 봤어요. 조금 반짝거리는데 맛은 괜찮아요.', sea:'다시마를 넣고 반죽하면 짭짤한 빵이 돼요. 바다 마을 사람들도 좋아할 거예요.', moon:'달에 가는 길에 먹으라고 단단한 빵을 구웠어요. 가벼워서 둥둥 뜰지도 몰라요.', mars:'붉은 흙에서 난 토마토로 빵을 굽고 싶어요. 먼 별의 흙은 무슨 맛일까요.'},
  miru:{orb:'길잡이는 별을 보고 걷지. 자네는 그 별 쪽으로 아예 올라가 버렸군.', sea:'바다 밑에는 길이 없어. 등대 불빛이 곧 길이지. 잘 세워 둬.', moon:'달에서 보면 이 섬이 손톱만 하다지. 그래도 길은 다 여기서 시작됐어.', mars:'붉은 별까지 갔으면 이제 지도 밖이야. 거기 첫 길은 자네 수레 자국이겠군.'},
  soedol:{orb:'...선체판. 내가 두드린 쇠가 하늘에 떠 있소.', sea:'...물 밑에서도 녹슬지 않게 했소. 걱정 마시오.', moon:'...달흙을 구워 판을 만든다 들었소. 좋은 가마요.', mars:'...붉은 흙에는 쇠가 많소. 거기서도 대장간 불을 피울 수 있겠소.'},
  hanui:{orb:'정거장에서 본 별은 깜박이지 않는다면서요? 부러워요. 여기서는 제가 대신 세어 둘게요.', sea:'바닷속 빛진주가 밤하늘 같다고 들었어요. 위에도 별, 아래에도 별이네요.', moon:'달에 불빛이 하나 더 켜졌어요. 밤마다 망원경으로 보고 있어요. 손 흔들면 보일까요?', mars:'붉은 별이 오늘은 조금 덜 붉어 보여요. 이끼가 자라서 그런가요? 기분 탓일까요.'},
  nuri:{orb:'정거장이라니! 제 설계도 보셨죠? 다음은 먼 길 나루예요. 더 멀리 가야죠!', sea:'압력 계산은 제가 했어요. 돔 유리는 절대 안 깨져요. 아마도요!', moon:'달빛 가스로 발전소가 돌아요! 달에서 온 불로 마을이 밝다니, 발명가로서 눈물이 나요.', mars:'수레 바퀴는 여섯 개가 정답이에요. 붉은 별의 움막이라니, 처음과 끝이 이어지네요.'},
};
for(const [id,q] of Object.entries({dalle:['res','sprout',6,7], gomchi:['res','kelp',10,8], sori:['res','regolith',10,9], bori:['res','kelp',8,8], miru:['res','gpearl',3,8], soedol:['res','redsoil',12,10], hanui:['res','helium',6,9], nuri:['res','firegem',5,10]})) FOLK[id].ask.push(q);
const folkFar=(G,id,s)=>['orb','sea','moon','mars','old','aer'].find(k=>G[k]&&FOLKFAR[id]&&FOLKFAR[id][k]&&!(s.far&&s.far[k]));
const folkLv=f=>FOLKLV.filter(v=>(f||0)>=v).length-1, today=G=>Math.floor(G.t/DAY);
const askStat=(G,k,a)=>k==='dex'?Object.keys(G.dex).filter(x=>x[0]!=='!'&&x.startsWith(a)).length:k==='fish'?G.st[a?'f_'+a:'fishing']||0:k==='node'?G.st['n_'+a]||0:k==='crop'?G.st['h_'+a]||0:k==='poi'?Object.keys(G.poi).length:k==='sky'?Object.keys(G.sky).length:k==='pet'?Object.keys(PET).filter(p=>tamed(G,p)).length:has(G,a);
const askMax=(G,k,a)=>k==='dex'?[...DEXALL].filter(x=>x.startsWith(a)).length:k==='poi'?World.pois.length:k==='sky'?Object.keys(SKY).length:k==='pet'?Object.keys(PET).filter(p=>(PET[p].era||0)<=G.era).length:1e9;
const askText=([k,a,n])=>k==='dex'?`${{'':'도감에 새것','c:':'새 작물을 찾아 도감에','f:':'새 물고기를 낚아 도감에','n:':'들에서 새것을 찾아 도감에'}[a]} ${n}가지 올리기`:k==='fish'?`${a?{river:'강',lake:'호수',sea:'바다'}[a]+'에서 ':''}물고기 ${n}마리 낚기`:k==='node'?`${NODE[a].name} ${n}번`:k==='crop'?`${CROPS[a].name} ${n}번 거두기`:k==='poi'?`옛사람의 자취 ${n}곳 찾기`:k==='sky'?`별자리 ${n}개 찾기`:k==='pet'?`동물 ${n}마리 길들이기`:`${RES[a][0]} ${n}개 가져다주기`;
const askCan=(G,[k,a,n,era=0])=>era<=G.era&&(k==='res'||askStat(G,k,a)+n<=askMax(G,k,a))&&((k!=='fish'&&a!=='f:')||!!G.tools.rod)&&(k!=='crop'||CROPS[a].era<=G.era)&&(k!=='node'||((NODE[a].era||0)<=G.era&&(!NODE[a].tool||!!G.tools[NODE[a].tool])&&World.nodes.some(n=>n.kind===a&&!shut(G,n.r)))); // 지금 할 수 있는 부탁만 한다
function folkAsk(G,id){ const s=G.folk[id]; if(!s||!s.q) return null; const q=FOLK[id].ask[s.q.i], have=Math.max(0,Math.min(q[2],askStat(G,q[0],q[1])-s.q.b)); return {q,have,need:q[2],text:askText(q),done:have>=q[2]}; }
function warm(G,id,n){ const s=G.folk[id], P=FOLK[id], l0=folkLv(s.f); s.f=Math.min(FOLKLV[4],(s.f||0)+n);
  for(let l=l0+1;l<=folkLv(s.f);l++){ gain(G,P.gift[0],P.gift[1]*l,'ui'); if(l===4) gain(G,'relic',1,'ui'); say(G,`${josa(P.name,'과','와')} ${josa(FOLKNAME[l],'이','가')} 되었어요. 고마움의 선물을 받았습니다`,'good'); } }
// 말 걸기: 첫인사, 부탁 끝내기, 새 부탁(마을에 둘까지), 아니면 날씨와 계절, 요즘 한 일에 맞춘 한마디. 하루에 처음 말을 걸면 조금 친해진다
function talk(G,id){ const P=FOLK[id], s=G.folk[id]; if(!s) return '아직 오지 않은 이웃이에요'; const S=P.say, A=folkAsk(G,id); let text;
  if(!s.met){ s.met=1; text=S.hi; }
  else if(A&&A.done){ if(A.q[0]==='res') G.res[A.q[1]]-=A.need; s.q=null; s.qn=(s.qn||0)+1; s.next=G.t+DAY*.6; text=S.thx; gain(G,P.gift[0],P.gift[1],'ui'); warm(G,id,4); inc(G,'asks'); }
  else if(A) text=`${S.wait} (${A.text}, ${A.have}/${A.need})`;
  else { let pick=-1; const n=P.ask.length; if(G.t>=(s.next||0)&&Object.values(G.folk).filter(x=>x.q).length<2) for(let k=0;k<n&&pick<0;k++){ const i=((s.qn||0)+k)%n; if(askCan(G,P.ask[i])) pick=i; }
    if(pick>=0){ const q=P.ask[pick]; s.q={i:pick,b:q[0]==='res'?0:askStat(G,q[0],q[1])}; text=`${S.ask} ${askText(q)}.`; }
    else { const now={fish:G.st.fishing||0,dex:Object.keys(G.dex).length,era:G.era}, m=s.m, hot=m&&['era','fish','dex'].find(k=>now[k]>m[k]); s.m=now;
      const pool=[...(G.wx==='rain'||G.wx==='storm'?[S.rain]:[]),...(season(G)===3?[S.cold]:[]),...(night(G)?[S.night]:[]),...S.idle,...(folkLv(s.f)>=1?[S.like]:[])]; const fk=folkFar(G,id,s); if(fk){ s.far={...s.far,[fk]:1}; text=FOLKFAR[id][fk]; } else text=hot?S[hot]:pool[(s.n=(s.n||0)+1)%pool.length]; } }
  if(s.day!==today(G)){ s.day=today(G); warm(G,id,1); } G.ev.push({say:id,text}); return null; }
const giftOf=(G,id)=>{ const s=G.folk[id]; return s&&s.met&&s.gd!==today(G)?FOLK[id].like.find(k=>has(G,k)>=1)||null:null; }; // 오늘 줄 수 있는 선물
function present(G,id){ const s=G.folk[id], P=FOLK[id]; if(!s||!s.met) return '먼저 찾아가 말을 걸어 보세요'; if(s.gd===today(G)) return '오늘은 이미 선물했어요. 내일 또 줄 수 있어요';
  const k=giftOf(G,id); if(!k) return `${josa(P.name,'이','가')} 좋아하는 것이 없어요: ${P.like.map(x=>RES[x][0]).join(', ')}`; G.res[k]--; s.gd=today(G); warm(G,id,2); G.ev.push({say:id,text:P.say.gift}); return null; }
function folkCome(G){ if(G.t<(G.folkT||0)) return; const id=Object.keys(FOLK).find(k=>!G.folk[k]&&FOLK[k].era<=G.era&&hands(G)>=FOLK[k].hands&&(!FOLK[k].site||Object.values(G.site).some(v=>v>0)));
  if(id){ G.folk[id]={f:0}; G.ev.push({folk:id}); G.folkT=G.t+FOLKGAP; } else G.folkT=G.t+15; } // 밀린 이웃도 한꺼번에 오지 않고 차례로 온다

function create(){
  const G = {v:1, era:0, won:false, t:0, en:60, res:{seed:3}, tools:{}, eco:{tree:24,grass:12,berry:9,fish:7,rabbit:8,deer:7,wolf:2}, vein:veins(), tiles:Array(COLS*ROWS).fill(null), dug:[], work:{}, acc:{}, nib:0, hungry:false, crop:'wheat', ev:[],
    seen:Array(200).fill(0), pet:{}, cart:{}, ride:null, pos:null, poi:{}, took:{}, site:{}, sacc:0, st:{}, done:{}, perk:{}, fish:{}, sky:{}, wx:'clear', wxT:150, cal:0, evt:null, evNext:260, boost:0, slow:0, dex:{}, news:NEWS, folk:{}, folkT:120};
  G.tiles[ORDER[0]] = {b:'hut', acc:0};
  explore(G,0,0,26); return G;
}
function load(o){ // 저장본이 깨졌으면 null
  if(!o || o.v!==1 || !Array.isArray(o.tiles) || (o.tiles.length!==COLS*ROWS && o.tiles.length!==OC*OR) || !ERAS[o.era]) return null;
  const G = {...create(), ...o, ev:[]};
  if(o.tiles.length===OC*OR){ const T=Array(COLS*ROWS).fill(null); o.tiles.forEach((t,i)=>T[fromOld(i)]=t); if(Array.isArray(o.out)) OUTER.forEach((k,i)=>T[k]=o.out[i]||null); G.tiles=T; } delete G.out; // 저장본은 옛 땅 48칸(tiles)과 바깥 칸(out)으로 나뉘어 있다
  G.dug = Array.isArray(o.dug) ? [...new Set(o.dug)].filter(i=>Number.isInteger(i)&&i>=0&&i<COLS*ROWS) : [];
  if(o.cal===undefined) G.cal=(+o.t||0)/240*SEASON_SEC-(+o.t||0); // 한 철이 240초이던 때의 기록: 지금 철과 해, 철이 흐른 정도를 그대로 잇는다
  G.eco = {...create().eco, ...o.eco}; { const V=veins(); for(const k in V){ const v=o.vein&&o.vein[k]; if(v&&Array.isArray(v.r)) V[k]=v; } G.vein=V; } // 옛 기록에는 돌무더기가 새로 놓인다
  if(!Array.isArray(G.seen)||G.seen.length!==200) G.seen=create().seen;
  if(!G.pet||typeof G.pet!=='object') G.pet={}; if(!G.cart||typeof G.cart!=='object') G.cart={}; if(!owns(G,G.ride)) G.ride=null;
  if(!FISH.f1||!WX[G.wx]) G.wx='clear'; if(G.evt&&!EVENT[G.evt.id]) G.evt=null;
  if(!o.dex||typeof o.dex!=='object') recall(G); // 도감이 없던 때의 기록
  if(!o.folk||typeof o.folk!=='object'){ G.folk={}; G.folkT=G.t+40; } for(const k in G.folk) if(!FOLK[k]) delete G.folk[k];
  if(o.won&&o.era===6){ G.won=false; G.era=7; } // 미래 시대가 끝이던 때에 끝을 본 기록은 우주 시대로 이어진다
  if(o.won&&o.era===7){ G.won=false; G.era=8; } // 우주 시대가 끝이던 때의 기록은 바닷속 시대로
  if(o.won&&o.era===9){ G.won=false; G.era=10; } // 달 시대가 끝이던 때의 기록은 화성 시대로
  if(o.won&&o.era===8){ G.won=false; G.era=9; } // 바닷속 시대가 끝이던 때의 기록은 달 시대로
  for(const p in PL){ const P=PL[p]; if(G[p]&&(typeof G[p]!=='object'||!G[p].m||!G[p].r)) delete G[p]; if(!G[p]) delete G[P.flag]; } if(G.up&&G.dn) delete G.dn; if((G.up||G.dn)&&G.lu) delete G.lu; if(G.sea&&!G.sea.n) G.sea.n={}; if(G.moon&&!G.moon.n) G.moon.n={}; if((G.up||G.dn||G.lu)&&G.ma) delete G.ma; if(G.mars&&!G.mars.n) G.mars.n={}; if(G.old&&!G.old.n) G.old.n={}; if(here({...G,ug:false})&&G.ug) delete G.ug; if(G.aer&&!G.aer.n) G.aer.n={}; if(here({...G,sk:false})&&G.sk) delete G.sk;
  if(!(o.news>=NEWS)){ G.ev.push({news:+o.news||0}); G.news=NEWS; } // 새로 생긴 것은 한 번만 알린다
  return G;
}
const josa = (w,a,b) => w+((w.charCodeAt(w.length-1)-0xAC00)%28?a:b);
const has = (G,k) => G.res[k]||0;
const keep = k => CROPS[k]&&CROPS[k].wild?4:0; // 다시 심을 몫은 먹지 않고 남긴다
const tamed = (G,k) => !!(G.pet[k]&&G.pet[k].lv);
const cal = G => G.t+(G.cal||0); // 달력의 시각. cal은 철 길이가 달랐던 옛 저장본의 철과 해를 그대로 잇는 보정값
// 두 번째 여정: 끝을 본 뒤 도감은 가지고 더 어려운 조건으로 움막부터 다시. G.ng={n:몇 번째, hard:{조건:1}}. 첫 여정에는 G.ng가 없어 아무것도 달라지지 않는다
const HARD = {scarce:['귀한 자원','숲과 풀, 짐승이 절반 빠르기로 되살아나고 창고에 쌓이는 만큼이 줄어듭니다'], winter:['긴 겨울','한 해의 다섯 중 둘이 겨울입니다. 봄, 여름, 가을이 짧아집니다'], weary:['고된 몸','기력이 4분의 3만 찹니다']};
const hard = (G,k) => !!(G.ng&&G.ng.hard&&G.ng.hard[k]);
function again(G,h){ if(!G.won) return null; const N=create(); N.dex={...G.dex}; N.fish={...G.fish}; N.sky={...G.sky}; N.ng={n:((G.ng&&G.ng.n)||1)+1, hard:Object.fromEntries(Object.keys(HARD).filter(k=>h&&h[k]).map(k=>[k,1]))}; N.en=maxEn(N); return N; }
const slen = G => hard(G,'winter')?SEASON_SEC*.8:SEASON_SEC, sidx = G => Math.floor(cal(G)/slen(G))%(hard(G,'winter')?5:4); // 긴 겨울: 한 해를 다섯으로 나눠 뒤의 둘이 겨울
const season = G => Math.min(3,sidx(G));
const year = G => Math.floor(cal(G)/SEASON_SEC/4)+1;
const seasonLeft = G => slen(G)-cal(G)%slen(G)+(sidx(G)===3&&hard(G,'winter')?slen(G):0);
const maxEn = G => Math.round((60+15*G.era+(G.perk.lungs?30:0))*(hard(G,'weary')?.75:1));
const count = (G,b) => G.tiles.reduce((n,t)=>n+(t&&t.b===b),0);
const open = G => ORDER.filter(i=>!G.dug.includes(i)).slice(0,BASE[G.era]).concat(G.dug);
// 저장할 모양: 옛 땅 48칸은 예전 그대로 tiles에, 바깥 칸은 out에 담는다. 옛 판이 이 기록을 읽어도 가운데 땅은 그대로 이어지고 바깥 칸도 잃지 않는다
const pack = G => ({...G, tiles:INNER.map(i=>G.tiles[i]), out:OUTER.map(i=>G.tiles[i])});
// 땅 일구기: 열린 땅과 맞닿은 칸을 나무, 돌, 기력을 들여 연다. 일굴수록 비싸진다
const digCost = G => ({wood:6+2*G.dug.length, stone:4+2*G.dug.length}), DIG_EN = 8;
const digs = G => { const O=open(G), S=new Set(O); if(O.length>=LAND[G.era]) return []; return [...Array(COLS*ROWS).keys()].filter(i=>!S.has(i)&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>{ const x=i%COLS+a, y=Math.floor(i/COLS)+b; return x>=0&&y>=0&&x<COLS&&y<ROWS&&S.has(y*COLS+x); })); };
function dig(G,i){
  const O=open(G); if(O.includes(i)) return '이미 열린 땅이에요';
  if(O.length>=COLS*ROWS) return '더 넓힐 땅이 없어요';
  if(O.length>=LAND[G.era]) return G.era<ERAS.length-1 ? `이 시대에는 ${LAND[G.era]}칸까지예요. 다음 시대에 더 넓힐 수 있어요` : '더 넓힐 땅이 없어요';
  if(!digs(G).includes(i)) return '열린 땅과 맞닿은 칸부터 일굴 수 있어요';
  const c=digCost(G), k=lack(G,c); if(k.length) return lackMsg(G,k);
  const m=spend(G,DIG_EN); if(m) return m;
  pay(G,c); G.dug.push(i); return null;
}
const hands = G => G.tiles.reduce((n,t)=>n+(t&&BUILD[t.b].hands||0),0)+Object.keys(G.site).reduce((n,k)=>n+(SITE[k].big?0:G.site[k]*2),0);
const robots = G => G.tiles.reduce((n,t)=>n+(t&&BUILD[t.b].robot?BUILD[t.b].hands:0),0);
const busy = G => Object.values(G.work).reduce((a,b)=>a+b,0);
const lack = (G,cost,n=1) => Object.keys(cost).filter(k=>has(G,k)<cost[k]*n);
const pay = (G,cost,n=1) => { for(const k in cost) G.res[k]=has(G,k)-cost[k]*n; };
const cap = G => Math.round((200+150*G.era)*(hard(G,'scarce')?.7:1)); // 창고 한 칸에 쌓이는 만큼. 그 위로는 저절로 모이지 않는다
const gain = (G,k,n,at) => { if(n<=0) return; if(at===undefined&&has(G,k)>=cap(G)) return; G.res[k]=has(G,k)+n; if(at!==undefined) G.ev.push({gain:k,n,at}); };
const say = (G,msg,kind) => G.ev.push({msg,kind});
const lackMsg = (G,ks) => ks.map(k=>RES[k][0]).join(', ')+' 부족';
const inc = (G,k,n=1) => { G.st[k]=(G.st[k]||0)+n; };
const spend = (G,n) => { if(G.en<n) return '기력이 부족해요. 무언가를 먹거나 잠시 쉬세요'; G.en-=n; return null; };

// 채집·사냥. who='hand'면 일손이 하는 일이라 기력이 들지 않고, 씨가 마르지 않게 남겨 둔다
function gather(G,id,who='me',at=id,spot){
  const j=JOBS[id];
  if((j.era||0)>G.era) return ERAS[j.era].name+'부터 할 수 있어요';
  if(j.tool&&!G.tools[j.tool]) return josa(TOOLS[j.tool].name,'이','가')+' 필요해요';
  if(id==='farm') return tend(G);
  const e=j.eco, hand=who==='hand';
  if(e && G.eco[e]<(hand?Math.max(1,ECO[e].K*.5):1)) return josa(ECO[e].name,'이','가')+' 거의 남지 않았어요. 돌아올 때까지 기다려 주세요';
  if(VEIN[id]&&!hand){ const V=G.vein[id], i=Math.max(0,V.r.findIndex(r=>r[0]===spot)), r=V.r[i]; // 손으로 캘 때는 다가간 그 무더기에서
    if(!r) return `가까이에 남은 ${josa(VEIN[id].name,'이','가')} 없어요. 조금 지나면 다른 자리에 새로 생겨요`;
    const m=spend(G,j.en); if(m) return m;
    if(--r[1]<=0){ V.r.splice(i,1); V.last=r[0]; V.t=Math.max(V.t,G.t+VEIN[id].cd); say(G,`${josa(VEIN[id].name,'을','를')} 다 캤어요. 다른 자리에 새로 생길 거예요`); }
  } else if(!hand){ const m=spend(G,j.en); if(m) return m; }
  const mark=hand?undefined:at;
  if(id==='wood'){
    const n=G.tools.saw?14:G.tools.axe2?7:G.tools.axe1?4:1;
    if(n>1) G.eco.tree--; // 맨손이면 떨어진 가지만 줍는다
    gain(G,'wood',n,mark);
  } else if(id==='stone') gain(G,'stone',Math.round((G.tools.pick1?3:1)*ore(G)),mark);
  else {
    if(e) G.eco[e]--;
    const mult=['copper','iron','coal','oil','sand'].includes(id)?ore(G):1;
    for(const k in j.out) gain(G,k,Math.round(j.out[k]*mult),mark);
    if(id==='fiber'&&Math.random()<.6) gain(G,'seed',1,mark);
  }
  meet(G,'j:'+id); return null;
}
const ore = G => G.tools.drill?2:G.tools.pick3?1.5:1;

function cropLock(G,c){ return CROPS[c].era>G.era ? ERAS[CROPS[c].era].name+'부터 심을 수 있어요' : null; }
function plant(G,i,c=G.crop,hand){
  const t=G.tiles[i], C=CROPS[c];
  if(!t||t.b!=='plot') return '밭이 아니에요';
  if(t.crop) return '이미 자라고 있어요';
  const l=cropLock(G,c); if(l) return l;
  const cost=C.wild?{[c]:1}:{seed:1,...C.cost}, k=lack(G,cost); if(k.length) return C.wild?`심을 ${josa(C.name,'이','가')} 없어요. ${World.REGIONS[C.wild][0]}에서 찾아 오세요`:lackMsg(G,k)+'. 풀을 뜯으면 씨앗이 나와요'.repeat(k[0]==='seed');
  if(!hand&&!G.tools.tractor){ const m=spend(G,1); if(m) return m; }
  pay(G,cost); t.crop=c; t.last=c; t.g=0; return null;
}
function harvest(G,i,hand){
  const t=G.tiles[i];
  if(!t||!t.crop) return '거둘 것이 없어요';
  if(t.g<1) return '아직 덜 자랐어요';
  if(!hand&&!G.tools.tractor){ const m=spend(G,1); if(m) return m; }
  const C=CROPS[t.crop], n=Math.max(1,Math.round(C.out*(G.tools.plow?1.5:1)*(G.era>4?1.5:1)*(.5+.5*t.soil/100)));
  gain(G,t.crop,n,hand?undefined:'t'+i); if(!C.wild) gain(G,'seed',1+(Math.random()<.4));
  t.soil=Math.max(0,Math.min(100,t.soil+C.soil)); inc(G,'h_'+t.crop); meet(G,'c:'+t.crop); t.crop=null; t.g=0; inc(G,'harvest'); return null;
}
function tend(G){
  let i=G.tiles.findIndex(t=>t&&t.crop&&t.g>=1);
  if(i>=0) return harvest(G,i,true);
  i=G.tiles.findIndex(t=>t&&t.b==='plot'&&!t.crop&&t.soil>=20); // 지친 땅은 쉬게 둔다
  return i<0?'할 일이 없어요':plant(G,i,G.tiles[i].last||G.crop,true);
}
function buildLock(G,b){
  const B=BUILD[b];
  if(B.era>G.era) return ERAS[B.era].name+'에 열려요';
  if(B.tool&&!G.tools[B.tool]) return josa(TOOLS[B.tool].name,'이','가')+' 필요해요';
  if(B.max&&count(G,b)>=B.max) return '더 지을 수 없어요';
  const k=lack(G,B.cost); return k.length?lackMsg(G,k):null;
}
function build(G,i,b){
  const l=buildLock(G,b); if(l) return l;
  if(!open(G).includes(i)) return '아직 넓히지 못한 땅이에요';
  if(G.tiles[i]) return '이미 무언가 있어요';
  const m=spend(G,b==='plot'?3:4); if(m) return m;
  pay(G,BUILD[b].cost);
  G.tiles[i]=b==='plot'?{b,soil:80,crop:null,g:0,last:null}:{b,acc:0};
  return null;
}
function demolish(G,i){
  const t=G.tiles[i]; if(!t) return '빈 땅이에요';
  if(t.b==='hut'&&hands(G)<=1) return '마지막 움막은 허물 수 없어요';
  const c=BUILD[t.b].cost; for(const k in c) gain(G,k,Math.floor(c[k]/2),'t'+i);
  G.tiles[i]=null; trim(G); return null;
}
// 지은 것을 재료 없이 옮긴다. 놓을 칸에 다른 것이 있으면 자리를 바꾼다. 칸의 상태(작물, 자람, 땅의 힘, 쌓인 것)가 통째로 따라간다
function move(G,a,b){
  if(!G.tiles[a]) return '빈 땅이에요'; if(a===b) return '같은 자리예요';
  if(!open(G).includes(b)) return '아직 넓히지 못한 땅이에요';
  [G.tiles[a],G.tiles[b]]=[G.tiles[b],G.tiles[a]]; return null;
}
function trim(G){ let over=busy(G)-hands(G); for(const k in G.work) while(over>0&&G.work[k]>0){ G.work[k]--; over--; } }
function makeTool(G,id){
  const T=TOOLS[id]; if(G.tools[id]) return '이미 있어요'; if(T.era>G.era) return ERAS[T.era].name+'에 열려요';
  const k=lack(G,T.cost); if(k.length) return lackMsg(G,k);
  pay(G,T.cost); G.tools[id]=1; say(G,T.name+' 완성. '+T.tip,'good'); return null;
}
function recipeLock(G,id){
  const R=RECIPES[id]; if((R.era||0)>G.era) return ERAS[R.era].name+'에 열려요';
  return count(G,R.at)?null:BUILD[R.at].name+'에서 만들어요';
}
function craft(G,id,n=1,hand){
  const R=RECIPES[id], l=recipeLock(G,id); if(l) return l;
  const k=lack(G,R.in,n); if(k.length) return lackMsg(G,k);
  pay(G,R.in,n); gain(G,id,R.n*n,hand?undefined:'ui'); inc(G,id,R.n*n); return null;
}
function assign(G,job,d){
  if(d>0){
    if(busy(G)>=hands(G)) return '쉬는 일손이 없어요. 집을 더 지으세요';
    const j=JOBS[job];
    if(j){ if((j.era||0)>G.era) return ERAS[j.era].name+'부터 할 수 있어요'; if(j.tool&&!G.tools[j.tool]) return josa(TOOLS[j.tool].name,'이','가')+' 필요해요'; }
    else { const l=recipeLock(G,job); if(l) return l; }
  }
  G.work[job]=Math.max(0,(G.work[job]||0)+d); return null;
}
function eat(G){
  if(G.en>=maxEn(G)) return '기력이 가득해요';
  const k=[...EAT].reverse().find(k=>k!=='lumen'&&has(G,k)>keep(k))||(has(G,'lumen')>0?'lumen':null);
  if(!k) return '먹을 것이 없어요. 열매를 따거나 고기를 구우세요';
  G.res[k]--; G.en=Math.min(maxEn(G),G.en+RES[k][3]*1.5); return null;
}
function goals(G){
  const E=ERAS[G.era];
  return [
    ...E.tools.map(k=>({t:'도구', name:TOOLS[k].name, have:G.tools[k]?1:0, need:1})),
    ...Object.keys(E.need).map(k=>({t:'건물', name:BUILD[k].name, have:count(G,k), need:E.need[k]})),
    ...(E.more?E.more(G):[]),
    ...Object.keys(E.pay).map(k=>({t:'바칠 것', res:k, name:RES[k][0], have:Math.floor(has(G,k)), need:E.pay[k]})),
  ];
}
// ---- 탐험 ----
const cellAt=(x,z)=>{ const i=Math.floor((x-World.X0)/World.CELL),j=Math.floor((z-World.Z0)/World.CELL); return i<0||j<0||i>=World.N||j>=World.N?-1:j*World.N+i; };
const isSeen=(G,c)=>c>=0&&!!(G.seen[c>>5]>>>(c&31)&1);
let pctFor=null,pctOf=null; // 지역별로 밝힌 칸 수. 같은 판이면 다시 세지 않는다
function seenPct(G,r){ if(pctFor!==G){ pctFor=G; pctOf={}; World.cells.forEach((k,c)=>{ if(isSeen(G,c)) pctOf[k]=(pctOf[k]||0)+1; }); } return 100*(pctOf[r]||0)/World.total[r]; }
function explore(G,x,z,R=G.perk.eye?34:26){ // 둘레를 밝히고, 새로 들어선 지역과 가까운 자취를 알린다
  const n=Math.ceil(R/World.CELL); let fresh=0;
  for(let a=-n;a<=n;a++) for(let b=-n;b<=n;b++){ const X=x+a*World.CELL,Z=z+b*World.CELL,c=cellAt(X,Z); if(c<0||Math.hypot(a,b)*World.CELL>R||isSeen(G,c)) continue; if(pctFor===G){ const k=World.cells[c]; pctOf[k]=(pctOf[k]||0)+1; } G.seen[c>>5]|=1<<(c&31); fresh++; }
  return fresh; }
function visit(G,x,z){ // 걷는 동안 부른다
  if(here(G)) return; // 먼 곳의 자리는 땅의 자리와 겹친다: 땅의 자취나 볼거리를 찾은 것으로 치지 않는다
  explore(G,x,z); G.pos=[Math.round(x*10)/10,Math.round(z*10)/10];
  const c=cellAt(x,z),r=c<0?'sea':World.cells[c]; if(r!=='sea'&&!G.done['in_'+r]){ G.done['in_'+r]=1; if(r!=='home') G.ev.push({place:r}); }
  World.pois.forEach((p,i)=>{ if(!G.poi[i]&&Math.hypot(p.x-x,p.z-z)<4.5) discover(G,i); });
  LANDMARK.forEach((p,i)=>{ if(!G.done['lm'+i]&&Math.hypot(p.x-x,p.z-z)<7){ G.done['lm'+i]=1; gain(G,'relic',2,'ui'); say(G,p.n+'. 옛 조각 2개를 찾았어요','good'); } });
  SIGN.forEach((p,i)=>{ if(!G.done['sg'+i]&&Math.hypot(p[0]-x,p[1]-z)<4) readSign(G,i); });
  if(G.evt&&G.evt.x!==undefined&&Math.hypot(G.evt.x-x,G.evt.z-z)<5){ const E=EVENT[G.evt.id],o=E.out(G); for(const k in o) gain(G,k,o[k],'ui'); inc(G,'event'); if(E.fest){ inc(G,'fest'); G.boost=G.t+240; say(G,E.t+'. 이웃들과 어울려 흥이 올랐어요. 한동안 작물과 일손이 빨라집니다','good'); } else say(G,E.t+'. 잘 찾아왔어요','good'); G.evt=null; } }
// 바다 위 볼거리: 처음 찾아가면 옛 조각을 얻는다 (한 번만, G.done 에 적는다)
const LANDMARK=[{k:'wreck',x:123,z:-143,n:'모래톱에 얹힌 옛 배'},{k:'fort',x:288,z:-73,n:'바다 지킴 요새'},{k:'chest',x:-70,z:-143,n:'보물섬의 궤짝'}];
function discover(G,i){ const p=World.pois[i],e=G.era; G.poi[i]=1; gain(G,'relic',1,'ui'); const k=[['seed','fiber','wheat'],['herb','copper','hide'],['bronze','bean','hard'],['ironbar','cloth','bread'],['steel','cactus','coal'],['cell','glass','steel'],['chip','alloy','lumen']][Math.min(e,6)][i%3]; gain(G,k,6+e*2,'ui'); G.ev.push({found:i}); }
const cool=(G,i)=>Math.max(0,(G.took[i]||0)-G.t);
function nodeLock(G,i){ const n=World.nodes[i],K=NODE[n.kind]; if((K.era||0)>G.era) return ERAS[K.era].name+'부터 할 수 있어요'; if(K.tool&&!G.tools[K.tool]) return josa(TOOLS[K.tool].name,'이','가')+' 필요해요'; if(cool(G,i)) return '아직 다시 자라지 않았어요'; return null; }
function gatherNode(G,i){ const n=World.nodes[i],K=NODE[n.kind],l=nodeLock(G,i); if(l) return l; const m=spend(G,K.en); if(m) return m;
  const ex=K.live?(G.perk.hunt&&!K.out.relic?1.5:1):(G.perk.vein&&K.tool&&K.tool.startsWith('pick')?1.5:1);
  for(const k in K.out) gain(G,k,Math.round(K.out[k]*ex),'n'+i); inc(G,'n_'+n.kind); meet(G,'n:'+n.kind); G.took[i]=G.t+(K.cd||EASY.cd);
  const w=WILD[n.r]; if(w&&CROPS[w].era<=G.era&&!K.out.relic&&(has(G,w)<2||Math.random()<.3)){ gain(G,w,2,'n'+i); meet(G,'c:'+w); if(!G.done['w_'+w]){ G.done['w_'+w]=1; say(G,`야생 ${josa(CROPS[w].name,'을','를')} 찾았어요. 밭에 심으면 불어납니다`,'good'); } } // 그 지역에서만 나는 작물
  return null; }
// ---- 길들이기 ----
const petAt=k=>{ const P=PET[k],[sx,sz]=World.SITES[P.r],L=World.nodes.filter(n=>n.r===P.r&&!['pearl','duck','turtle','crystal'].includes(n.kind)).sort((a,b)=>Math.hypot(a.x-sx,a.z-sz)-Math.hypot(b.x-sx,b.z-sz)),n=L[Math.floor(L.length*.45)]; return n?[n.x+1.6,n.z+1.6]:toward(P.r,7); }; // 거점에서 조금 떨어진, 걸어서 닿는 자리
function petLock(G,k){ const P=PET[k],s=G.pet[k]||{}; if(P.era>G.era) return ERAS[P.era].name+'부터 길들일 수 있어요'; if(s.lv>=3) return '다 자랐어요'; if((s.t||0)>G.t) return '배가 불러요. 조금 있다가 다시 주세요';
  return has(G,P.eat)<P.n?`${josa(RES[P.eat][0],'이','가')} ${P.n}개 있어야 해요`:null; }
function befriend(G,k){ const l=petLock(G,k); if(l) return l; const P=PET[k],s=G.pet[k]=G.pet[k]||{b:0,g:0}; pay(G,{[P.eat]:P.n}); s.t=G.t+50;
  if(!s.lv){ if(++s.b<3) say(G,`${josa(P.name,'이','가')} 조금 다가왔어요 (${s.b}/3)`,'good'); else { s.lv=1; meet(G,'p:'+k); if(P.ride&&!G.ride) G.ride=k; G.ev.push({pet:k}); } }
  else { s.g=(s.g||0)+1; const lv=1+PETGROW.filter((n,i)=>i&&s.g>=n).length; if(lv>s.lv){ s.lv=lv; G.ev.push({pet:k,lv}); } else say(G,`${josa(P.name,'이','가')} 잘 먹었어요. 다음 단계까지 ${PETGROW[s.lv]-s.g}번`,'good'); }
  return null; }
const owns=(G,k)=>!!k&&(RIDE[k]?!!G.cart[k]:!!PET[k]&&!!PET[k].ride&&tamed(G,k));
function makeRide(G,k){ const R=RIDE[k]; if(!R||G.cart[k]) return '이미 있어요'; if(R.era>G.era) return ERAS[R.era].name+'에 열려요'; const l=lack(G,R.cost); if(l.length) return lackMsg(G,l); pay(G,R.cost); G.cart[k]=1; G.ride=k; G.ev.push({made:k}); return null; }
function mount(G,k){ if(k&&!owns(G,k)) return '탈 수 없어요'; G.ride=G.ride===k?null:k; return null; }
// 걷는 빠르기에 곱하는 값. 탈것과 바람 신은 더 빠른 쪽만 친다
const pace=(G,wet,foot)=>{ const up=k=>tamed(G,k)?(G.pet[k].lv-1)*.1:0; if(wet) return tamed(G,'turtle')?PET.turtle.swim+up('turtle'):1; return Math.max(G.tools.hover?1.7:1,foot||!owns(G,G.ride)?1:RIDE[G.ride]?RIDE[G.ride].go:PET[G.ride].ride+up(G.ride)); };
const petOut=(G,k)=>{ const o={}; if(tamed(G,k)&&PET[k].out) for(const r in PET[k].out) o[r]=PET[k].out[r]*G.pet[k].lv; return o; };
function readSign(G,i){ if(!SIGN[i]) return; if(!G.done['sg'+i]){ G.done['sg'+i]=1; gain(G,'seed',3,'ui'); } G.ev.push({sign:i}); }
function siteLock(G,k){ const S=SITE[k],l=G.site[k]||0; if(S.era>G.era) return ERAS[S.era].name+'에 세울 수 있어요'; if(l>=S.cost.length) return '더 키울 수 없어요'; if(l&&Math.min(6,l+S.era)>G.era) return ERAS[Math.min(6,l+S.era)].name+'에 키울 수 있어요'; const q=lack(G,S.cost[l]); return q.length?lackMsg(G,q):null; }
function raise(G,k){ const l=siteLock(G,k); if(l) return l; const S=SITE[k]; pay(G,S.cost[G.site[k]||0]); G.site[k]=(G.site[k]||0)+1; const [x,z]=World.SITES[k]; explore(G,x,z,k==='light'?150:k==='obs'?110:44+G.site[k]*14); G.ev.push({raised:k}); return null; }
const siteOut=(G,k)=>{ const o={},S=SITE[k],l=G.site[k]||0; if(l&&S.out) for(const r in S.out) o[r]=S.out[r]*[0,1,2,4][l]*(G.perk.camp?1.5:1); return o; };
function learn(G,k){ if(G.perk[k]) return '이미 배웠어요'; const q=lack(G,{relic:PERK[k].cost}); if(q.length) return '옛 조각이 모자라요. 옛사람의 자취를 찾아보세요'; pay(G,{relic:PERK[k].cost}); G.perk[k]=1; say(G,PERK[k].name+'. '+PERK[k].tip,'good'); return null; }
// ---- 하늘 ----
const hour=G=>(G.t/DAY+.3)%1; // 0 한밤, .25 해돋이, .5 한낮, .75 해넘이
const night=G=>{ const h=hour(G); return h<.2||h>.8; };
const wxAt=(G,r)=>r==='snow'?({rain:'snow',storm:'snow'}[G.wx]||G.wx):r==='waste'?({rain:'cloud',snow:'clear',fog:'clear'}[G.wx]||G.wx):r==='ember'?({snow:'cloud',fog:'cloud'}[G.wx]||G.wx):G.wx;
function gaze(G,r){ if(!SKY[r]||G.sky[r]||!night(G)||!['clear'].includes(wxAt(G,r))) return false; G.sky[r]=1; gain(G,'relic',1,'ui'); say(G,`${World.REGIONS[r][0]}에서 ${josa(SKY[r],'을','를')} 찾았어요`,'good'); return true; }
// ---- 낚시 ----
function bite(G,water,r=Math.random()){ const cold=season(G)===3,pool=Object.keys(FISH).filter(k=>{ const [,w,,,c]=FISH[k]; return w===water&&(!c||c===G.wx||(c==='night'&&night(G))||(c==='cold'&&cold)||(c==='rain'&&G.wx==='storm')); }), w=k=>{ const q=FISH[k][2]; return (q+(q<5?(G.tools.rod2?1.5:0)+(G.perk.line?2:0)+(FISH[k][4]?2:0):0))*(G.fish[k]?1:2); };
  let a=pool.reduce((n,k)=>n+w(k),0)*r; for(const k of pool){ a-=w(k); if(a<=0) return k; } return pool[0]; }
function land(G,k,size){ const F=FISH[k],first=!G.fish[k]; G.fish[k]=Math.max(G.fish[k]||0,size); meet(G,'f:'+k); gain(G,'fish',Math.round(F[3]*(.7+size*.6)),'ui'); if(first) gain(G,'relic',F[2]<4?2:F[2]<6?1:0,'ui'); if(F[2]<=2) gain(G,'pearl',2,'ui'); inc(G,'fishing'); inc(G,'f_'+F[1]); return first; }
// ---- 과업과 찾아온 일 ----
const qkey=(e,i)=>'q'+e+'_'+i;
const quests=G=>QUEST[G.era].map((q,i)=>{ const done=!!G.done[qkey(G.era,i)],[a,b]=done?[1,1]:q.c(G); return {i,t:q.t,done,have:Math.min(a,b),need:b,give:q.give,go:q.go}; });
const reward=G=>({[['wood','copper','bronze','ironbar','steel','cell','chip','alloy','hull','hull','hull'][G.era]]:4+G.era,seed:3});
function finish(G,i){ const q=QUEST[G.era][i],K=qkey(G.era,i); if(G.done[K]) return '이미 끝낸 일이에요'; const [a,b]=q.c(G); if(a<b) return q.give?lackMsg(G,Object.keys(q.give)):'아직 끝나지 않았어요'; if(q.give) pay(G,q.give); G.done[K]=1; const w=reward(G); for(const k in w) gain(G,k,w[k],'ui'); say(G,'과업을 마쳤어요. '+q.t,'good'); return null; }
function target(G){ // 다음으로 찾아갈 곳 [x,z,이름]
  if(G.evt&&G.evt.x!==undefined) return [G.evt.x,G.evt.z,EVENT[G.evt.id].t];
  const p=G.pos||[0,10], far=(x,z)=>Math.hypot(x-p[0],z-p[1]); let L=quests(G).filter(q=>!q.done&&q.go&&q.have<q.need); if(G.aim!==undefined) L=L.filter(q=>q.i===G.aim).concat(L); 
  for(const q of L){ const t=place(G,q.go,far); if(t) return [...t,q.t]; } return null; }
function place(G,go,far){ let b=null,d=1e9; const put=(x,z)=>{ const q=far(x,z); if(q<d){ d=q; b=[x,z]; } };
  if(go[0]==='site') return World.SITES[go[1]]; if(go[0]==='pet') return shut(G,PET[go[1]].r)||tamed(G,go[1])?null:petAt(go[1]);
  if(go[0]==='sign') SIGN.forEach((p,i)=>{ if(!G.done['sg'+i]&&!shut(G,World.region(p[0],p[1]))) put(p[0],p[1]); });
  if(go[0]==='water') return G.era>2?[56,126]:[3,-25];
  if(go[0]==='region') World.cells.forEach((r,c)=>{ if(r===go[1]&&!isSeen(G,c)) put(World.X0+(c%World.N+.5)*World.CELL,World.Z0+(Math.floor(c/World.N)+.5)*World.CELL); });
  if(go[0]==='node') World.nodes.forEach((n,i)=>{ if(n.kind===go[1]&&!cool(G,i)) put(n.x,n.z); });
  if(go[0]==='poi'){ World.pois.forEach((n,i)=>{ if(!G.poi[i]&&isSeen(G,cellAt(n.x,n.z))&&!shut(G,n.r)) put(n.x,n.z); }); if(!b) World.cells.forEach((r,c)=>{ if(r!=='sea'&&!shut(G,r)&&!isSeen(G,c)) put(World.X0+(c%World.N+.5)*World.CELL,World.Z0+(Math.floor(c/World.N)+.5)*World.CELL); }); }
  return b; }
const SHUT={plain:G=>!G.site.bridge&&!G.tools.raft,lake:G=>!G.tools.raft,waste:G=>!G.tools.flask,isle:G=>!G.tools.ship,ember:G=>!G.tools.suit,snow:G=>!G.tools.coat}, shut=(G,r)=>!!(SHUT[r]&&SHUT[r](G)); // 아직 들어갈 채비가 안 된 지역
function choose(G,i){ const e=G.evt; if(!e) return '이미 지나간 일이에요'; const E=EVENT[e.id];
  if(E.trade){ const o=e.offers[i],q=lack(G,{[o[0]]:o[1]}); if(q.length) return lackMsg(G,q); pay(G,{[o[0]]:o[1]}); gain(G,o[2],o[3],'ui'); }
  else { const [,c,k,n]=E.opt[i]; if(c.en){ const m=spend(G,c.en); if(m) return m; } else { const q=lack(G,{[c.res]:c.n}); if(q.length) return lackMsg(G,q); pay(G,{[c.res]:c.n}); } if(k==='boost'){ G.boost=G.t+240; say(G,'흥이 올라 한동안 작물과 일손이 빨라집니다','good'); } else { gain(G,k,n,'ui'); say(G,E.t+'. 잘 넘겼어요','good'); } }
  inc(G,'event'); G.evt=null; return null; }
function happen(G,id){ const E=EVENT[id],e={id,until:G.t+E.sec};
  if(E.at){ e.x=E.at[0]; e.z=E.at[1]; } else if(E.go){ const L=World.nodes.filter(n=>!['mount','lake'].includes(n.r)&&n.kind!=='stag'&&isSeen(G,cellAt(n.x,n.z))&&!shut(G,n.r)&&World.surf(n.x,n.z)>World.SEA+.4); if(L.length<3) return false; const p=G.pos||[0,10],n=L.map(n=>[Math.hypot(n.x-p[0],n.z-p[1])+Math.random()*60,n]).filter(q=>q[0]>30).sort((a,b)=>a[0]-b[0])[0]; if(!n) return false; e.x=n[1].x; e.z=n[1].z; }
  if(E.trade){ const T=[['wood','stone','fiber','berry'],['clay','brick','copper','hide'],['bronze','hard','bread','iron'],['ironbar','cloth','coal','pearl'],['steel','crystal','oil','salt'],['plastic','glass','cell','obsid'],['chip','alloy','frost','star'],['alloy','coldwire','star','lumen'],['hull','fuel','star','lumen'],['hull','fuel','kelp','lumen'],['hull','fuel','kelp','lumen']], own=Object.keys(G.res).filter(k=>k!=='relic'&&has(G,k)>=16).sort(()=>Math.random()-.5); if(own.length<2) return false; e.offers=[...own.slice(0,3)].map((k,i)=>{ const q=T[G.era][Math.floor(Math.random()*4)]; return [k,12+i*2,q===k?'seed':q,6]; }); if(has(G,own[0])>=40) e.offers.push([own[0],40,'relic',1]); }
  G.evt=e; G.ev.push({event:id}); return true; }
function advance(G){
  if(G.won) return '이미 화성에도 불을 밝혔어요';
  if(goals(G).some(g=>g.have<g.need)||quests(G).some(q=>!q.done)) return '아직 갖추지 못한 것이 있어요';
  pay(G,ERAS[G.era].pay);
  if(G.era===ERAS.length-1) G.won=true; else G.era++;
  G.en=maxEn(G); G.ev.push({era:G.era,won:G.won}); return null;
}
// ---- 딴 곳: 칸마다 모듈을 이어 붙여 넓히는 곳. orb 궤도 정거장, sea 바닷속 도시. 달이나 화성을 더할 때도 이 짜임(PL)에 한 줄을 더한다 ----
// 모듈은 이미 있는 모듈과 맞닿은 칸에만 잇는다. pw 전기(+ 만들고 - 쓴다), air 공기, racks 작물을 기르는 선반 수, auto 저절로 모이는 것
const OW=9, OH=7, OCORE=Math.floor(OH/2)*OW+Math.floor(OW/2), RACKS=4, TRIP={fuel:10};
const MOD = {
  core:{name:'중심 모듈', pw:2, air:2, tip:'로켓이 실어 온 첫 칸. 땅으로 내려가는 문이 있습니다'},
  solar:{name:'태양 날개', cost:{hull:20,chip:60,glass:60}, pw:4, auto:{sec:6,out:{cell:2}}, tip:'전기 4를 만들고 전지가 찹니다'},
  farm:{name:'수경 재배칸', cost:{hull:25,glass:80,lumen:20}, pw:-1, air:3, racks:RACKS, tip:'선반 넷에 철 없이 작물을 기르고, 공기 3을 만듭니다. 거둘 때마다 별새싹이 1개씩 덤으로 나옵니다'},
  hab:{name:'거주 모듈', cost:{hull:30,cloth:80,bread:120}, pw:-1, air:-2, tip:'정거장에서 기력이 세 배로 돌아옵니다'},
  scoop:{name:'별먼지 포집기', cost:{hull:30,coldwire:30,alloy:40}, pw:-2, auto:{sec:25,out:{dust:1}}, tip:'지나가는 별먼지를 모읍니다'},
  dock:{name:'먼 길 나루', cost:{hull:80,fuel:150,dust:50,sprout:60}, pw:-2, air:-2, max:1, tip:'더 먼 곳으로 떠날 배가 닿을 자리'},
  hangar:{name:'작은 배 나루', era:9, cost:{hull:80,fuel:120,chip:80,helium:20}, pw:-2, max:1, tip:'작은 배를 몰고 생명줄보다 훨씬 멀리 나갑니다. 혜성 조각에서 얼음을, 떠도는 옛 배에서 선체판을 얻습니다'},
  airlock:{name:'바깥문 모듈', cost:{hull:30,rubber:60,glass:40}, pw:-1, air:-1, max:1, tip:'생명줄을 매고 정거장 밖으로 나갑니다. 떠도는 돌덩이에서 별먼지와 철광석을, 길 잃은 인공위성에서 반도체를 얻습니다'},
  cargo:{name:'화물 나루', era:9, cost:{hull:60,fuel:100,chip:60}, pw:-2, max:2, tip:'화물선이 곳곳을 오가며, 연구소를 세운 곳의 것을 조금씩 실어 옵니다. 바다의 다시마와 구슬돌, 달흙과 얼음, 붉은 흙과 마른 얼음'},
  gemlamp:{name:'노을 수정 등대', era:10, cost:{hull:30,firegem:20,glass:60}, pw:-1, auto:{sec:10,out:{dust:1}}, tip:'화성의 노을 수정 빛이 별먼지를 끌어모읍니다'},
  mirror:{name:'달빛 거울', era:9, cost:{hull:30,regolith:60,helium:15}, pw:5, tip:'달흙으로 빚은 거울이 햇빛을 모아 전기 5를 만듭니다'},
  pond:{name:'물 정원 모듈', era:8, cost:{hull:30,kelp:60,gpearl:10}, pw:-1, air:4, tip:'바다에서 온 다시마가 공기 4를 만듭니다. 정거장을 더 크게 이을 수 있습니다'},
};
const SEAMOD = {
  core:{name:'물속 중심 돔', pw:2, air:2, tip:'잠수정이 닿는 첫 돔. 물 위로 올라가는 문이 있습니다'},
  tide:{name:'물살 물레', cost:{hull:20,alloy:40,coldwire:30}, pw:4, auto:{sec:6,out:{cell:2}}, tip:'바다 밑 물살로 전기 4를 만들고 전지가 찹니다'},
  glow:{name:'빛버섯 돔', era:8, cost:{glowcap:40,hull:10,glass:40}, pw:3, max:2, tip:'땅속 옛 도시의 빛버섯이 스스로 빛나 전기 3을 만듭니다'},
  kelp:{name:'다시마 숲 돔', cost:{hull:25,glass:100,sprout:15}, pw:-1, air:3, racks:RACKS, tip:'선반 넷에 다시마를 기르고, 공기 3을 만듭니다'},
  hab:{name:'물속 집', cost:{hull:30,cloth:80,glass:80}, pw:-1, air:-2, tip:'돔 밖에서 숨을 40초 더 참습니다'},
  lamp:{name:'별먼지 등대', cost:{hull:20,dust:30,glass:60}, pw:-1, tip:'별먼지 빛이 어두운 바다 밑을 더 멀리 밝힙니다'},
  lab:{name:'깊은 바다 연구소', cost:{hull:60,chip:100,nodule:40,gpearl:20}, pw:-2, air:-2, max:1, tip:'바다 밑에서 찾은 것을 땅과 하늘에서 쓸 수 있게 합니다'},
  coral:{name:'붉은 산호 돔', era:10, cost:{hull:30,redsoil:60,firegem:10}, pw:-1, air:5, tip:'화성의 붉은 흙을 거름 삼아 산호가 자라며 공기 5를 만듭니다'},
  icewell:{name:'얼음 샘 돔', era:9, cost:{hull:30,ice:40,glass:60}, pw:-1, air:5, tip:'달에서 온 얼음이 녹으며 공기 5를 만듭니다. 바닷속 도시를 더 크게 이을 수 있습니다'},
};
const MOONMOD = {
  core:{name:'달 중심 돔', pw:2, air:2, tip:'달배가 내려앉은 첫 돔. 땅으로 돌아가는 문이 있습니다'},
  panel:{name:'달 태양판', cost:{hull:20,glass:80,chip:40}, pw:4, auto:{sec:6,out:{cell:2}}, tip:'긴 낮 동안 전기 4를 만들고 전지가 찹니다'},
  airdome:{name:'다시마 공기 돔', cost:{hull:25,kelp:60,glass:80}, pw:-1, air:4, tip:'바다에서 온 다시마가 공기 4를 만듭니다'},
  spring:{name:'도약 훈련장', cost:{hull:30,rubber:100,steel:80}, pw:-1, air:-1, max:2, tip:'달에서 더 높이 뜁니다. 높은 바위 위의 얼음에 닿을 수 있어요'},
  beacon:{name:'신호탑', cost:{hull:20,gpearl:15,chip:40}, pw:-1, tip:'빛진주 신호가 닿는 데까지 더 멀리 나갈 수 있습니다'},
  garden:{name:'달 정원 돔', cost:{hull:25,ice:40,sprout:30,wood:200}, pw:0, air:3, max:4, tip:'얼음을 녹인 물과 별새싹으로 숲을 가꿉니다. 정원이 늘수록 기지 둘레의 잿빛 땅이 푸르게 번집니다'},
  lake:{name:'달 호수 돔', cost:{hull:30,ice:80,glass:100,fish:40}, pw:0, air:2, max:1, tip:'얼음을 녹여 호수를 만들고 땅에서 데려온 물고기를 풉니다. 둘레가 더 푸르러집니다'},
  brick:{name:'붉은 벽돌 집', era:10, cost:{hull:20,redsoil:80,ice:20}, pw:0, air:-1, max:2, tip:'화성 흙으로 구운 벽돌로 달에 사람 사는 집을 짓습니다'},
  kiln:{name:'달흙 가마', cost:{hull:40,regolith:60,coal:100}, pw:-2, auto:{sec:20,out:{hull:1}}, tip:'달흙을 구워 선체판을 만듭니다'},
  lab:{name:'달 연구소', cost:{hull:60,chip:100,ice:30,helium:20}, pw:-2, air:-2, max:1, tip:'달에서 찾은 것을 땅과 하늘, 바다에서 쓸 수 있게 합니다'},
};
const MARSMOD = {
  core:{name:'화성 중심 돔', pw:2, air:2, tip:'붉은별 배가 내려앉은 첫 돔. 땅으로 돌아가는 문이 있습니다'},
  kite:{name:'바람수정 연', era:9, cost:{windgem:40,cloudsilk:30,hull:10}, pw:3, max:2, tip:'하늘섬의 바람수정을 단 연이 높은 바람을 잡아 전기 3을 만듭니다'},
  wind:{name:'모래바람 물레', cost:{hull:20,steel:100,chip:40}, pw:4, auto:{sec:6,out:{cell:2}}, tip:'붉은 모래바람으로 전기 4를 만들고 전지가 찹니다'},
  moss:{name:'이끼 돔', cost:{hull:25,kelp:60,ice:40}, pw:-1, air:4, tip:'다시마와 달 얼음으로 이끼를 길러 공기 4를 만듭니다. 둘레의 붉은 땅이 푸르게 번집니다'},
  garage:{name:'수레 차고', cost:{hull:30,rubber:100,helium:20}, pw:-1, max:2, tip:'화성 수레가 더 빨라집니다. 너른 벌판을 금방 오갑니다'},
  tower:{name:'노을 등대', cost:{hull:20,gpearl:15,chip:40}, pw:-1, tip:'빛진주 불빛이 닿는 데까지 더 멀리 나갈 수 있습니다'},
  orchard:{name:'화성 과수원 돔', cost:{hull:25,ice:40,sprout:30,redsoil:60}, pw:0, air:3, max:4, tip:'붉은 흙에 별새싹을 심어 과수원을 가꿉니다. 둘레가 더 푸르러집니다'},
  lab:{name:'화성 연구소', cost:{hull:60,chip:100,dryice:30,firegem:20}, pw:-2, air:-2, max:1, tip:'화성에서 찾은 것을 땅과 하늘, 바다, 달에서 쓸 수 있게 합니다'},
  hut:{name:'화성 움막', cost:{wood:300,fiber:200,redsoil:150,firegem:20}, pw:0, air:-1, max:1, tip:'맨 처음 그 움막처럼, 나무와 풀줄기를 엮고 붉은 흙을 발라 지은 작은 집. 안에 불을 켭니다'},
};
// ---- 땅속 옛 도시: 섬의 옛사람의 자취를 모으면 갱도 깊은 곳의 옛 문이 열린다. 시대 순서에 들지 않는 곁가지라, 끝을 본 기록에서도 그대로 간다 ----
// pw는 불빛, air는 맑은 물. poi는 그만큼 자취를 찾아야 되살릴 수 있다. 방을 되살릴수록 도시에 등불이 켜진다
const OLDPOI=12;
const OLDMOD = {
  core:{name:'문간 굴', pw:2, air:2, tip:'옛사람이 손으로 파낸 흙굴. 땅 위로 올라가는 문이 있습니다'},
  lampr:{name:'등불 방', cost:{oldstone:20,coal:30,plank:20}, pw:4, auto:{sec:12,out:{ember:1}}, tip:'벽감마다 불씨돌 등을 켭니다. 불빛 4를 만들고 불씨돌이 조금씩 모입니다'},
  well:{name:'옛 우물', cost:{oldstone:25,brick:40}, pw:-1, air:4, tip:'막힌 물길을 틔워 맑은 물 4를 만듭니다'},
  stair:{name:'굽은 돌계단', cost:{oldstone:40,ironbar:20,ember:10}, pw:-1, max:3, tip:'끊긴 계단을 이어 더 깊은 층까지 내려갑니다'},
  house:{name:'되살린 돌집', cost:{oldstone:30,plank:30,glowcap:10}, pw:-1, air:-1, max:6, auto:{sec:60,out:{bread:2}}, tip:'무너진 집을 고쳐 다시 사람이 삽니다. 창마다 불이 켜지고, 빵을 조금씩 나눠 줍니다'},
  mural:{name:'벽화 방', poi:18, cost:{oldstone:40,ember:20,glowcap:20}, pw:-1, max:1, tip:'벽화의 먼지를 털어 냅니다. 옛사람은 큰 가뭄을 피해 땅속으로 내려와 물길을 따라 도시를 지었습니다'},
  craft:{name:'장인 거리', poi:24, cost:{oldstone:60,steel:30,ember:30}, pw:-2, air:-1, max:1, auto:{sec:90,out:{relic:1}}, tip:'절벽에 매달린 집과 다리, 김 나는 관과 초록 등불의 시장. 장인들이 옛 조각을 찾아 줍니다'},
  archive:{name:'기록의 방', poi:32, cost:{oldstone:80,glass:40,glowcap:40}, pw:-1, max:1, tip:'돌판을 읽습니다. 물이 마르자 옛사람은 별을 읽는 법을 배웠고, 더 높은 곳을 꿈꾸었습니다'},
  temple:{name:'폭포 신전', poi:40, cost:{oldstone:120,ember:60,glowcap:40,crystal:40}, pw:-2, air:-2, max:1, tip:'가장 깊은 곳, 폭포 아래 신전에 불을 밝힙니다. 마지막 돌판에는 구름 위로 떠난 길이 새겨져 있습니다'},
  sprig:{name:'별새싹 뜰', cost:{oldstone:30,sprout:30,glass:40}, pw:-1, air:5, max:2, tip:'정거장에서 온 별새싹이 불씨돌 빛만으로 자라 맑은 물 5를 만듭니다'},
};
const oldS=(a,b,v)=>{ v=Math.max(0,Math.min(1,(v-a)/(b-a))); return v*v*(3-2*v); }, oldH=r=>-3*(oldS(43,46,r)+oldS(56,59,r)+oldS(69,72,r))-1.8*oldS(84,88,r); // 가운데 마당에서 물가까지 층층이 내려가는 땅
const OLDNODE=(()=>{ const o=[]; let sd=20270106; const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let i=0;i<40;i++){ const ring=Math.floor(i/10), a=i%10/10*Math.PI*2+ring*.6+rnd()*.4, d=38+ring*13+rnd()*6, k=i%10===9?'chest':i%3===1?'vein':i%3===2?'caps':'rubble'; { const x=+(Math.cos(a)*d).toFixed(1), z=+(Math.sin(a)*d).toFixed(1); o.push({x, z, k, ring, h:+oldH(Math.hypot(x,z)).toFixed(2)}); } } return o; })();
const OLDPICK={rubble:{name:'무너진 돌더미',out:{oldstone:8},cd:100}, vein:{name:'불씨돌 맥',out:{ember:4},cd:150}, caps:{name:'빛버섯 밭',out:{glowcap:4},cd:140}, chest:{name:'옛 궤',out:{relic:1,ember:3},cd:600}};
// ---- 하늘섬: 땅속 사람들이 올라간 구름 위. 섬마다 높이가 다르고, 오름바람을 타고 날아 건넌다. 떨어져도 바람이 섬으로 데려다준다 ----
const SKYISLE=[{x:0,z:0,r:47,h:0},{x:0,z:-84,r:22,h:7},{x:82,z:26,r:27,h:12},{x:-78,z:34,r:21,h:-10},{x:34,z:-136,r:27,h:24}];
const SKYWIND=[{x:41,z:13,top:27},{x:-62,z:27,top:15},{x:9,z:-101,top:41},{x:-40,z:17,top:7}], SKYVOID=-99;
const skyH=(x,z)=>{ for(const I of SKYISLE){ const d=Math.hypot(x-I.x,z-I.z); if(d<I.r) return I.h; } if(Math.abs(x)<3.2&&z<-45&&z>-64) return 7*oldS(-46,-62,z); return SKYVOID; }; // 북쪽 돌다리는 걸어서 오른다
const SKYMOD = {
  core:{name:'덩굴 나루', pw:2, air:2},
  mill:{name:'바람개비 탑', cost:{cloudsilk:20,plank:30,ironbar:15}, pw:4, auto:{sec:14,out:{windgem:1}}, tip:'높은 바람으로 바람 힘 4를 만들고, 날개 끝에 바람수정이 조금씩 맺힙니다'},
  dew:{name:'이슬 그물', cost:{cloudsilk:25,cloth:20}, pw:-1, air:4, tip:'구름을 걸러 이슬 4를 모읍니다'},
  sail:{name:'바람 돛대', cost:{cloudsilk:40,windgem:15,plank:40}, pw:-1, max:3, tip:'돛을 올려 바람길을 엽니다. 더 먼 섬까지 날아갈 수 있습니다'},
  cfarm:{name:'구름 밭', cost:{cloudsilk:20,skyseed:10,oldstone:20}, pw:-1, air:-1, racks:RACKS, max:4, tip:'이랑 넷에 구름솜을 기릅니다. 철이 없어 늘 자랍니다'},
  nest:{name:'바람 둥지 집', cost:{cloudsilk:30,plank:30,skyseed:10}, pw:-1, air:-1, max:6, auto:{sec:60,out:{cloth:1}}, tip:'하늘 사람이 돌아와 삽니다. 구름솜으로 짠 천을 조금씩 나눠 줍니다'},
  loom:{name:'구름 베틀', cost:{cloudsilk:60,windgem:30,ember:20}, pw:-2, max:1, auto:{sec:45,out:{cloth:3}}, tip:'땅속 불씨돌로 덥힌 베틀이 구름솜을 천으로 짭니다'},
  star:{name:'별 읽는 뜰', poi:36, cost:{oldstone:60,windgem:40,glass:40}, pw:-1, max:1, tip:'옛사람이 별을 읽던 돌판을 다시 세웁니다. 그들은 가뭄을 피해 땅속으로, 물이 마르자 별을 따라 하늘로 올랐습니다'},
  castle:{name:'하늘 성', poi:44, cost:{oldstone:120,cloudsilk:120,windgem:80,skyseed:60,crystal:40}, pw:-3, air:-2, max:1, tip:'가장 높은 섬에 성을 다시 세웁니다. 떠났던 사람들이 돌아오고, 하늘과 땅속과 땅 위가 다시 한 길로 이어집니다'},
};
const SKYNODE=(()=>{ const o=[], put=(I,a,d,k)=>{ const x=+(I.x+Math.cos(a)*d).toFixed(1), z=+(I.z+Math.sin(a)*d).toFixed(1); o.push({x,z,k,ring:SKYISLE.indexOf(I),h:+skyH(x,z).toFixed(2)}); }, K=['tuft','gem','pod'];
  [0,1.2,1.9,2.6,3.5,5.3].forEach((a,i)=>put(SKYISLE[0],a,42,K[i%3])); for(let i=0;i<9;i++) put(SKYISLE[1],i/9*6.283+.3,i%2?16:9,i===8?'chest':K[(i+1)%3]); for(let i=0;i<10;i++) put(SKYISLE[2],i/10*6.283+.5,i%2?20:11,i===9?'chest':i%3===2?'gem':'tuft');
  for(let i=0;i<8;i++) put(SKYISLE[3],i/8*6.283+.2,i%2?15:8,i===7?'chest':i%2?'pod':'gem'); for(let i=0;i<7;i++) put(SKYISLE[4],i/7*6.283+.9,i%2?20:12,i===6?'chest':K[i%3]); return o; })();
const SKYPICK={tuft:{name:'구름솜 뭉치',out:{cloudsilk:6},cd:100}, gem:{name:'바람수정',out:{windgem:4},cd:150}, pod:{name:'하늘씨앗 꼬투리',out:{skyseed:4},cd:140}, chest:{name:'하늘 사람의 궤',out:{relic:2,windgem:3},cd:600}};
const skyDone=G=>!!G.aer&&mods(G,'castle','aer')>0;
const poiN=G=>Object.keys(G.poi||{}).length, oldLit=G=>G.old?mods(G,0,'old')-1:0, oldDone=G=>!!G.old&&mods(G,'temple','old')>0;
// 곳마다 다른 것: st 그 곳에 있다는 표시, site 오가는 거점, trip 갈 때 드는 것, crop 선반에 이것만 기른다, bonus 거둘 때 덤
const PL = {
  orb:{MOD, flag:'up', site:'pad', trip:TRIP, bonus:'sprout', harv:'oharv', trips:'trip', go:'launch', fast:1.3, none:'먼저 로켓을 쏘아 올리세요', pw:'전기가 모자라요. 태양 날개를 먼저 이으세요', air:'공기가 모자라요. 수경 재배칸이나 물 정원을 먼저 이으세요', fare:'올라가려면 로켓 연료'},
  moon:{MOD:MOONMOD, flag:'lu', site:'moon', trip:{fuel:20}, trips:'mtrip', go:'moonshot', fast:1, none:'먼저 달배를 지어 달에 가세요', pw:'전기가 모자라요. 달 태양판을 먼저 이으세요', air:'공기가 모자라요. 다시마 공기 돔을 먼저 이으세요', fare:'달에 가려면 로켓 연료'},
  mars:{MOD:MARSMOD, flag:'ma', site:'mars', trip:{fuel:30,helium:10}, trips:'rtrip', go:'marsshot', fast:1, none:'먼저 붉은별 배를 지어 화성에 가세요', pw:'전기가 모자라요. 모래바람 물레를 먼저 이으세요', air:'공기가 모자라요. 이끼 돔을 먼저 이으세요', fare:'화성에 가려면 로켓 연료'},
  old:{MOD:OLDMOD, flag:'ug', site:'cave', trip:{wood:10}, trips:'utrip', go:'descend', fast:1, none:'먼저 갱도 깊은 곳의 옛 문을 열고 내려가세요', pw:'불빛이 모자라요. 등불 방을 먼저 되살리세요', air:'맑은 물이 모자라요. 옛 우물을 먼저 되살리세요', fare:'내려가려면 횃불로 쓸 나무'},
  aer:{MOD:SKYMOD, flag:'sk', site:'cave', trip:{fiber:10}, crop:{name:'구름솜',sec:90,out:4,res:'cloudsilk'}, harv:'kharv', trips:'ktrip', go:'ascend', fast:1, none:'먼저 땅속 폭포 신전을 밝히고, 갱도 곁에 돋은 하늘 덩굴을 타고 오르세요', pw:'바람 힘이 모자라요. 바람개비 탑을 먼저 세우세요', air:'이슬이 모자라요. 이슬 그물을 먼저 세우세요', fare:'오르려면 밧줄로 쓸 풀줄기'},
  sea:{MOD:SEAMOD, flag:'dn', site:'sub', trip:{cell:20}, crop:{name:'다시마',sec:70,out:5,res:'kelp'}, harv:'sharv', trips:'strip', go:'dive', fast:1, none:'먼저 잠수정을 지어 내려가세요', pw:'전기가 모자라요. 물살 물레를 먼저 이으세요', air:'공기가 모자라요. 다시마 숲 돔을 먼저 이으세요', fare:'내려가려면 전지'},
};
const here=G=>G.up&&G.orb?'orb':G.dn&&G.sea?'sea':G.lu&&G.moon?'moon':G.ma&&G.mars?'mars':G.ug&&G.old?'old':G.sk&&G.aer?'aer':null;
const mods=(G,k,p='orb')=>G[p]?Object.values(G[p].m).filter(m=>!k||m===k).length:0;
const orbSum=(G,f,p='orb')=>G[p]?Object.values(G[p].m).reduce((n,m)=>n+(PL[p].MOD[m][f]||0),0):0; // 남은 전기나 공기
const orbNear=c=>[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[c%OW+a,Math.floor(c/OW)+b]).filter(([x,y])=>x>=0&&y>=0&&x<OW&&y<OH).map(([x,y])=>y*OW+x);
const orbPorts=(G,p='orb')=>G[p]?[...Array(OW*OH).keys()].filter(c=>!G[p].m[c]&&orbNear(c).some(n=>G[p].m[n])):[];
function orbLock(G,c,k,p='orb'){ const P=PL[p],M=P.MOD[k]; if(!G[p]) return P.none; if(!M||!M.cost) return '이을 수 없는 모듈이에요'; if((M.era||0)>G.era) return ERAS[M.era].name+'에 열려요'; if(M.poi&&poiN(G)<M.poi) return `섬에서 옛사람의 자취를 ${M.poi}곳 찾아야 해요 (지금 ${poiN(G)}곳)`; if(G[p].m[c]||!orbPorts(G,p).includes(c)) return '이미 있는 모듈과 맞닿은 자리에만 이을 수 있어요';
  if(M.max&&mods(G,k,p)>=M.max) return '더 이을 수 없어요'; if(M.pw<0&&orbSum(G,'pw',p)+M.pw<0) return P.pw; if(M.air<0&&orbSum(G,'air',p)+M.air<0) return P.air;
  const q=lack(G,M.cost); return q.length?lackMsg(G,q):null; }
function orbBuild(G,c,k,p='orb'){ const l=orbLock(G,c,k,p); if(l) return l; pay(G,PL[p].MOD[k].cost); G[p].m[c]=k; inc(G,p==='orb'?'mod':p==='sea'?'smod':p==='moon'?'mmod':p==='old'?'umod':p==='aer'?'kmod':'rmod'); G.ev.push({orb:k,p}); return null; }
// 선반 번호는 칸*RACKS+자리. 철도 땅의 힘도 타지 않고 한결같이 자란다
const rackOk=(G,i,p='orb')=>!!G[p]&&PL[p].MOD[G[p].m[Math.floor(i/RACKS)]||'core'].racks>i%RACKS;
function orbPlant(G,i,c=G.crop,p='orb'){ const P=PL[p]; if(!rackOk(G,i,p)) return '선반이 아니에요'; if(G[p].r[i]) return '이미 자라고 있어요'; if(P.crop){ G[p].r[i]={c:P.crop.res,g:0}; return null; }
  const C=CROPS[c], l=cropLock(G,c); if(l) return l; const cost=C.wild?{[c]:1}:{seed:1,...C.cost}, k=lack(G,cost); if(k.length) return lackMsg(G,k); pay(G,cost); G[p].r[i]={c,g:0}; return null; }
function orbHarvest(G,i,p='orb'){ const P=PL[p], r=G[p]&&G[p].r[i]; if(!r) return '거둘 것이 없어요'; if(r.g<1) return '아직 덜 자랐어요'; delete G[p].r[i]; inc(G,P.harv);
  if(P.crop){ gain(G,P.crop.res,P.crop.out,'ui'); return null; } const C=CROPS[r.c];
  gain(G,r.c,Math.max(1,Math.round(C.out*1.5)),'ui'); gain(G,P.bonus,1,'ui'); if(!C.wild) gain(G,'seed',1); inc(G,'harvest'); inc(G,'h_'+r.c); return null; }
// 거점을 끝까지 지으면 떠난다. 그 뒤로는 거점과 그 곳의 가운데 칸 사이를 오간다 (갈 때만 값이 든다)
function depart(G,p){ const P=PL[p]; if(p==='aer'){ if(!oldDone(G)) return '땅속 옛 도시의 폭포 신전을 먼저 밝혀야 해요. 마지막 돌판이 하늘로 가는 길을 알려 줍니다'; } else if(p==='old'){ if(!(G.site.cave>0)) return '먼저 하늘지붕 갱도를 세워야 해요'; if(poiN(G)<OLDPOI) return `옛 문이 꿈쩍도 하지 않아요. 섬에서 옛사람의 자취를 ${OLDPOI}곳 찾으면 열려요 (지금 ${poiN(G)}곳)`; } else if((G.site[P.site]||0)<SITE[P.site].cost.length) return p==='orb'?'로켓을 끝까지 조립해야 해요':p==='sea'?'잠수정을 끝까지 지어야 해요':p==='mars'?'붉은별 배를 끝까지 지어야 해요':'달배를 끝까지 지어야 해요'; if(p==='mars'&&!G.moon) return '먼저 달에 다녀와야 해요. 붉은별 배는 달을 거쳐 갑니다'; if(p==='moon'&&!mods(G,'dock')) return '정거장에 먼 길 나루를 먼저 이어야 해요. 달배는 그 나루를 거쳐 갑니다'; if(G[p]) return null; if(here(G)) return '먼저 땅으로 돌아가야 해요';
  G[p]={m:{[OCORE]:'core'},r:{}}; if(p!=='orb') G[p].n={}; if(p==='sea') G.sea.o2=seaAirMax(G); G[P.flag]=true; inc(G,P.go); G.ev.push({[P.go]:1}); return null; }
const launch=G=>depart(G,'orb');
function shuttle(G,on,p='orb'){ const P=PL[p]; if(!G[p]) return depart(G,p); if(!!G[P.flag]===!!on) return null; if(on){ if(here(G)) return '먼저 땅으로 돌아가야 해요'; const T=tripCost(G,p),q=lack(G,T),k=Object.keys(P.trip)[0]; if(q.length) return lackMsg(G,q)+'. '+P.fare+' '+P.trip[k]+'개가 들어요'; pay(G,T); if(p==='sea') G.sea.o2=seaAirMax(G); }
  G[P.flag]=!!on; inc(G,P.trips); G.ev.push({shuttle:!!on,p}); return null; }
// 우주 유영: 바깥문 모듈을 이으면 생명줄 길이만큼 정거장 밖으로 나가, 떠도는 돌덩이와 길 잃은 인공위성을 찾는다
const ORBNODE=(()=>{ const o=[]; let sd=20270105; const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let i=0;i<12;i++){ const a=i/12*Math.PI*2+rnd()*.3, r=36+rnd()*18; o.push({x:+(Math.cos(a)*r).toFixed(1), z:+(Math.sin(a)*r*.8).toFixed(1), k:i%6===5?'sat':'rock'}); }
  for(let i=0;i<10;i++){ const a=i/10*Math.PI*2+rnd()*.4, r=78+rnd()*58; o.push({x:+(Math.cos(a)*r).toFixed(1), z:+(Math.sin(a)*r*.85).toFixed(1), k:i%2?'hulk':'comet', far:1}); } return o; })();
const ORBPICK={rock:{name:'떠도는 돌덩이',out:{dust:4,iron:6},cd:240}, sat:{name:'길 잃은 인공위성',out:{chip:6,relic:1},cd:900}, comet:{name:'혜성 조각',out:{ice:4,dust:6},cd:420}, hulk:{name:'떠도는 옛 배',out:{hull:5,chip:4},cd:700}}, ORBREACH=58;
const orbOut=G=>mods(G,'airlock')+mods(G,'hangar')>0, orbReach=G=>mods(G,'hangar')?150:ORBREACH, tripCost=(G,p)=>p==='orb'&&(G.site.lift||0)>=SITE.lift.cost.length?{}:PL[p].trip, orbReady=(G,i)=>!!G.orb&&!((G.orb.n||{})[i]>G.t);
function orbNodeLock(G,i){ const n=ORBNODE[i]; if(!G.orb||!n) return '주울 것이 없어요'; if(!orbOut(G)) return '바깥문 모듈을 이어야 정거장 밖으로 나갈 수 있어요'; if(n.far&&!mods(G,'hangar')) return '작은 배 나루를 이어야 닿을 수 있어요'; if(!orbReady(G,i)) return '아직 다시 차지 않았어요'; return null; }
function orbPick(G,i){ const l=orbNodeLock(G,i); if(l) return l; const n=ORBNODE[i],K=ORBPICK[n.k]; for(const k in K.out){ gain(G,k,K.out[k],'ui'); if(k==='dust') inc(G,'dust',K.out[k]); } (G.orb.n=G.orb.n||{})[i]=G.t+K.cd; inc(G,'a_'+n.k); return null; }
// 화물선: 정거장의 화물 나루가 연구소를 세운 곳마다 그곳 것을 조금씩 실어 온다. 오가는 수고를 덜 뿐, 줍는 것보다 훨씬 적다
const CARGO={sea:{kelp:2,nodule:1}, moon:{regolith:2,ice:1}, mars:{redsoil:2,dryice:1}}, CARGOSEC=40;
function cargoTick(G,dt){ const n=mods(G,'cargo'); if(!n) return; G.cg=(G.cg||0)+dt*n; while(G.cg>=CARGOSEC){ G.cg-=CARGOSEC; for(const p in CARGO) if(G[p]&&mods(G,'lab',p)){ for(const k in CARGO[p]) gain(G,k,CARGO[p][k]); inc(G,'cargo'); } } }
function orbTick(G,dt,p='orb'){ const O=G[p],P=PL[p]; for(const i in O.r){ const r=O.r[i]; if(r.g<1) r.g=Math.min(1,r.g+dt/(P.crop?P.crop.sec:CROPS[r.c].sec)*P.fast); }
  O.acc=O.acc||{}; for(const c in O.m){ const A=P.MOD[O.m[c]].auto; if(!A) continue; O.acc[c]=(O.acc[c]||0)+dt; while(O.acc[c]>=A.sec){ O.acc[c]-=A.sec; for(const k in A.out){ gain(G,k,A.out[k]); if(k==='dust') inc(G,'dust',A.out[k]); } } } }
// ---- 바다 밑: 돔 밖으로 헤엄쳐 나가 줍는다. 숨이 다하면 가운데 돔으로 돌아온다. 등대를 이을수록 먼 곳까지 보인다 ----
// 주울 것은 자리와 종류가 정해져 있고(번호로 저장), 주운 자리는 시간이 지나면 다시 찬다
const SEANODE=(()=>{ const o=[]; let sd=20270102; const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let i=0;i<40;i++){ const ring=Math.floor(i/10), a=i%10/10*Math.PI*2+ring*.7+rnd()*.4, d=36+ring*13+rnd()*8; o.push({x:+(Math.cos(a)*d).toFixed(1), z:+(Math.sin(a)*d).toFixed(1), k:i%10===9?'wreck':i%3===1?'clam':'nodule', ring}); } return o; })();
const SEAPICK={nodule:{name:'검은 구슬돌',out:{nodule:6},cd:100}, clam:{name:'빛나는 큰 조개',out:{gpearl:3},cd:160}, wreck:{name:'가라앉은 배',out:{relic:2,gpearl:3},cd:600}};
const seaAirMax=G=>45+40*mods(G,'hab','sea'), seaReach=G=>46+13*mods(G,'lamp','sea');
const seaReady=(G,i)=>!!G.sea&&!(G.sea.n[i]>G.t);
function seaLock(G,i){ const n=SEANODE[i]; if(!G.sea||!n) return '주울 것이 없어요'; if(Math.hypot(n.x,n.z)>seaReach(G)) return '너무 어두워요. 별먼지 등대를 이으면 더 멀리 보여요'; if(!seaReady(G,i)) return '아직 다시 차지 않았어요'; return null; }
function seaPick(G,i){ const l=seaLock(G,i); if(l) return l; const n=SEANODE[i],K=SEAPICK[n.k]; for(const k in K.out) gain(G,k,K.out[k],'ui'); G.sea.n[i]=G.t+K.cd; inc(G,'s_'+n.k); return null; }
// 돔 밖에 있으면 숨이 줄고 안에서는 금세 찬다. 숨이 다하면 true (화면이 가운데 돔으로 데려다 놓는다)
function seaAir(G,out,dt){ const O=G.sea; if(!O) return false; const m=seaAirMax(G); if(!out){ O.o2=Math.min(m,(O.o2||0)+dt*30); return false; } O.o2=Math.max(0,(O.o2??m)-dt); if(O.o2>0) return false; O.o2=m; inc(G,'gasp'); G.ev.push({gasp:1}); return true; }
// ---- 달: 무게가 여섯에 하나라 높이 뛴다. 달흙 더미와 가스 샘은 바닥에, 얼음은 높은 바위 위 그늘에 있다 ----
const MOONNODE=(()=>{ const o=[]; let sd=20270103; const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let i=0;i<40;i++){ const ring=Math.floor(i/10), a=i%10/10*Math.PI*2+ring*.55+rnd()*.4, d=36+ring*13+rnd()*8, k=i%10===9?'probe':i%3===1?'ice':i%3===2?'vent':'heap'; o.push({x:+(Math.cos(a)*d).toFixed(1), z:+(Math.sin(a)*d).toFixed(1), k, ring, h:k==='ice'?[2.4,2.4,4.2,6][ring]:0}); } return o; })();
const MOONPICK={heap:{name:'달흙 더미',out:{regolith:8},cd:100}, ice:{name:'그늘 얼음',out:{ice:4},cd:160}, vent:{name:'달빛 가스 샘',out:{helium:4},cd:140}, probe:{name:'옛 탐사선',out:{relic:2,helium:3},cd:600}};
const moonGreen=G=>G.moon?mods(G,'garden','moon')+2*mods(G,'lake','moon'):0, moonJump=G=>3+1.8*Math.min(2,mods(G,'spring','moon')), moonReach=G=>46+13*mods(G,'beacon','moon');
const moonReady=(G,i)=>!!G.moon&&!(G.moon.n[i]>G.t);
function moonLock(G,i){ const n=MOONNODE[i]; if(!G.moon||!n) return '주울 것이 없어요'; if(Math.hypot(n.x,n.z)>moonReach(G)) return '신호가 닿지 않아요. 신호탑을 이으면 더 멀리 나갑니다'; if(n.h>moonJump(G)) return '바위가 너무 높아요. 도약 훈련장을 이으면 더 높이 뜁니다'; if(!moonReady(G,i)) return '아직 다시 차지 않았어요'; return null; }
// ---- 화성: 너른 붉은 벌판을 수레로 달린다. 멀리 갈수록 노을 수정이 많다 ----
const MARSNODE=(()=>{ const o=[]; let sd=20270104; const rnd=()=>(sd=sd*16807%2147483647)/2147483647;
  for(let i=0;i<40;i++){ const ring=Math.floor(i/10), a=i%10/10*Math.PI*2+ring*.55+rnd()*.4, d=48+ring*25+rnd()*14, k=i%10===9?'probe':i%3===1?'frost':i%3===2?'gem':'dune'; o.push({x:+(Math.cos(a)*d).toFixed(1), z:+(Math.sin(a)*d).toFixed(1), k, ring, h:0}); } return o; })();
const MARSPICK={dune:{name:'붉은 흙 언덕',out:{redsoil:8},cd:100}, frost:{name:'마른 얼음',out:{dryice:4},cd:150}, gem:{name:'노을 수정',out:{firegem:4},cd:150}, probe:{name:'멈춘 옛 수레',out:{relic:2,firegem:3},cd:600}};
const LANDS={moon:{N:MOONNODE,K:MOONPICK,pre:'m_'}, mars:{N:MARSNODE,K:MARSPICK,pre:'r_'}, old:{N:OLDNODE,K:OLDPICK,pre:'u_'}, aer:{N:SKYNODE,K:SKYPICK,pre:'k_'}};
const marsSpeed=G=>6.5+2.5*Math.min(2,mods(G,'garage','mars'));
const landReach=(G,p)=>p==='aer'?60+36*mods(G,'sail','aer'):p==='old'?46+13*mods(G,'stair','old'):p==='mars'?70+35*mods(G,'tower','mars'):moonReach(G), landGreen=(G,p)=>p==='aer'?(G.aer?mods(G,0,'aer')-1:0):p==='old'?oldLit(G):p==='mars'?(G.mars?mods(G,'moss','mars')+mods(G,'orchard','mars'):0):moonGreen(G);
const landReady=(G,i,p)=>!!G[p]&&!(G[p].n[i]>G.t);
function landLock(G,i,p){ if(p==='moon') return moonLock(G,i); const n=LANDS[p].N[i]; if(!G[p]||!n) return '주울 것이 없어요'; if(Math.hypot(n.x,n.z)>landReach(G,p)) return p==='aer'?'바람길이 닿지 않아요. 바람 돛대를 세우면 더 먼 섬까지 갑니다':p==='old'?'계단이 끊겨 더 내려갈 수 없어요. 굽은 돌계단을 이으면 더 깊이 갑니다':'등대 빛이 닿지 않아요. 노을 등대를 이으면 더 멀리 나갑니다'; if(!landReady(G,i,p)) return '아직 다시 차지 않았어요'; return null; }
function landPick(G,i,p){ if(p==='moon') return moonPick(G,i); const l=landLock(G,i,p); if(l) return l; const L=LANDS[p],n=L.N[i],K=L.K[n.k]; for(const k in K.out) gain(G,k,K.out[k],'ui'); G[p].n[i]=G.t+K.cd; inc(G,L.pre+n.k); return null; }
function moonPick(G,i){ const l=moonLock(G,i); if(l) return l; const n=MOONNODE[i],K=MOONPICK[n.k]; for(const k in K.out) gain(G,k,K.out[k],'ui'); G.moon.n[i]=G.t+K.cd; inc(G,'m_'+n.k); return null; }
function growth(G,i){ // 둘레 건물이 밭에 주는 힘
  let grow=(G.perk.green?1.2:1)*(G.boost>G.t?1.5:1)*(G.wx==='rain'?1.35:1), winter=0, soil=0; const base=grow; let near1=1; // winter: 제철이 아닐 때 자라는 빠르기 (0이면 멈춤)
  for(const n of near(i)){ const a=G.tiles[n]&&BUILD[G.tiles[n].b].aura; if(a){ near1=Math.max(near1,1+(a.grow||0)); winter=Math.max(winter,a.winter||0); soil=Math.max(soil,a.soil||0); } }
  return {grow:base*near1,winter,soil};
}
function grows(G,i){ const t=G.tiles[i]; return CROPS[t.crop].seasons.includes(season(G))||growth(G,i).winter>0; }

function tick(G,dt){
  const was=season(G); G.t+=dt; const s=season(G), cold=s===3;
  if(s!==was) say(G,['봄이 왔어요. 짐승이 새끼를 치고 씨 뿌리기 좋은 때예요','여름이에요. 모든 작물이 자라요','가을이에요. 겨울이 오기 전에 거두세요','겨울이에요. 밭이 멈추고 열매도 열리지 않아요. 짚 온상 곁의 밭은 천천히 자라요'][s],'season');
  G.en=Math.min(maxEn(G),G.en+dt*(G.perk.sleep?1.4:1)*(1.5+.25*G.era)*(G.up?(mods(G,'hab')?3:1):cold&&!count(G,'fire')&&!G.dn&&!G.lu&&!G.ma&&!G.ug&&!G.sk?.4:1)); if(G.old) orbTick(G,dt,'old'); if(G.aer) orbTick(G,dt,'aer'); if(G.orb) orbTick(G,dt); if(G.sea) orbTick(G,dt,'sea'); if(G.moon) orbTick(G,dt,'moon'); if(G.mars) orbTick(G,dt,'mars'); if(G.orb) cargoTick(G,dt);
  for(const k in VEIN){ const V=G.vein[k]; if(V.r.length<VEIN_MAX&&G.t>=V.t){ sprout(V,k); V.t=G.t+VEIN[k].cd; } }
  // 자연: 수가 많을수록 빨리 늘다가 땅의 한계에서 멈춘다. 늑대는 사슴을 먹고, 사슴이 없으면 굶는다
  const e=G.eco;
  for(const k in ECO){ const E=ECO[k]; if(!E.r) continue;
    let d=e[k]*E.r*(1-e[k]/E.K)*(cold?E.winter:1)*(k==='tree'&&count(G,'nursery')?2:1)*(hard(G,'scarce')?.5:1)+(cold&&!E.winter?0:.004);
    if(k==='deer') d-=.0035*e.wolf*e.deer;
    e[k]=Math.max(0,Math.min(E.K,e[k]+d*dt));
  }
  e.wolf=Math.max(0,Math.min(ECO.wolf.K,e.wolf+(e.wolf*(.0012*e.deer-.008)+.0012)*dt));
  // 날씨
  if((G.wxT-=dt)<=0){ const p=WXPOOL[s],k=p[Math.floor(Math.random()*p.length)]; if(k!==G.wx){ G.wx=k; G.ev.push({wx:k}); } G.wxT=80+Math.random()*110; }
  // 찾아온 일
  if(G.evt&&G.t>G.evt.until){ const E=EVENT[G.evt.id]; G.evt=null; say(G,E.miss?E.miss(G):'상인이 길을 떠났어요','bad'); }
  if(!G.evt&&!G.won&&G.t>G.evNext){ const L=Object.keys(EVENT).filter(k=>!EVENT[k].fest&&(EVENT[k].era||0)<=G.era&&(k!=='wolves'||count(G,'pen')||has(G,'meat')>5)&&(k!=='sick'||busy(G)>2)); happen(G,L[Math.floor(Math.random()*L.length)]); G.evNext=G.t+260+Math.random()*160; }
  { const key=year(G)*4+s; if(!G.evt&&G.fest!==key&&(year(G)+s)%2===0&&!here(G)&&Object.keys(G.folk).length){ G.fest=key; happen(G,'fest'+s); } }
  // 거점에서 모인 것
  if((G.sacc+=dt)>=60){ G.sacc-=60; for(const k in G.site){ const o=siteOut(G,k); for(const q in o) gain(G,q,o[q]); } for(const k in G.pet){ const o=petOut(G,k); for(const q in o) gain(G,q,o[q]); } }
  if(Math.floor(G.t)!==Math.floor(G.t-dt)){ quests(G).forEach(q=>{ if(!q.done&&!q.give&&q.have>=q.need) finish(G,q.i); }); for(const i in G.took) if(G.took[i]<=G.t) delete G.took[i]; }
  const compost=count(G,'compost')?.25:0;
  G.tiles.forEach((t,i)=>{ if(!t) return;
    if(t.b==='plot'){ const a=growth(G,i);
      t.soil=Math.min(100,t.soil+dt*(compost+a.soil+(t.crop?0:.6)));
      if(t.crop&&t.g<1&&grows(G,i)) t.g=Math.min(1,t.g+dt/CROPS[t.crop].sec*a.grow*(CROPS[t.crop].seasons.includes(s)?1:a.winter)*(.4+.6*t.soil/100));
    } else if(BUILD[t.b].auto){ const A=BUILD[t.b].auto; t.acc+=dt; while(t.acc>=A.sec){ t.acc-=A.sec; for(const k in A.out) gain(G,k,A.out[k]); } }
  });
  if(e.deer>9.5&&!count(G,'scare')&&(G.nib+=dt)>12){ G.nib=0;
    const t=G.tiles.find(t=>t&&t.crop&&t.g>.2&&t.g<1); if(t){ t.g*=.4; say(G,'사슴이 너무 늘어 밭을 뜯어 먹었어요. 허수아비를 세우거나 사냥하세요','bad'); } }
  folkCome(G);
  // 일손: 일하는 사람만큼 먹는다
  let food=Math.max(0,busy(G)-robots(G))*.1*dt+(G.debt||0);
  while(food>0){ const k=EAT.find(k=>has(G,k)>=1+keep(k)&&k!=='lumen'); if(!k) break; G.res[k]--; food-=RES[k][3]; }
  const hungry=food>0; G.debt=hungry?Math.min(food,5):food;
  if(hungry&&!G.hungry) say(G,'먹을 것이 떨어져 일손이 느려졌어요','bad');
  G.hungry=hungry;
  const sp=(1+.3*G.era)*(hungry?.25:1)*(G.perk.team?1.25:1)*(G.boost>G.t?1.5:1)*(G.slow>G.t?.4:1)/9;
  for(const id in G.work) if(G.work[id]){ let a=(G.acc[id]||0)+dt*G.work[id]*sp;
    while(a>=1){ a--; if(JOBS[id]?gather(G,id,'hand'):craft(G,id,1,true)){ a=0; break; } } G.acc[id]=a; }
}
return {josa,place,SKYISLE,SKYWIND,SKYVOID,skyH,SKYMOD,SKYNODE,SKYPICK,skyDone,oldH,OLDMOD,OLDNODE,OLDPICK,OLDPOI,poiN,oldLit,oldDone,FEST,HARD,hard,again,RES,EAT,SEASONS,SEASON_SEC,CROPS,ECO,VEIN,VEIN_SPOTS,JOBS,TOOLS,BUILD,RECIPES,ERAS,LAND,BASE,COLS,ROWS,ORDER,fromOld,pack,dig,digs,digCost,DIG_EN,create,load,has,cap,season,year,seasonLeft,maxEn,count,open,hands,busy,lack,gather,cropLock,plant,harvest,buildLock,build,demolish,move,near,makeTool,recipeLock,craft,assign,eat,goals,advance,growth,grows,tick,near,
  DAY,NODE,SITE,FISH,WX,PERK,SKY,QUEST,EVENT,cellAt,isSeen,seenPct,explore,visit,cool,nodeLock,gatherNode,siteLock,raise,siteOut,learn,hour,night,wxAt,gaze,bite,land,quests,finish,target,choose,happen,lackMsg,shut,cap,
  MOD,OW,OH,OCORE,RACKS,TRIP,mods,orbSum,orbPorts,orbLock,orbBuild,rackOk,orbPlant,orbHarvest,launch,shuttle,
  SEAMOD,PL,here,depart,SEANODE,SEAPICK,seaAirMax,seaReach,seaReady,seaLock,seaPick,seaAir,ORBNODE,ORBPICK,ORBREACH,orbReach,tripCost,orbOut,orbReady,orbNodeLock,orbPick,FOLKFAR,CARGO,MARSMOD,MARSNODE,MARSPICK,LANDS,marsSpeed,landReach,landGreen,landReady,landLock,landPick,MOONMOD,moonGreen,MOONNODE,MOONPICK,moonJump,moonReach,moonReady,moonLock,moonPick,
  DEX,dexInfo,dexClaim,NEWS,FOLK,FOLKLV,FOLKNAME,FOLKGAP,folkLv,folkAsk,talk,giftOf,present,WILD,PET,PETGROW,SIGN,LANDMARK,tamed,petAt,petLock,befriend,RIDE,owns,makeRide,mount,pace,petOut,readSign};
})();
if(typeof module!=='undefined') module.exports=Farm;
