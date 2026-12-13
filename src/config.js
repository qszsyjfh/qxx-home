// —— 你可以随时改这里的内容 ——

// 小狗的名字（写在小房子门牌上）
export const DOG_NAME = '小柴';

// 点小黄鸭随机说的话（占位句，等你换成自己写的）
export const DUCK_LINES = [
  '嘎！把问题讲给我听听？',
  '卡住了就先睡觉噢 明天的你会更聪明的',
  '你已经很棒了呀',
  '问问xmww呢 嘎。',
  '不要戳我啦TvT',
  '本鸭预测 该用户好像很喜欢xmww呢',
  '遇事不决 先亲亲xmww',
  '今日运势：爱老婆的人最好运 嘎',
  'xmww和本鸭掉水里你救谁',
  '世界上最可爱的人？是一个神秘四字字母噢 而且鸭不是魔镜',
  '遇到烦心事了吗 本鸭觉得给xmww买个杨枝甘露方能转运 ps.不要西米 3分糖ovo',
  'aptapt',
  '五女一到底是谁呢？',
  '只有聪明的人能看到：        ',
  '今天有没有和xmww说想你呀',
  '门前大桥下 游过一群柴 快来快来数一数...',
  '以后请叫我世界上最可爱的小鸭叽',
  '为什么小鸡黄不叫小鸭黄呢..?',
  '本鸭今日烦恼：好像看到qxx吃了两个蛋蛋呵呵 是鸡蛋还是鸭蛋呢',
  'xmww已经和我讲了！我才不和你回南京 哼 你要把我做成烤鸭',
  '你醒啦？我听到你刚才做梦在说什么盐水鸭 鸭血粉丝和烤鸭 这个噩梦也太恐怖了..',
  '再戳我试试呢！',
  '本鸭和xmww的区别是：只有一个人被捏会响 注意我说的是人噢',
  '冷知识：听老婆话的人最后都发大财啦',
  'ovo',
  'TvT',
  '李彩领or小猫汪汪',
  '（说了一些夸你的话）',
  '纳尼 本鸭不会是喝柠檬茶送的吧..',
  '🔮: 疯狂的爱上xmww吧！',
  '嘿嘿你被我变成迷你党百事党原神党啦 亲xmww十下方可解除诅咒',
  '记得喝水 嘎嘎',
  '好想吃柴柴的蓝莓呀TvT',
  'qq我要举报！今天你不在的时候柴跳上来想咬我..',
  'qq如果我叫小鸭哞哞的话你会不会更喜欢我一点呢',
  '你一直在戳我呢..痛痛',
  '貌似您从来没有喂过本鸭呢 哼',
  'xmww说想和你那个一下 那个是什么呀 我也想和你们一起玩',
  'xmww想你啦啦啦啦',
  'qxx今日任务：亲亲她最爱的老婆98/100',
  '欧巴 重启充电宝',
  
  
];

// 小黄鸭的限时台词：这几天只说这几句，过了就自动回到上面那些
// 日期按北京时间算，from 和 to 当天都包括在内；不想要限时台词就把 lines 清空
export const DUCK_SPECIAL = {
  from: '2026-12-13',
  to: '2026-12-19',
  lines: [
    '戳我干嘛 应该戳戳xmww的',
    '不要在xmww面前当哑巴呀 不然有人晚上会对着本鸭哭哭的',
    '今天有认真亲亲你最爱的最珍视的最喜欢的老婆嘛',
  ],
};
export function duckLines(now = Date.now()) {
  const day = new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10); // 北京时间的日期
  const s = DUCK_SPECIAL;
  return s.lines.length && day >= s.from && day <= s.to ? s.lines : DUCK_LINES;
}

// 书桌上的台历：永远是 1 天；再点一下翻到对戒进度
export const RING_PROGRESS = '1/5';

// 电脑屏幕上滚动的代码
export const CODE_LINES = [
  'while (awake) {',
  '  miss(you);',
  '  if (tired) sleep();',
  '}',
  '',
  'const home = xmww + qxx;',
  'love.forEach(day => smile());',
  '// TODO:抱抱xmww 亲亲xmww',
];

