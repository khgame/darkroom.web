import type { Campaign, Cost, GameState, SpecialId } from "./model.ts";
import { clues, hasEvidence } from "./investigation.ts";
import { provisionHearth } from "./settlement.ts";

export interface TrailChoice {
  id: string;
  label: string;
  cost: Cost;
  seconds: number;
  outcome: string;
  health: number;
  sanity: number;
  check?: { attribute: SpecialId; value: number };
  blocked?: string;
  aside?: string;
}
export interface TrailStep {
  id: string;
  name: string;
  chapter: number;
  place: string;
  text: string;
  reward: Cost;
  choices: TrailChoice[];
}
const option = (
  id: string,
  label: string,
  cost: Cost,
  seconds: number,
  outcome: string,
  health = 0,
  sanity = 0,
  check?: TrailChoice["check"],
): TrailChoice => ({
  id,
  label,
  cost,
  seconds,
  outcome,
  health,
  sanity,
  ...(check ? { check } : {}),
});
export const TRAIL_CHAPTERS = [
  {
    name: "光的另一边",
    place: "信标小径",
    description: "先前的归途，是另一个人的求救。",
  },
  {
    name: "两岸之间",
    place: "涨水桥头",
    description: "能渡过一个人，还是能带回所有人？",
  },
  {
    name: "会记名字的树林",
    place: "黑松林",
    description: "树影会回答你。活着的人，也会。",
  },
  {
    name: "无人值守的电站",
    place: "旧水电站",
    description: "灯亮起来以后，谁有资格留在灯下？",
  },
  {
    name: "最后一段雪路",
    place: "雪脊",
    description: "有些归途，要走两次才会明白。",
  },
];
export const TRAIL: TrailStep[] = [
  {
    id: "reply",
    name: "听清那一句求救",
    chapter: 0,
    place: "信标小径",
    text: "信标亮起之后，杂音里传来一个女孩的声音：“我是铃。别来接光，来接人。”背景中有人咳嗽，还有水撞击铁门。她报出的坐标不在旧星图上。",
    reward: { knowledge: 4 },
    choices: [
      option(
        "listen",
        "记录间隔，辨认求救方向",
        { charge: 4, circuit: 1 },
        50,
        "你听出水轮每转三圈，她才说一次话。坐标指向河流上游。",
      ),
    ],
  },
  {
    id: "dial",
    name: "让她知道有人在听",
    chapter: 0,
    place: "信标小径",
    text: "发射机的指针总在最后一个字落下时滑开。你需要一个能重复使用的呼叫约定，而不是一句漂亮的保证。",
    reward: { knowledge: 5 },
    choices: [
      option(
        "repair",
        "换上稳定线圈",
        { circuit: 3, scrap: 4 },
        65,
        "你们约定三声短响。铃说：“如果我没回答，也请再试一次。”",
      ),
      option(
        "decode",
        "拆开杂音，锁定原频率",
        { knowledge: 6, charge: 3 },
        55,
        "你把水声当作节拍，找到藏在杂音里的频率。你和铃约定，以三声短响呼叫。",
        0,
        0,
        { attribute: "intelligence", value: 3 },
      ),
    ],
  },
  {
    id: "provisions",
    name: "备好两个人的行囊",
    chapter: 0,
    place: "营地",
    text: "你在地图上画下自己的路线，又在旁边画了两个小小的人影。出发的补给不能只够你一个人。旧镇名单上的姓氏，恰好与铃相同。",
    reward: { fiber: 3 },
    choices: [
      option(
        "pack",
        "缝好备用行囊，装上补给",
        { food: 6, water: 6, fiber: 8, wood: 6 },
        60,
        "备用行囊很轻。你希望回程时，有人愿意替你背它。",
      ),
    ],
  },
  {
    id: "waymarks",
    name: "给回程留下一条路",
    chapter: 0,
    place: "信标小径",
    text: "从这里再向前，营地的火就看不见了。歪斜的路牌上，一道新刻的箭头正指着相反方向。你不能把陌生人的箭头当作自己的路。",
    reward: { stone: 8 },
    choices: [
      option(
        "mark",
        "沿路钉下自己的木牌",
        { wood: 12, fiber: 4, food: 2, water: 2 },
        75,
        "你回头看见一串小小的标记。它们没有发光，却比谎话可靠。",
        3,
        2,
      ),
    ],
  },
  {
    id: "riverbank",
    name: "走到涨水的桥头",
    chapter: 1,
    place: "涨水桥头",
    text: "桥已经断成两截。下游的人把绳子绑在桩上，上游的人却不肯解开木闸。水轮旁那盏灯还在，旧日的选择也在。",
    reward: { scrap: 4 },
    choices: [
      option(
        "survey",
        "沿岸检查旧桥与木闸",
        { food: 3, water: 2 },
        75,
        "水闸下面有一条能涉过的浅滩，但伤者走不过去。",
        4,
        3,
      ),
    ],
  },
  {
    id: "banks",
    name: "让两岸抬起同一块木板",
    chapter: 1,
    place: "涨水桥头",
    text: "守闸人说：“修好桥，上游的猎物又会被他们拿走。”河岸的居民不相信口头上的公平。你要拿出他们能看见的承诺。",
    reward: { food: 5, knowledge: 4 },
    choices: [
      option(
        "pledge",
        "留下建桥材料，交换共同守桥的承诺",
        { wood: 18, metal: 3 },
        70,
        "两岸在木板背面刻下各自的名字。桥还没有搭起，关系先接上了。",
      ),
      option(
        "mediate",
        "请两岸轮流看守水闸",
        { water: 4, food: 4 },
        60,
        "你们决定轮流开闸。第一次轮到的人，把钥匙交给了另一岸。",
        0,
        0,
        { attribute: "charisma", value: 4 },
      ),
    ],
  },
  {
    id: "anchor",
    name: "把绳索固定在活石上",
    chapter: 1,
    place: "涨水桥头",
    text: "桥桩下的石层正在脱落。把绳子绑得更紧，只会让整根木桩一起掉进水里。必须在对岸找到可靠的锚点。",
    reward: { ore: 8 },
    choices: [
      option(
        "climb",
        "带铁钩攀到对岸",
        { metal: 4, fiber: 6, food: 2, water: 2 },
        80,
        "你把铁钩敲进完整岩层。落下的碎石溅起一片白水。",
        8,
        3,
      ),
      option(
        "nimble",
        "沿倒木绕到锚点",
        { fiber: 4, food: 3, water: 3 },
        65,
        "你从倒木上渡过，只在回程时才发现鞋底已经湿透。",
        4,
        2,
        { attribute: "agility", value: 3 },
      ),
    ],
  },
  {
    id: "bridge",
    name: "选择一座怎样的桥",
    chapter: 1,
    place: "涨水桥头",
    text: "两根绳够你过去。铃却说，苇叔伤了腿。回来时，他怎么过河？",
    reward: { knowledge: 6 },
    choices: [
      option(
        "shared",
        "承重木桥",
        { wood: 26, metal: 5, fiber: 10, gear: 2 },
        85,
        "木桥能并排走两个人。守闸人开始把自己的旧门板搬过来。",
      ),
      option(
        "rope",
        "轻便索道",
        { wood: 8, fiber: 12, scrap: 4 },
        65,
        "索道比木桥更快建成。你记下它的载重：每次只能过一个人。",
        2,
        2,
      ),
    ],
  },
  {
    id: "stranded",
    name: "找回漂走的物资",
    chapter: 1,
    place: "涨水桥头",
    text: "木闸第一次打开，旧桥下浮出一只带铜扣的补给箱。有人在箱盖上写着“给回来的孩子”。水还在涨。",
    reward: { food: 8, circuit: 3, scrap: 5 },
    choices: [
      option(
        "recover",
        "用拖钩把箱子牵回岸边",
        { metal: 2, fiber: 5, water: 2 },
        65,
        "箱里有干粮和还能用的元件。你把箱盖留在桥边，朝着上游。",
        4,
        1,
      ),
    ],
  },
  {
    id: "crossing",
    name: "跨过自己的承诺",
    chapter: 1,
    place: "涨水桥头",
    text: "桥终于不再晃得让人害怕。另一岸的路没什么光，泥地里有一道很浅的靴印。铃已经离开了河边。",
    reward: { knowledge: 4 },
    choices: [
      option(
        "cross",
        "检查标记，渡到上游",
        { food: 3, water: 3 },
        75,
        "你在对岸留下三声短响。林子深处，有人回应了两声。",
        4,
        3,
      ),
    ],
  },
  {
    id: "tracks",
    name: "读懂黑松林的脚印",
    chapter: 2,
    place: "黑松林",
    text: "脚印在一片落针里忽然分成三路。一条太深，一条没有脚跟，只有第三条偶尔拖出长痕。森林在模仿走路的人。",
    reward: { herb: 5 },
    choices: [
      option(
        "trace",
        "逐段查看鞋印和折枝",
        { food: 3, water: 3, wood: 4 },
        70,
        "拖痕不是怪物。有人用枝杈替伤者支着腿，一步一步往前挪。",
        4,
        5,
      ),
      option(
        "perceive",
        "辨认拖行的受力方向",
        { food: 2, water: 2 },
        55,
        "你从一片未被压碎的针叶，看出他们走向了北边。",
        2,
        2,
        { attribute: "perception", value: 3 },
      ),
    ],
  },
  {
    id: "hound",
    name: "绕开追着铃声的影子",
    chapter: 2,
    place: "黑松林",
    text: "黑色的影子伏在一棵树下，头随着收音机的杂音转动。你关掉声音，它反而靠得更近。这里的猎物学会了等待安静。",
    reward: { fiber: 5 },
    choices: [
      option(
        "decoy",
        "布下空罐诱饵，带着声音离开",
        { scrap: 5, fiber: 4, food: 3 },
        75,
        "影子追着罐子滚进树根。它看起来没有眼睛，也没有饥饿以外的事。",
        6,
        6,
      ),
    ],
  },
  {
    id: "names",
    name: "穿过会叫你名字的林子",
    chapter: 2,
    place: "黑松林",
    text: "树背后有人喊你的名字。地上有一张纸，铅笔印戳破了纸背。别回答完整的名字。",
    reward: { knowledge: 7 },
    choices: [
      option(
        "lantern",
        "点起遮光灯，沿树根绕行",
        { wood: 8, crystal: 2, food: 2, water: 2 },
        65,
        "你把灯罩压低，只照自己的下一步。声音没能说完最后一个字。",
        3,
        7,
      ),
      option(
        "reason",
        "找出每次回声的重复缺口",
        { knowledge: 8, charge: 2 },
        55,
        "你找到了录音的接缝。每次接缝前，都能听见笔尖划过纸面。你合上笔记，那支笔还在写。",
        1,
        3,
        { attribute: "intelligence", value: 4 },
      ),
    ],
  },
  {
    id: "lean-to",
    name: "给伤者留一处暖棚",
    chapter: 2,
    place: "黑松林",
    text: "一片刮掉树皮的地方藏着两副拐杖。找到他们之前，你可以先搭一处真正能歇脚的地方。雨里的承诺，最好有个屋顶。",
    reward: { knowledge: 4 },
    choices: [
      option(
        "build",
        "搭暖棚，备热水与草药",
        { wood: 20, fiber: 12, herb: 5, water: 5 },
        75,
        "火盆被石头围住。你把备用行囊挂在门口，让远处也能认出这里。",
      ),
    ],
  },
  {
    id: "found",
    name: "找到铃与苇",
    chapter: 2,
    place: "黑松林",
    text: "女孩抱着一台没有外壳的收音机。老人坐在锯下的树墩上，一条腿用门闩夹着。“我们听见灯亮了，”铃说，“所以才走出来。”",
    reward: { circuit: 3, knowledge: 8 },
    choices: [
      option(
        "treat",
        "换夹板，听他们把话说完",
        { herb: 6, fiber: 6, food: 5, water: 4 },
        80,
        "苇记得水电站里的旧路。铃把收音机交给你，却一直握着天线。",
        2,
        3,
      ),
    ],
  },
  {
    id: "escort",
    name: "一起走出黑松林",
    chapter: 2,
    place: "黑松林",
    text: "苇每走十几步就停下。身后的声音一会儿像铃，一会儿像你。铃主动握住另一端拐杖：“这次我们不回答它。”",
    reward: { wood: 10 },
    choices: [
      option(
        "carry",
        "制作拖架，三个人轮流拉",
        { wood: 14, fiber: 8, food: 5, water: 5 },
        80,
        "拖架在泥里留下一条清楚的线。你们第一次有了同一条脚印。",
        8,
        5,
      ),
      option(
        "strong",
        "背起苇，让铃带路",
        { food: 6, water: 6 },
        65,
        "你把重量交给肩膀，把方向交给铃。她没再回头看那些树。",
        5,
        3,
        { attribute: "strength", value: 4 },
      ),
    ],
  },
  {
    id: "station",
    name: "进入无人值守的电站",
    chapter: 3,
    place: "旧水电站",
    text: "电站的大门从里面栓着。苇说：“我以前就是在这里守夜的人。”栓门的钥匙就在他胸前，可他一直不肯拿出来。",
    reward: { metal: 5, scrap: 6 },
    choices: [
      option(
        "enter",
        "照亮门内，等他自己开门",
        { wood: 6, charge: 3, food: 3 },
        65,
        "门后没有怪物，只有一张还没收起的值班床。苇把钥匙放在你的掌心。",
        2,
        4,
      ),
    ],
  },
  {
    id: "turbine",
    name: "让沉默的水轮转起来",
    chapter: 3,
    place: "旧水电站",
    text: "水轮卡在一段腐烂的横梁上。铃问，灯是不是只要按下开关就能亮。你递给她一把扳手，告诉她先从眼前这一颗螺母开始。",
    reward: { ore: 10, knowledge: 6 },
    choices: [
      option(
        "rebuild",
        "拆除横梁，换上传动齿轮",
        { gear: 4, metal: 5, scrap: 8, wood: 8 },
        80,
        "铃拧紧了最后一颗螺母。水轮转动时，她笑得比灯还亮。",
        5,
        2,
      ),
    ],
  },
  {
    id: "coil",
    name: "把电力接回旧线",
    chapter: 3,
    place: "旧水电站",
    text: "墙上的线路分成两束：一束通向山顶，一束通向下游。烧坏的保险丝把它们一起切断了。先修好，再谈把光送到哪里。",
    reward: { charge: 8 },
    choices: [
      option(
        "wire",
        "重绕线圈，隔开潮湿接点",
        { circuit: 5, scrap: 6, metal: 4, fiber: 6 },
        75,
        "电线开始轻轻发热。你把每一处新接头都留下记号。",
        4,
        2,
      ),
      option(
        "engineer",
        "重新计算负载，保留原线圈",
        { circuit: 3, knowledge: 10, metal: 3 },
        60,
        "你分开两路负载，免得一次故障带走所有光。",
        1,
        1,
        { attribute: "intelligence", value: 4 },
      ),
    ],
  },
  {
    id: "power",
    name: "决定电站先照亮谁",
    chapter: 3,
    place: "旧水电站",
    text: "两条线路都能亮，却不能同时开到最大。下游的人想恢复供水，雪脊上还有一群守灯的人。苇说，过去他们总以为这是别人的选择。",
    reward: { knowledge: 8 },
    choices: [
      option(
        "share",
        "分流供电，留一半给下游",
        { circuit: 3, gear: 2, charge: 6 },
        70,
        "下游的水轮和雪脊的灯一起亮起，虽然都不太亮。苇终于坐到了窗边。",
      ),
      option(
        "ridge",
        "优先点亮雪脊的道路",
        { charge: 8, crystal: 3 },
        60,
        "远处的雪路变得清楚。下游要再等一阵子，你把这个决定留在日志里。",
        0,
        2,
      ),
    ],
  },
  {
    id: "ledger",
    name: "把旧账带出门",
    chapter: 3,
    place: "旧水电站",
    text: "值班册最后一页写着：停止下游供电，直到交出全部储粮。签字是苇。他说，那时候他怕屋里的人过不了冬。铃很久没有说话。",
    reward: { knowledge: 8 },
    choices: [
      option(
        "truth",
        "保留原页，请苇亲自说清",
        { food: 3, water: 3 },
        80,
        "苇没有撕掉那一页。他说：“回去以后，我来解释。”铃把册子装进备用行囊。",
      ),
      option(
        "mercy",
        "留下记录，先陪他回家",
        { herb: 3, food: 4, water: 3 },
        65,
        "你没有替他划掉名字，也没有让一页旧账挡住所有人的路。",
        0,
        1,
      ),
    ],
  },
  {
    id: "call",
    name: "约定最后的集合地点",
    chapter: 3,
    place: "旧水电站",
    text: "铃把收、发两条纸带对准同一道刻线。你想起渡河那天，林子里只回了两声。再过一轮，雪脊就该换人守听了。",
    reward: { food: 6, water: 6 },
    choices: [
      option(
        "broadcast",
        "照约定发出三声",
        { charge: 6, circuit: 2, crystal: 2 },
        65,
        "三声短响后，四个人先后回应。没人报姓名。你们约好月过钟塔，在雪线下碰头。",
      ),
      option(
        "silence",
        "停发第三声",
        { charge: 8, circuit: 2, crystal: 2 },
        95,
        "你只发了两声。第三拍，接收纸带上多了一道短痕。铃一直看着你的手。晚一轮才有四个人回话，约好月过钟塔在雪线下见。",
        0,
        3,
      ),
      option(
        "retest",
        "停发第三声，再改间隔复测",
        { charge: 10, circuit: 2, crystal: 2 },
        125,
        "你只发了两声，第三拍从接收端传来。你把间隔拉长一倍，第二响后拔掉发射线。纸带上的第三声也晚了一拍。两轮后四个人回话，约好月过钟塔在雪线下见。",
        0,
        5,
      ),
    ],
  },
  {
    id: "warmth",
    name: "准备真正的雪路",
    chapter: 4,
    place: "雪脊",
    text: "山口的风像刀。营地里再多的食物，也不能让湿衣服保暖。铃把备用行囊倒空，让每个人只留下回程真正需要的东西。",
    reward: { knowledge: 4 },
    choices: [
      option(
        "coat",
        "缝防风外套与毡垫",
        { fiber: 20, herb: 4, wood: 10, food: 4 },
        70,
        "外套很粗糙，却挡住了第一阵风。苇把旧值班毯披在铃肩上。",
      ),
      option(
        "shelters",
        "沿路搭连续的避风点",
        { wood: 30, stone: 15, fiber: 8 },
        80,
        "每一个转弯都留一处背风地。回程时，大家不用同时赶到。",
      ),
    ],
  },
  {
    id: "ridge",
    name: "走到雪线另一边",
    chapter: 4,
    place: "雪脊",
    text: "月亮被一片薄云遮住，雪路上只剩木牌的一角。走在最前面的铃停下，等你从背后看清她留下的脚印。",
    reward: { crystal: 4 },
    choices: [
      option(
        "climb",
        "扎好绳队，分段上行",
        { food: 5, water: 4, fiber: 8 },
        85,
        "你们越过了雪线。没有人走得很快，也没有人落在看不见的地方。",
        12,
        6,
      ),
      option(
        "endure",
        "贴着岩壁带队穿过寒风",
        { food: 6, water: 5 },
        70,
        "你把最难的一段走在前面。跟来的人踩进你留下的坑里。",
        8,
        3,
        { attribute: "endurance", value: 4 },
      ),
    ],
  },
  {
    id: "lightkeepers",
    name: "与守灯的人相遇",
    chapter: 4,
    place: "雪脊",
    text: "四个声音，你一一认了出来。第五个守灯人刚从山口收灯回来。三盏小灯早灭了一盏。“我们以为你们只会带走好的那盏。”他们把坏灯举得最高。",
    reward: { circuit: 4, knowledge: 7 },
    choices: [
      option(
        "mend",
        "修灯，给每个人分一份热食",
        { circuit: 3, charge: 4, food: 6, water: 4 },
        65,
        "坏灯亮起时，守灯的人才肯说出自己的名字。铃把它们一个个记下来。",
      ),
    ],
  },
  {
    id: "avalanche",
    name: "清出被雪埋住的回路",
    chapter: 4,
    place: "雪脊",
    text: "下山的路被一夜落雪盖住。旧电站的灯还能看见，却照不见脚下。你们必须在每个人都疲惫的时候，再做一个可靠的决定。",
    reward: { stone: 12 },
    choices: [
      option(
        "dig",
        "搭挡雪梁，清出稳定的小路",
        { wood: 18, metal: 5, food: 5, water: 4 },
        90,
        "梁下的路很窄，却不会再被一脚踏塌。你让第一个人等到第二个人扶住再走。",
        10,
        4,
      ),
      option(
        "scout",
        "绕过松雪，带队走石脊",
        { food: 6, water: 5 },
        75,
        "你辨出埋在雪下的石线。每个转弯都有人回头数一次人。",
        6,
        4,
        { attribute: "perception", value: 4 },
      ),
    ],
  },
  {
    id: "homeward",
    name: "带所有人渡过涨水桥",
    chapter: 4,
    place: "涨水桥头",
    text: "桥边的灯还在。铃、苇和五位守灯人都在等你带他们过河。",
    reward: { knowledge: 10 },
    choices: [
      option(
        "return",
        "按桥的载重，分批护送回营",
        { food: 6, water: 5, fiber: 8, wood: 10 },
        80,
        "最后一个人上岸时，铃把备用行囊交还给你。它终于装满了不是材料的东西。",
        5,
        3,
      ),
    ],
  },
  {
    id: "hearth",
    name: "决定这束火留给谁",
    chapter: 4,
    place: "营地",
    text: "火边一下多了七双鞋。苇把钥匙放在桌上，铃把坏过的灯挂在门边。没有人催你离开。信标外面还有路，而房间已经不再空着。",
    reward: { knowledge: 12 },
    choices: [
      option(
        "common",
        "把营地交给共同的守夜人",
        { wood: 25, stone: 20, food: 8, water: 8, gear: 2 },
        90,
        "铃读出每个人的名字。苇给新的守夜人倒了热水。你把门钥匙放在任何人都够得到的地方。",
      ),
      option(
        "roam",
        "留下物资，沿信号继续远行",
        { food: 12, water: 12, charge: 6, crystal: 4 },
        85,
        "你把笔记留在火边，带走一盏修过的灯。铃说，下一次的三声短响，她会回答。",
      ),
    ],
  },
];
export const createCampaign = (): Campaign => ({
  step: 0,
  choices: {},
  startedAt: null,
  completedAt: null,
});

