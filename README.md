# 重力迷宫

[在线试玩](https://cygra.github.io/tilt-maze-prototype/)

让钢珠从直尺左上角出发，滚进右下角的旗洞。三关的格子依次为 **6 × 15、8 × 20、10 × 25**，最短路线分别要走 35、58、85 步。倾斜时，透明盖板和钢珠的反光会随之移动。右侧的 0–20 cm 刻度随画面缩放，仅作装饰。

游戏画面只保留直尺和右上角的 **ⓘ**。入洞后可以进入下一关或重玩。点 ⓘ 暂停游戏和计时，可以直接选关、查看成绩和玩法说明，也可以切换操控方式、重新校准、开关音效或重开。点关闭、弹层外的空白处或按 Esc 即可继续。

- **重力**　每次打开页面都会尝试读取手机的重力数据并校准。让屏幕略朝上，握稳手机。部分浏览器需要先点「允许运动访问并校准」。校准完成后，哪边放低，钢珠就往哪边滚。
- **退出校准**　随时点「退出校准，改用滑动」或按 Esc，直接用手指或鼠标玩。设备没有传感器或首次读取超时会自动切到滑动。想再试一次时，点 ⓘ 选择「重力」并按下方的校准按钮。
- **滑动**　在直尺或空白处用手指或鼠标按住拖动。拖得越远，倾角越大。松手后直尺回正，钢珠靠惯性滑行。
- **收星**　第三关有 5 颗金星，部分藏在岔路里。碰到星星时会迸出星光，尺头也会点亮一颗星。收星是额外挑战，没集齐也能过关。开启系统的「减少动态效果」后，星光会变成短暂的柔光。
- **成绩**　各关的最佳用时分别保存在当前浏览器中。原直尺的成绩沿用为第一关成绩。暂停和切换操控方式都会保留球位、用时和已收集的星星，重开或换关会重置本次进度。

## 本地运行与检查

从仓库根目录运行 `python3 -m http.server 8000 --directory dist`，打开 [localhost:8000](http://localhost:8000/)。手机访问时请使用 HTTPS 地址，以便浏览器提供运动传感器接口。浏览器可能要等到首次交互后才允许播放声音。

- 使用 Node.js 20 或更新版本执行 `npm test`，检查三关直尺的 28 条路线、集齐 5 颗星的路线、碰撞、投影、反光和手势。原有八关的 51 条路线仍会参加回归测试。
- 安装 Google Chrome，执行 `npm ci` 和 `npm run test:ui` 检查网页交互、声音和屏幕布局。截图写入 `artifacts/`。传感器读数由测试模拟。
- 执行 `npm run test:startup` 检查发布版在其他资源全部不可用时能否仅凭 HTML 绘制三关，并验证启动报错后的重新加载。启动失败时，页面会显示错误信息，点「重新加载」可用新地址重新请求页面。
- 原有八关及成绩暂时保留。移除 `dist/index.html` 中 `#scene` 的 `data-ruler-only` 属性即可恢复选关入口。本地界面测试会单独验证这项配置。
- 本地开发仍可直接使用 `dist/`。推送到 `main` 后，GitHub Actions 安装依赖、运行 `npm test` 和 `npm run build:pages`，发布 `artifacts/pages/`。发布版将启动脚本和样式内嵌到同一个 HTML 中，避免手机混用不同版本的缓存。音效仍在首次交互后加载。

## TapTap Play · tilt maze

[在 TapTap Play 上玩 tilt maze](https://play.taptap.com/g/44us9z-tilt-maze)

平台版源码在 `taptap/`，发布目录为 `artifacts/taptap/`。三关布局、碰撞、重力校准、滑动、音效和收星动画与网页版共用。演示用模拟的手机倾角驱动第一关，底部小手机和箭头显示倾斜方向，演示期间不访问传感器。点「开玩」后从起点独立计时。收到重力数据后，画面会显示校准进度条。此时也可以直接拖动切到滑动模式。点 ⓘ 可以切换操控方式或重新校准。电脑上也能用方向键和 WASD。

- `npm run bake:taptap` 用 Chrome 把直尺的静态部分和封面绘制到 `taptap/art/`。修改关卡、刻度或材质后重新执行。演示路线在 `taptap/demo.js`，修改第一关后请用 `npm test` 确认它仍能入洞。
- `npm run build:taptap` 生成包含中英文文案的独立发布包。构建会保留已有的隐藏文件。平台存档只记录各关最佳用时与音效开关，演示不会写入成绩。
- `npm run test:taptap` 在本地沙箱模拟平台消息，检查校准、授权拒绝、切换语言、停表、真实拖动通关和收齐五颗星。加 `-- --quick` 可跳过通关测试。截图保存在 `artifacts/taptap-test/`。模拟的传感器数据无法验证真机方向和权限弹窗。
- 从[官方创作指南](https://play.taptap.com/create/)下载命令行工具到 `artifacts/taptap-play.mjs`。在仓库根目录分别运行 `node artifacts/taptap-play.mjs check artifacts/taptap`、`node artifacts/taptap-play.mjs dev artifacts/taptap` 和 `node artifacts/taptap-play.mjs quality artifacts/taptap --json`。完整检测会在游戏包内的隐藏目录生成报告，该目录不会上传。
- 默认构建首次从 `taptap/.taptap-play.json` 恢复公开作品的绑定，后续构建保留 CLI 的工作副本。更新前用 `node artifacts/taptap-play.mjs status --dir artifacts/taptap` 核对作品和线上版本。确认新版生效后，把 `artifacts/taptap/.taptap-play.json` 复制回 `taptap/`，让下次构建沿用新的版本号。
- 社区版发布后会公开。推荐申请与社区版分开，针对具体版本，可用 `node artifacts/taptap-play.mjs recommend status --dir artifacts/taptap` 或在[我的社区作品](https://play.taptap.com/works)查看进度。