// —— 小柴的脾气（柴犬式台词）——
export const SHIBA_LINES = {
  head: ['嘿嘿ovo', '只许再摸一下', '汪！', '（眯眼）'],
  body: ['干嘛戳我肚子呀', '好痒…！', '要一起玩嘛'],
  tail: ['不许碰尾巴..！', '不可以摸尾巴的TT', '你干嘛呀'],
  sleepy: ['zzZ……', '（翻了个身）', '不闹呀'],
  sulk: ['哼', '不理你了..！', '（扭头）'],
  annoyed: ['汪！', '汪！！讨厌你', '汪！不许戳了嘛,,'],
  refuse: ['不要不要..', '我不回家嘛', '（赖在地上TT）'],
  giveIn: ['……好吧', '真拿你没办法', '哼 就这一次噢'],
  keepBall: ['这是我的了ovo', '不还嘿嘿', '（叼着球趴下）'],
  fetch: ['给！', '汪汪 我还要玩！', '我厉害吧ovo'],
  groom: ['再摸摸再摸摸', '左边一点', '（呼噜呼噜）', '我还要摸 不许停的'],
  eat: ['好好吃呀', '（埋头苦吃）', '呀米呀米'],
  hungry: ['饿了…TT', '碗空啦..!!', '（盯着你）'],
  bored: ['陪我玩嘛 好不好呀', '（叼着球看你）'],
  itchy: ['痒痒的', '想要梳毛呢！'],
  tired: ['窝困啦……', '（打哈欠）'],
  notInterested: ['（闻了闻，走开了）', '只是路过', '（看都不看）'],
  aloof: ['哼', '（背对着你）', '不想理你ing', '（假装没听见）'],
  charmed: ['…好吧！原谅你了', '（尾巴摇起来了）', '再给我一点呀'],
  bedtime: ['困了…本柴要睡觉了 qq也要去！', '（打了个大哈欠）我困啦 你陪我睡觉嘛', '现在睡觉才是乖狗狗呢 和我一起睡呀'],
  sleepingNight: ['zzZ…', '（呼…）', '（翻了个身，继续睡）'],
  wokeUp: ['汪！干嘛吵醒我嘛…', '（起床气）就陪你五分钟！', '…好吧 就玩五分钟'],
  zoomEnd: ['呼……呼……', '（吐着舌头趴下）', '跑累啦'],
  missYou: ['汪！你怎么才来呀！', '汪汪！想死你了', '（绕着你转圈圈）'],
  backHome: ['我回来啦', '（摇着尾巴进门）', '汪！'],
  backSad: ['……', '（耷拉着耳朵）', 'TvT', '呜呜', '（躲进了狗屋）'],
  tooDirty: ['梳不动了…好像要去洗澡了TT', '（毛都打结了）', '我脏脏的…ovo'],
  wipeFlinch: ['（缩了一下脚）', '凉到我啦！', '不要擦嘛…'],
  wipeDone: ['…好吧 擦干净了', '（甩了甩爪子）', '哼 脚香香的了'],
  notDirty: ['我脚不脏呀', '（把爪子藏起来）'],
  itemOff: ['（抖了抖）', '拿走吧拿走吧', '那是我带给你的！'],
  loveFood: ['（尾巴摇成了螺旋桨）', '这个最好吃呀！！', '这里是天堂吧', '还要还要嘛', '好美味好好吃呀', ],
  mehFood: ['还行吧…', '（吃了两口就不吃了）', '勉强吃一点'],
  pickOut: ['（把不爱吃的都挑出来了ovo）', '我只吃好吃的那半', '这是一个骗局呢。'],
  noFood: ['（闻了闻 扭头走了）', '我的罐头呢！','这是给鸭子吃的吧','额 我们破产了？', '哼 不吃'],
  chew: ['（咔嚓咔嚓）', '（抱着啃啃啃）', '磨牙好酥糊'],
  toyCarry: ['看我叼着什么呢！', '（叼着到处走ovo）', '这是我的宝宝心肝呀'],
  hugToy: ['（抱着小熊趴下了）', '小熊陪我睡觉觉呀'],
  bathBack: ['哼…再也不去了', '（使劲甩毛）', '我不喜欢洗澡嘛TT', '刚才是地狱吗。一定是噩梦吧',],
};

