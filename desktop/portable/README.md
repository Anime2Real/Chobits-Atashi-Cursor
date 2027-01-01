# Atashi 3.0 桌面版安装与验证

三个包均包含角色、音效和渲染所需资源，安装后可离线运行。macOS 使用原生 AppKit 与 WebKit。Windows 和 Ubuntu 预览版 2内置 Electron 45.8.3，体积较大。三个版本都已包含手部描边修正。

## macOS 14 及以上 · Apple Silicon

退出旧版，解压 `Atashi-v3.0.0-rc.2-macOS-arm64.zip`，拖入「应用程序」。从菜单栏星形图标管理。RC2 已使用 Developer ID 签名并通过 Apple 公证。

## Windows x64

将 `Atashi-v3.0.0-preview.2-Windows-x64.zip` 完整解压，再打开 Atashi 文件夹中的 `Atashi.exe`，请保留旁边的资源文件。预览包没有代码签名。右键点击系统托盘图标管理或退出。若需窗口模式，先退出，再运行同目录的「窗口模式.cmd」。

## Ubuntu amd64

在下载目录中运行

```sh
sudo apt install ./Atashi-v3.0.0-preview.2-Ubuntu-amd64.deb
```

从应用菜单打开 Atashi。卸载时运行 `sudo apt remove atashi`。安装包包含 Electron 的 chrome-sandbox 辅助程序，随包安装为 root 所有的 setuid 可执行文件。

- X11 会话支持透明桌面跟随，需要支持合成的桌面环境。使用系统托盘菜单管理。若没有托盘图标，再次启动 Atashi 可调出菜单。
- Wayland 会话自动打开独立窗口，在窗口内追星、点击和滚动。若需要跨应用跟随，可在提供 Xorg 的系统上选择 Xorg 登录会话。
- 查看会话类型可运行 `echo "$XDG_SESSION_TYPE"`。若透明窗口显示异常，退出后运行 `/opt/atashi/atashi --windowed`。

## 预览版的功能范围

Windows 与 Ubuntu X11 桌面模式支持追星、抱星、入睡、跨屏定位、点击穿透、定时隐藏及外观与音效设置。菜单可触发跳跃和抛星。系统指针保持可见，不监听全局按键或滚轮。暂未移植 macOS 的登录启动、自动全屏避让和光标替换功能。窗口模式使用独立的网页交互界面。

## 本地校验与测试

可用 `shasum -a 256 -c SHA256SUMS` 或 `sha256sum -c SHA256SUMS` 校验 Windows 和 Ubuntu 的 Preview 2 包。macOS RC2 请使用随包发布的 .zip.sha256 文件。Windows PowerShell 可运行 `Get-FileHash .\Atashi-v3.0.0-preview.2-Windows-x64.zip` 并与 SHA256SUMS 比较。

已在 Mac 上运行原生版自检和 Electron 45.5.0 的透明、窗口两种模式自检。Windows 和 Ubuntu 包已核对架构与资源，仍需在目标系统验证实际运行。退出已有实例后，在 Windows 的 Atashi 文件夹中运行 `.\Atashi.exe --check`，或在 Ubuntu 运行 `/opt/atashi/atashi --check`。自检通过返回 0。另需人工验证点击穿透、跨屏缩放、托盘显示和唤醒。

## 从源码打包

使用 Node.js 22.12+、Python 3.9+、curl 和 ar，在 macOS 或 Linux 仓库根目录运行

```sh
npm ci
npm test
npm run package:portable
```

首次打包会从 Electron 官方 GitHub Releases 下载两个 x64 运行时，并检查固定的 SHA-256。输出目录为 `dist/platforms`。macOS 原生版在 Mac 上另用 `npm run desktop` 和 `bash desktop/verify.sh` 构建验证。
