# 霜河谷 · 松风原三军会战

**[在线试玩](https://sherlock3rd.github.io/RTSdemo/)**　·　**[三军协同固定局](https://sherlock3rd.github.io/RTSdemo/?kit=tactics)**　·　**[工程营固定局](https://sherlock3rd.github.io/RTSdemo/?kit=engineers)**　·　[下载离线版](https://github.com/Sherlock3rd/RTSdemo/raw/refs/heads/main/play.html)

浏览器里的 5 对 5 中世纪战场原型。你控制一名领主，另外九名领主由 AI 操作。最多派出 60 人，分成 1 到 3 队，争夺五个据点。先到 180 分获胜，最长 300 秒。建议桌面浏览器横屏游玩。

![医疗站与推车](../prototype/march/cart-ui.png)

## 第一局

1. 点击「进入战场」。选中队卡或按 1、2、3 切换队伍。空格暂停或继续。
2. 右键点击红圈吸附的敌兵攻击，右键空地行军。按 T 明确选敌或据点，按 M 强制选地，按 C 指定全盟主攻方向。按 Z 把所选队交回 AI。
3. 滚轮缩放，左键拖动平移，右键拖动旋转。按 B 查看单兵决策。

三军协同固定局预选步、骑、弓各 20 人。按 2 看骑兵在第 25 秒左右发动冲锋。先用 M 移到敌侧后，再右键攻击，可以尝试背冲。防区内的部队会自行巡逻，右键点敌在敌人当前位置设防。

| 兵种 | 三种战法 |
| --- | --- |
| 骑兵 | 游击分组接战后回撤，冲锋列队加速并击飞，区域防守驱离会逼退入侵者 |
| 步兵 | 盾阵慢速减伤，突击快速近战，区域驻守分队巡防 |
| 弓兵 | 齐射列阵后同步射击，散射自由选敌，突击收弓换剑 |

橙色虚圈表示阵型溃散。按 M 撤离，连续脱战 6 秒重整。士气击溃时无法下令。

出征时若你没有选择工程兵，三名 AI 队友会各从自己的兵额中派出 20 人，分别建医疗站、防御塔和投石车。出征面板会显示分工。

工程营固定局预选三支工程队。等约 42 秒，按 1 再按 M 指定优先救援区域，按 2 看驻塔与士气恢复，按 3 再按 M 让投石车拆解、移动、重新部署。点击自己的设施血条也能选队。

## 本地运行

直接用浏览器打开仓库根目录的 `play.html`。修改源码后用 Node.js 重新打包，不需要安装 npm 依赖。

```sh
node prototype/march/pack.cjs
node --test prototype/march/*.test.js
node prototype/march/serve.cjs
```

本地服务地址为 [127.0.0.1:41736](http://127.0.0.1:41736/)。源码位于 `prototype/march`，使用本地 [Three.js](../prototype/march/vendor/THREE-LICENSE.txt)，不支持 WebGL 时自动切换为俯视模式。

GitHub Pages 从 `gh-pages` 分支根目录提供游戏。维护者更新时先打包、测试并提交 `main`，再运行 `node prototype/march/pages.cjs` 生成本地发布分支。核对后单独推送两个分支。