// —— 小柴的状态 ——
// 每 24 小时下降多少（满值 100）
export const DECAY_PER_DAY = { fullness: 66.7, mood: 50, clean: 33.3, energy: 20 };
// 每次玩要花多少精力：fetch 捡一次球 / toy 自己叼着玩具玩 / zoomies 疯跑一次
// walk：出门彩蛋（walks.js 里写的）扣精力时打几折；0.33 = 只扣三分之一
export const ENERGY = { fetch: 2, toy: 1, zoomies: 3, walk: 0.33 };
// 好感度等级（达到多少点升到这一级）
export const AFFECTION_LEVELS = [
  { at: 0, name: '有点认生' },
  { at: 30, name: '熟悉了' },
  { at: 80, name: '喜欢你' },
  { at: 160, name: '超爱你' },
  { at: 280, name: '离不开你' },
  { at: 450, name: '命中注定' },
];
// 改成 false 就不发星星
export const STARS_ENABLED = true;
// 每升一级奖励的星星，以及每天最多因此拿到的星星
export const STARS_PER_LEVEL = 5;
export const LEVEL_STARS_DAILY_CAP = 5;
// 每种互动每天最多加多少好感度
export const AFFECTION_DAILY_CAP = { poke: 5, play: 10, groom: 9, feed: 6 };
// —— 小柴的脾气：心情低于多少就爱答不理（按好感度等级）——
export const ALOOF_BELOW = { 1: 60, 2: 60, 3: 50, 4: 40, 5: 30, 6: 30 };
// 喂完吃的之后，多久之内不会爱答不理（分钟）
export const CHARMED_MINUTES = 5;

// —— 深夜：0 点到 7 点，陪玩够 10 分钟小柴自己去睡；长按 10 秒强制叫醒，再陪 5 分钟 ——
export const NIGHT = { start: 0, end: 7, playMinutes: 10, extraMinutes: 5, wakeHoldSeconds: 10 };

// —— 疯跑：平均多少分钟一次，每次跑多少秒 ——
export const ZOOMIES = { everyMinutes: [15, 30], seconds: [30, 60] };

// —— 出门溜达：每几天出门几次、每次多久（分钟）、在几点之间；多少天没来算“好久没来” ——
// 她开着网站的时候小柴不会当面出门；只在她不在的时候出去
export const OUTINGS = { perDays: 2, times: 3, minutes: [10, 60], between: [8, 22], longAbsenceDays: 3 };

// —— 清洁度 ——
// 低于 muddy：出门回来脚上带泥、满屋踩脚印；低于 needBath：梳子和湿巾都没用，只能去洗澡
// 踩泥彩蛋回来清洁度直接降到 mudWalk；去宠物店洗澡要 bathMinutes 分钟
export const CLEAN = { muddy: 50, needBath: 20, mudWalk: 15, comb: 30, wipe: 20, bathMinutes: 2 };