export const LAKE_NOTE =
  "湖岸异闻 · 水面以下。岸上只有十几扇窗。水里亮着一座城。铃念到最后一个名字时，关着的收音机先答了到。";

export function signalReady(s: GameState): boolean {
  return clues.filter(({ id }) => hasEvidence(s, id)).length >= 2;
}

export function signalTested(choice?: string): boolean {
  return choice === "silence" || choice === "retest";
}

function forestVoice(memory?: string) {
  switch (memory) {
    case "restore":
      return "旧镇的名字一个个响起来，次序和你修好的记忆匣分毫不差。最后一个名字是你的。";
    case "broadcast":
      return "“我们记得他们。”那晚听见你广播的声音又回来了。这次，它念出了你只写在笔记里的名字。";
    case "trade":
      return "你听见卖掉记忆匣时没听完的半句话。那句话的后半截，是你今天才写进笔记的一行字。";
    default:
      return "树后有人喊你的名字。接着，它念出你写在笔记背面、从没念出声的那句话。";
  }
}

export function trailText(s: GameState, step: TrailStep): string {
  const { bridge, call, names } = s.campaign.choices;
  switch (step.id) {
    case "names":
      return forestVoice(s.quests.memory) + "脚边一张纸，铅笔印戳破了纸背。别回答完整的名字。";
    case "crossing":
      if (bridge === "rope")
        return "索道在水面上拧了半圈才停。另一岸，靴印从泥地走进林子。铃已经离开河边了。";
      break;
    case "call":
      if (signalReady(s))
        return step.text + (names === "reason"
          ? "你把林中录音的缺口画在第三拍上。"
          : "铃把两页调查记录压在电键旁，第三拍的位置留着空白。");
      break;
    case "warmth":
      if (signalTested(call))
        return "铃把纸带折好，递给你。“到了雪线上，问问他们是谁按的电键。”" + step.text;
      break;
    case "lightkeepers":
      if (signalTested(call))
        return step.text + "你展开纸带。守灯人递来他们的值班簿。第三拍那一栏也写着“收到”。";
      break;
    case "homeward":
      return step.text + (bridge === "rope"
        ? "索道一次只能吊起一个人。苇不肯走，直到铃在对岸把手电晃了两下。"
        : "旧门板上的漆磨掉了，木桥还稳。你让铃扶着苇并肩走在前面，自己提灯压后。");
  }
  return step.text;
}

