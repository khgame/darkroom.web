<p align="center">
  <a href="https://khgame.github.io/darkroom.web/"><img src="docs/images/cover.jpg" width="100%" alt="小黑屋 · 山那边，有人比你先点了灯。点击开始游戏"></a>
</p>

<h3 align="center">
  <a href="https://khgame.github.io/darkroom.web/">▶ 在线试玩</a>　·　<a href="docs/field-guide.md">荒野手册</a>　·　<a href="#本地运行">本地运行</a>　·　<a href="https://github.com/khgame/darkroom.web/issues">反馈问题</a>
</h3>

<p align="center">
  单人叙事生存游戏　·　两章约一小时　·　简体中文　·　浏览器本地存档<br>
  <sub>A survival story about getting everyone home. <a href="docs/playing-in-english.md">English quick start</a> · Game text in Chinese</sub>
</p>

## 去的时候，桥只要能过一个人

两根绳子就够你过河了。无线电里，铃说苇叔的腿走不了太远。

用 8 份木材、一些纤维和零件，就能架好索道。要是回营再砍 18 份木材，找齐铁锭和齿轮，就能搭一座让两个人并肩走的桥。

回程时，桥边站着七个人。

[![第二章「两岸之间」实机画面，木桥和索道需要的材料、工期和风险各不相同](docs/images/trail.jpg)](docs/images/trail.jpg)

## 从一间黑屋，到山那头的信号

| [![营地实机画面，山谷亮起万家灯火，总人口 10,120，右侧可直接调岗](docs/images/camp.jpg)](docs/images/camp.jpg) | [![远方实机画面，沿河岸、旧镇和观星台追踪最后一枚印记](docs/images/explore.jpg)](docs/images/explore.jpg) |
| :--- | :--- |
| **从四人小屋到万人长街**　出门前，分些人去采石。等你带着木材从林缘回来，石料就够搭阁楼了。再往后，留下多少人种田、调多少人去盖房，都由你定。 | **沿着渡口图往东走**　旧水轮下压着一张地图。往南的支流通向沼泽，那里藏着能养活整条街的野稻。往东的断墙里，刻着第一枚印记。 |

第一章要找回三枚印记，守住信标亮起的 90 秒。第二章有 28 段旅途和 3 个结局。走完主线，还可以回河岸、旧镇和观星台，看看当年遇到的人过得如何。

## 你只发了两声

河里捞出的星图是干的。旧镇的名单上，墨水还没干。

下次出门，可以多带一份食物和清水，顺路查一查。让一人同行，调查时间就减半。要是派走了汲水的人，这趟出门前，最好先看看水缸还剩多少。

在两处地点找到证据，翻开「笔记」里的「信号」。到了旧水电站，试试在第三声响起前，松开发报键。

## 第一个夜晚

1. [打开游戏](https://khgame.github.io/darkroom.web/)，选 **在房间里醒来**。手边有 6 份木材，用 3 份点燃篝火。
2. 收集 **12 木材和 6 石料**，点木屋建避难所。缺什么就点建设册里的材料，或选「按蓝图备料」。
3. 保持火光，备好食物和清水。有空房、粮水够用一分钟时，每 **20 秒** 就有一批人搬来。点木材下的 **+** 派一人伐木。想换成采石，先点伐木的 **−**，再点采石的 **+**。凑齐 **16 木材和 8 石料** 做工作台。
4. 用 **14 木材和 6 石料** 搭阁楼，住房从 4 人扩到 16 人。打开「远方」挑一条路。缺木材就去林缘，缺水就去河岸。第一趟带回的知识足够研究引水工程，沿途的发现还会提高对应岗位的产量。

集水器和菜园能养活更多人。沿水渠修起长街后，住房增至 **64 人**，营造队还可以继续盖房。打开[人口册](docs/field-guide.md#人口与扩建)，按百人、千人调动劳力，或开启自动分工，让城市在你远行时继续生长。

[七处地点怎么走、每趟带回什么](docs/field-guide.md#从营地出发)　·　[查看手艺谱和调查代价](docs/field-guide.md#沿路调查)　·　[山谷木刻原画](docs/art-prompts.md)

迷路时点「翻开目标」。喜欢敲命令，可以按 <kbd>/</kbd> 输入 `采集木材` 或 `探索 林缘`。随时按 <kbd>Space</kbd> 暂停。

**换设备前先导出存档。** 进度自动保存在当前浏览器。打开「设置与存档」导出 JSON，再到新设备导入。导入会替换目标设备上的营地与传承。[查看存档、命令与进阶玩法 →](docs/field-guide.md)

## 本地运行

需要 Git 和 Node.js 24。游戏逻辑在浏览器内运行，无需后端或账号。

```sh
git clone https://github.com/khgame/darkroom.web.git
cd darkroom.web
npx --yes pnpm@10.28.2 install --frozen-lockfile
npm run dev
```

打开 [localhost:6888](http://localhost:6888/)。验证改动时运行以下命令，最后一步需要本机已安装 Google Chrome。

```sh
npm run lint
npm test
npm run build
npm run test:site
```

[GitHub Pages 工作流](.github/workflows/pages.yml) 在 `main` 更新后构建游戏，检查点火、采集、场景加载、旧档迁移和劳力分配，再发布到项目子路径。[复现发布检查](docs/testing/README.md) · [部署到 Cloudflare](docs/cloudflare.md)

## 参与制作

想改一个选择，可以从[涨水桥头的剧情](src/game/campaign.ts)入手。试着改变木桥的用料，再沿着 `homeward` 看它怎样影响回程。提交玩法改动时，请在 [tests](tests) 里补一条能体现差异的测试。

| 想了解什么 | 从哪里读起 |
| --- | --- |
| 一秒钟里，营地发生了什么 | [规则引擎](src/game/engine.ts) · [计时与暂停](src/game/runtime.ts) · [状态与界面](src/ARCHITECTURE.md) |
| 探路怎样改变营地 | [路线和收获](src/game/exploration.ts) · [地图、印记与存档测试](tests/exploration.test.mjs) |
| 居民怎样上工、吃饭和扩建 | [人口增长、岗位和升级条件](src/game/settlement.ts) · [从第一夜到万人城市的测试](tests/settlement.test.mjs) |
| 怎样增加建筑、旧物或故事 | [资源与科技](src/game/content.ts) · [人物和旧物](src/game/rpg-content.ts) · [旧地回访](src/game/return-stories.ts) |
| 一张插画怎样变成可操作的场景 | [营地组件](src/ui/Camp.tsx) · [木刻美术设定](docs/art-direction.md) · [插画来源](public/art/README.md) |

<details>
<summary>设计手记与内容规划</summary>

- [从半小时原型](docs/playable-mvp.md)到[两章故事](docs/hour-design.md)，以及[营地安排与旧地回访](docs/return-design.md)
- [一屏布局](docs/stage-design.md)、[配色与交互](docs/modern-interface.md)、[成长反馈](docs/experience-design.md)与[操作约定](docs/optimization-design.md)
- [建设与营地代理](docs/intelligence-design.md)和[后续战役设想](game_design/00_core/campaign.md)。长篇战役仍在规划中。

</details>

碰到问题，欢迎[提交 Issue](https://github.com/khgame/darkroom.web/issues/new)，写下设备与浏览器、当时的目标、操作步骤和实际结果。讨论剧情时请在标题标明剧透，截图记得遮住私人信息。

本项目采用 [MIT 许可证](LICENSE)。[美术来源与制作说明](public/art/README.md)。