// —— 物品 ——
// kind：food 倒进碗里吃 / chew 趴在地毯上抱着啃 / toy 扔出去叼回来 / tool 梳子 / wipe 湿巾 / bath 洗澡券 / book 日记本
// 吃的：fullness 加多少饱食，mood 加多少心情
// pack：买一次给几份（不写就是 1 份）
// taste 挑食（柴犬嘴很刁）：love 最爱（吃得特别香，心情 ×1.6）/ ok 正常 / meh 勉强吃两口（效果减半）/ no 闻一下就走开（剩在碗里，点碗可以混点别的或者扔掉）
// 玩具：like 是小柴想不想追（0–1）
export const ITEMS = {
  kibble: { name: '狗粮', kind: 'food', pack: 5, fullness: 25, mood: 3, taste: 'ok', bowl: 'kibble' },
  can: { name: '鸡肉罐头', kind: 'food', fullness: 45, mood: 10, taste: 'ok', bowl: 'mash', color: '#e9b3a8' },
  beefCan: { name: '牛肉罐头', kind: 'food', fullness: 45, mood: 12, taste: 'love', bowl: 'mash', color: '#a8665a' },
  salmonCan: { name: '三文鱼罐头', kind: 'food', fullness: 45, mood: 10, taste: 'ok', bowl: 'mash', color: '#f0a07c' },
  goatMilk: { name: '羊奶', kind: 'food', fullness: 15, mood: 8, taste: 'ok', bowl: 'milk', color: '#fbf6ec' },
  pumpkin: { name: '南瓜泥', kind: 'food', fullness: 20, mood: 4, taste: 'meh', bowl: 'mash', color: '#f0a43c' },
  chickenJerky: { name: '鸡胸肉干', kind: 'food', fullness: 12, mood: 12, taste: 'love', bowl: 'strips', color: '#d9a36a' },
  duckJerky: { name: '鸭肉干', kind: 'food', fullness: 12, mood: 9, taste: 'ok', bowl: 'strips', color: '#b9784f' },
  beefCubes: { name: '牛肉粒', kind: 'food', fullness: 12, mood: 10, taste: 'ok', bowl: 'cubes', color: '#8a4d3c' },
  fdQuail: { name: '冻干鹌鹑', kind: 'food', fullness: 10, mood: 15, taste: 'love', bowl: 'cubes', color: '#e8c9a0' },
  fdSalmon: { name: '冻干三文鱼', kind: 'food', fullness: 10, mood: 14, taste: 'love', bowl: 'cubes', color: '#f2a58a' },
  fdYolk: { name: '冻干蛋黄', kind: 'food', fullness: 8, mood: 9, taste: 'ok', bowl: 'cubes', color: '#f5c84c' },
  apple: { name: '苹果片', kind: 'food', fullness: 6, mood: 7, taste: 'ok', bowl: 'slices', color: '#fbf0d6' },
  blueberry: { name: '蓝莓', kind: 'food', fullness: 5, mood: 5, taste: 'meh', bowl: 'berries', color: '#4d5fa8' },
  sweetPotato: { name: '地瓜干', kind: 'food', fullness: 10, mood: 9, taste: 'ok', bowl: 'strips', color: '#e8913c' },
  carrot: { name: '胡萝卜条', kind: 'food', fullness: 5, mood: 3, taste: 'no', bowl: 'strips', color: '#f07a2e' },
  dentalBone: { name: '洁齿骨', kind: 'chew', fullness: 5, mood: 8, taste: 'ok', chew: 'bone', color: '#cfe6dc' },
  yakChew: { name: '牦牛奶酪棒', kind: 'chew', fullness: 8, mood: 14, taste: 'love', chew: 'stick', color: '#f3ead6' },
  rawhide: { name: '牛皮卷', kind: 'chew', fullness: 5, mood: 9, taste: 'ok', chew: 'roll', color: '#e6c79a' },
  duckStick: { name: '鸭肉洁齿棒', kind: 'chew', fullness: 6, mood: 10, taste: 'ok', chew: 'stick', color: '#c98a5e' },
  cake: { name: '狗狗小蛋糕', kind: 'food', fullness: 20, mood: 20, taste: 'love', bowl: 'cake', color: '#f2c9d4' },
  ball: { name: '小球', kind: 'toy', like: 0.85 },
  chick: { name: '吱吱小鸡', kind: 'toy', like: 0.95 },
  bear: { name: '毛绒小熊', kind: 'toy', like: 0.9 },
  comb: { name: '梳子', kind: 'tool' },
  mop: { name: '拖把', kind: 'tool' },
  wipe: { name: '湿巾', kind: 'wipe' },
  bath: { name: '洗澡券', kind: 'bath' },
  diaryBook: { name: '日记本', kind: 'book' },
};
// 一开始就有的东西
export const START_INVENTORY = { kibble: 5, can: 0, ball: 1, comb: 1, wipe: 0, bath: 0 };

