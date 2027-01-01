# Chobits · Atashi Cursor

让《人形电脑天使心》中的 Atashi 追着你的鼠标跑。移动鼠标引导五角星，停下让她抱住星星，轻点画面让她跳起来。

**[在线试玩 V2.4](https://anime2real.github.io/Chobits-Atashi-Cursor/)** · [二维绘本版](https://anime2real.github.io/Chobits-Atashi-Cursor/v1/) · [所有版本](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases)

点击右上角的「月夜」，就能在星光下追着星星跑。音效默认关闭，点击「音效关」即可开启。跳跃、抱星、轻抚、眩晕和抛星都有声音，落地保持安静。

![Atashi 在晨曦和月夜中追逐星光](media/glow.gif)

点击「互动演示」，约 13 秒就能看完四种互动。选择「自由追星」后，可以自己试试。

| 鼠标操作 | Atashi 的反应 |
| --- | --- |
| 轻轻左右往返几次 | 眯眼歪头，身旁飘起爱心 |
| 快速左右摇晃 | 晕乎乎地坐下，头顶绕着小星星 |
| 按住左键拖动 | 伸手去够星星 |
| 滚动滚轮 | 把星星旋转着抛起再接住 |

![Atashi 鼠标手势与互动演示](media/gestures.gif)

点击底部的「待机演示」，约 12 秒就能看完抱星、坐下、晃脚、入睡和苏醒的全过程。自由追星时，Atashi 会在抱稳星星约 8 秒后坐下，约 30 秒后入睡。移动鼠标就能唤醒她。

![Atashi 抱星、坐下、入睡与苏醒](media/rest.gif)

## 选择版本

| 版本 | 体验 | 离线下载 |
| --- | --- | --- |
| V2.4 · Three.js | 晨曦与月夜、星光拖尾、手势互动和可选音效，需要 WebGL 2 | [Atashi-v2.4.0.html](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v2.4.0/Atashi-v2.4.0.html) |
| V1 · Canvas 2D | 绘本风格、姿态预览、晨光与夜色 | [Atashi-v1.0.0.html](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v1.0.0/Atashi-v1.0.0.html) |

下载任一 HTML 文件，用浏览器打开即可离线游玩。角色在网页内跟随鼠标。V2 打开时自动演示，移动鼠标即可接管。也可以通过底部按钮切换模式、调整角色大小。

## 本地开发

安装 Node.js 22 或更高版本后，在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm run build
```

二维版源码位于 `src/v1`。三维版位于 `src/v2`，其中 `model.js` 构建模型，`rig.js` 控制姿态，`ears.mjs` 模拟双耳，`gait.mjs` 控制步态和裙摆，`motion.mjs` 控制跟随与转向，`rest.mjs` 控制待机动作和表情，`gestures.mjs` 识别鼠标手势并控制互动反馈。构建后直接打开 `docs/index.html` 即可预览。

GitHub Pages 使用 `main` 分支的 `docs/`。修改源码后，请重新构建并一起提交更新后的页面。离线单文件生成在 `dist/`，作为对应版本的 Release 附件。

## 致谢

追随与转向设计参考 [Cat Cursor](https://github.com/brocketdesign/cat-cursor)。三维渲染使用 [Three.js](https://threejs.org/)，其许可声明随构建产物分发。

本项目是基于 CLAMP《人形电脑天使心》的非官方同人作品。角色及原作相关权利归原权利人所有。
