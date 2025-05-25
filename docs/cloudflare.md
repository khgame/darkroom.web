# Cloudflare 发布

游戏是纯静态 React SPA。使用 Cloudflare Workers Static Assets 托管 `dist`，不需要数据库、服务端游戏状态或运行时 API。存档保存在每个浏览器的本地存储中；本地地址与线上地址的存档相互独立，可在设置中导出／导入。

```sh
npx --yes wrangler@4.147.0 login
npm run deploy:cloudflare
```

配置在根目录 `wrangler.jsonc`。发布前先运行 `npm test` 和 `npm run lint`。发布脚本会重新构建。默认名称为 `darkroom-wilds`，首次发布前检查同名 Worker 是否存在；多个账号时按 Wrangler 返回的账号列表选择，并通过 `CLOUDFLARE_ACCOUNT_ID` 指定。

`public/_headers` 为内容哈希的 JS/CSS 开启长期缓存；HTML 每次验证，命名美术资产最多缓存一天。未匹配的导航请求回到 SPA 入口。没有配置自定义域名或改动现有站点路由。

手机使用动态视口高度，页面固定一屏；册页内部可以阅读长内容。支持窄竖屏和短横屏，适配刘海与底部手势区，保留缩放。移动端验证覆盖 320×568、360×640、390×844、844×390；真实 iOS Safari 仍需设备验证。

依据：[静态资产配置](https://developers.cloudflare.com/workers/static-assets/get-started/)、[SPA 路由](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)、[响应头](https://developers.cloudflare.com/workers/static-assets/headers/)。
