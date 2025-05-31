# 测试与试玩

规则测试运行 `npm test`，静态检查运行 `npm run lint`，生产检查运行 `npm run build`。Node.js需要支持原生TypeScript语法。

## 验证试玩页面

使用 Node.js 24 和已安装的 Google Chrome。在仓库根目录运行工作流使用的安装和检查命令。

```sh
npx --yes pnpm@10.28.2 install --frozen-lockfile
npm run lint
npm test
npm run build -- --base=/darkroom.web/
npm run test:site -- /darkroom.web/
```

最后一步用 Vite 临时托管刚构建的 `dist`，在 1280×800 的桌面和 390×844、320×568 的触摸模拟视口分别开新档。依次检查开场插画、点火、采集、暂停、刷新恢复、地图、人物立绘和继续游戏。在远方点旧镇的问号，沿着线索回到河岸，核对首探收益和搜索限制。脚本也会从零备料建避难所，等人口增长后把存档转成旧版格式，用导入按钮迁移数据，安排一人采石，刷新并检查人数与升级入口，还会检查资源请求是否越过部署目录。

- 验证站点根目录时，先运行 `npm run build`，再执行 `npm run test:site`。
- 核对已发布版本时，运行 `npm run test:site -- https://khgame.github.io/darkroom.web/`。每种尺寸都使用独立的浏览器环境，关闭后丢弃试玩进度。
- [发布工作流](../../.github/workflows/pages.yml)从仓库名推导子路径。构建任务只读代码，只有主分支的部署任务可发布通过检查的产物。

## 规则与完整路线

- 游戏与角色测试覆盖资源扣除、冷却、暂停、成长、拾荒、互斥选择和存档读取。
- 战役测试覆盖前置依赖、选择后果、任务恢复、取消和结局奖励。
- 建设与代理测试覆盖材料缺口、自动备料、候选比较和采用策略。
- 运行时测试覆盖真实计时、停止条件、保存节流和页面退出。
- `npm run test:simulation`、`npm run test:hour`和`npm run test:return`验证自然资源路线可达；模拟不会证明实际玩家的体验时长。
- `node scripts/rpg-playthrough.mjs` 检查拾荒、电学与三条支线。
- `npm run test:return -- --arranged` 对比批次采集和原路线的资源与用时。

`node --test tests/exploration.test.mjs` 检查返回时结算线索与入库数量、营地岗位增产、熟路风险、旧档路线、印记追踪和取消信标后的退款。

`node --test tests/settlement.test.mjs` 检查增长条件、住房成本、分工、补给、旧档迁移和重开。完整路线在三个世界里从开局物资出发，升级住宅、发展生产和开启自动分工，走完两章并确认人口超过一万。另有单独构造的百万人口用例，检查供给、扩建、增长和存档体积。

## 浏览器检查

`scripts/browser-maturity-qa.mjs`接收调用方拥有的浏览器页面，覆盖六个主页面、六类弹窗和九种视口尺寸。检查文档不滚动、主要按钮不被裁切；长文在册页内部滚动。通过设置界面选择“较大文字”后应再检查一次。

`scripts/browser-viewport.mjs`负责设置CSS视口。测试驱动需要先检查实际布局尺寸；触摸输入必须核对实际送达事件和目标，避免把浏览器缩放偏差当作应用缺陷。

完整试玩脚本只读取开发或隔离试玩构建提供的观察入口，通过可见按钮推进，不注入库存、不加速时钟。普通生产构建没有调试观察入口。生产验收需通过可见状态和正常存档验证采集、建设、暂停、刷新与恢复。

截图与存档属于本地测试产物，输出目录应由调用方传入并保持在版本管理之外。浏览器尺寸模拟不替代真实iOS Safari设备验证。