export function trailChoice(
  s: GameState,
  step: TrailStep,
  id: string,
): TrailChoice | undefined {
  const raw = step.choices.find((c) => c.id === id);
  if (!raw) return;
  const c = { ...raw, cost: { ...raw.cost } };
  if (step.id === "names") c.outcome = forestVoice(s.quests.memory) + c.outcome;
  if (step.id === "call" && signalTested(id)) {
    if (!signalReady(s)) c.blocked = "先在两处地点取得调查记录";
    if (s.campaign.choices.names === "reason")
      c.outcome += "你把录音的接缝对准纸带。接收机印下的时刻，比你第一次按键还早一秒。";
  }
  if (signalTested(s.campaign.choices.call)) {
    if (step.id === "lightkeepers")
      c.outcome += "两边的值班簿都把第三声记在了接收栏。";
    if (step.id === "hearth") c.aside = LAKE_NOTE;
  }
  // Earlier actions change actual later preparation and risk, not just the epilogue.
  if (step.id === "banks" && s.quests["river-help"] === "unite") {
    c.cost.wood = Math.max(0, (c.cost.wood || 0) - 10);
    c.seconds -= 10;
  }
  if (step.id === "crossing" && s.campaign.choices.bridge === "shared")
    c.health = 0;
  if (step.id === "ridge" && s.campaign.choices.warmth === "coat")
    c.health = Math.ceil(c.health / 2);
  if (step.id === "lightkeepers" && s.campaign.choices.power === "share")
    c.cost.charge = 0;
  if (step.id === "homeward" && s.campaign.choices.bridge === "rope") {
    c.cost.wood = 24;
    c.cost.fiber = 14;
    c.seconds += 20;
    c.health += 4;
    c.outcome = "你补了两回绳结。索道把最后一个人送到对岸时，铃数了七遍，七个人，一个不少。";
  }
  if (step.id === "hearth" && s.campaign.choices.power === "share") {
    c.cost.food = Math.max(0, (c.cost.food || 0) - 4);
    c.cost.water = Math.max(0, (c.cost.water || 0) - 4);
  }
  if (step.id === "hearth") provisionHearth(s, c.cost);
  return c;
}
export function campaignEnding(s: GameState): string {
  if (s.campaign.choices.hearth === "roam") return "下一盏灯";
  return s.campaign.choices.ledger === "truth" &&
    s.campaign.choices.power === "share"
    ? "共同的火"
    : "有人的房间";
}