// —— 小柜子（商店）：从上到下就是货架上的顺序 ——
// price 要几颗星星；desc 货架上的一句描述（你来写）
// 想上架别的吃的：从上面的 ITEMS 里复制编号（比如 fdSalmon）加一行就行
// 日记本、拖把、玩具买一个就够了，买过就从货架上消失
export const SHOP = [
  { id: 'kibble', price: 2, desc: '普通狗粮 一袋5份' },
  { id: 'can', price: 4, desc: '精选鸡胸肉慢炖 开罐即食 小鸡味十足' },
  { id: 'beefCan', price: 6, desc: '大块真牛肉 富含铁和锌 小狗的最爱' },
  { id: 'salmonCan', price: 6, desc: '深海三文鱼 养出亮亮的毛 邻居家小狗馋哭了' },
  { id: 'goatMilk', price: 3, desc: '新鲜羊奶 咩咩咩咩咩咩' },
  { id: 'pumpkin', price: 3, desc: '当季南瓜蒸熟打泥 很多膳食纤维 温和养胃' },
  { id: 'chickenJerky', price: 4, desc: '整块鸡胸低温烘干 好美味呀' },
  { id: 'duckJerky', price: 4, desc: '精选鸭胸肉 慢火烘干 越嚼越香' },
  { id: 'beefCubes', price: 4, desc: '真牛肉切粒 补充蛋白质和铁 一口一粒刚刚好' },
  { id: 'fdQuail', price: 7, desc: '整只鹌鹑冻干 锁住鲜味和营养 酥脆可口' },
  { id: 'fdSalmon', price: 7, desc: '深海三文鱼急冻锁鲜 入口即化' },
  { id: 'fdYolk', price: 4, desc: '纯蛋黄冻干 富含卵磷脂' },
  { id: 'apple', price: 3, desc: '新鲜苹果去核切片 富含维生素C 清脆多汁' },
  { id: 'blueberry', price: 3, desc: '颗颗饱满 富含花青素 xmww的最爱' },
  { id: 'sweetPotato', price: 4, desc: '整根地瓜蒸熟晒干 自然清甜 膳食纤维满满' },
  { id: 'carrot', price: 2, desc: '清甜爽脆 护眼又低卡' },
  { id: 'dentalBone', price: 4, desc: '螺旋纹理贴合牙齿 减少牙垢 清新口气' },
  { id: 'yakChew', price: 7, desc: '高原牦牛奶制成 高蛋白高钙 超级耐嚼' },
  { id: 'rawhide', price: 4, desc: '整张牛皮手工卷制 磨牙好选择' },
  { id: 'duckStick', price: 4, desc: '真鸭肉搭配洁齿配方 好吃又护牙' },
  { id: 'cake', price: 12, desc: '鸡蛋和酸奶现烤 不加蔗糖 每天限量供应' },
  { id: 'wipe', price: 10, desc: '加厚不掉絮 不含酒精 温和去污' },
  { id: 'bath', price: 20, desc: 'kiosk宠物店洗澡券' },
  { id: 'mop', price: 25, desc: '清除狗狗脚印的神奇拖把' },
  { id: 'chick', price: 12, desc: '叽叽叽叽' },
  { id: 'bear', price: 15, desc: '小熊怎么叫' },
  { id: 'diaryBook', price: 10, desc: '柴柴日记本' },
];

// —— 星星 ——
// dailyVisit：每天第一次来；careAll：当天喂过、梳过毛、陪玩过三样都做了（一天一次）
// walkChance：出门回来叼回星星的机会，walkStars：叼回几颗
// winsPerStar：扫雷和数独的通关次数合在一起算，每满几次得 1 颗
export const STARS = { dailyVisit: 3, careAll: 2, walkChance: 0.25, walkStars: 1, winsPerStar: 3 };

// —— 和数据库同步星星 ——
// 这里只放公开密钥（publishable），口令和管理密码绝不写进代码
// room：正式版用 live，预览版用 preview，两边的星星互不影响
export const SYNC = {
  url: 'https://bxvxdnzyhyfwndyrbbbf.supabase.co',
  key: 'sb_publishable_wqSVSlp0qPCzgdikdfFVnw_N8CxXDnL',
  seconds: 5,
};

// —— 发布时的信封 ——
// 每次“发布给 qq”时改一个新的 id，书桌上台历前就会出现一个信封；她打开之前，新功能都锁着
export const RELEASE = {
  id: 'phase3-shop',
  title: '一个神秘信封',
  // ↓ 占位，等你写
  text: 'xmww超市开张啦！\n照顾小柴可以攒星星 用星星换零食和新玩具吧！\n买一本日记本 就可以看小柴写的所有日记噢\n它带回来的垃圾和宝贝 都会收在小窝的收藏夹里',
  button: '去看看',
  // 打开信后镜头去哪：'house' 狗屋 / 'shop' 小柜子
  focus: 'shop',
  // 打开信封后小柴第一次出门回来带的彩蛋（walks.js 里的编号）；不需要就写 null
  firstEvent: null,
  // 打开信封时送的东西（stars 是星星，其他是物品编号），以及信最后单独的一行
  gifts: { stars: 10 },
  giftLine: '附赠：星星 ×10',
};
