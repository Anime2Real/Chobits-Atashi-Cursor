# Chobits · Atashi Cursor

让《人形电脑天使心》中的 Atashi 追着你的鼠标跑。移动鼠标引导五角星，停下让她抱住星星，轻点画面让她跳起来。

**[在线试玩 3D 版](https://anime2real.github.io/Chobits-Atashi-Cursor/)** · [二维绘本版](https://anime2real.github.io/Chobits-Atashi-Cursor/v1/) · [所有版本](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases)

![Atashi 绕着星星奔跑的 3D 演示](media/orbit.gif)

## 选择版本

| 版本 | 体验 | 离线下载 |
| --- | --- | --- |
| V2 · Three.js | 360° 转身、长耳摆动、环绕演示，需要 WebGL 2 | [Atashi-v2.0.0.html](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v2.0.0/Atashi-v2.0.0.html) |
| V1 · Canvas 2D | 绘本风格、姿态预览、晨光与夜色 | [Atashi-v1.0.0.html](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v1.0.0/Atashi-v1.0.0.html) |

下载任一 HTML 文件，用浏览器打开即可离线游玩。角色在网页内跟随鼠标。V2 打开时自动演示，移动鼠标即可接管。也可以通过底部按钮切换模式、调整角色大小。

## 本地开发

安装 Node.js 22 或更高版本后，在仓库根目录运行以下命令。

```sh
npm ci
npm test
npm run build
```

二维版源码位于 `src/v1`。三维版位于 `src/v2`，其中 `model.js` 构建模型，`rig.js` 控制姿态和双耳，`motion.mjs` 控制跟随与转向。构建后直接打开 `docs/index.html` 即可预览。

GitHub Pages 使用 `main` 分支的 `docs/`。修改源码后，请重新构建并一起提交更新后的页面。离线单文件生成在 `dist/`，作为对应版本的 Release 附件。

## 致谢

追随与转向设计参考 [Cat Cursor](https://github.com/brocketdesign/cat-cursor)。三维渲染使用 [Three.js](https://threejs.org/)，其许可声明随构建产物分发。

本项目是基于 CLAMP《人形电脑天使心》的非官方同人作品。角色及原作相关权利归原权利人所有。
