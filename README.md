# 城邦 / Realm

网页版塔防城建：80×80 正方形网格，从中心大本营向外扩张。美术按汉末城池，中文名是城邦，英文名是 Realm。React 负责界面与存档，大地图由 Canvas 绘制。标题屏和 HUD 可手动切换中文 / English。

## 玩法

- 在己方相邻空地建造居民区、商业区、城墙、军营
- 未暂停时持续产钱、训练预备兵
- 把兵力驻扎在地块上，或出兵去占领
- 敌军周期性从地图边缘进犯，邻格交战，占领大本营即失败

## 操作

- 拖动平移，滚轮缩放，WASD 移动镜头
- 空格暂停 / 继续（开局默认暂停，方便先建造）
- 存档在本机浏览器；清缓存会丢失，请用「导出 JSON」备份

## 本地运行

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

推送到 GitHub 后，静态站点发布在 GitHub Pages（`gh-pages` 分支）。也可将 `dist/` 部署到 Vercel。
