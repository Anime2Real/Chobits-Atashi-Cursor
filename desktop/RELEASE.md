# Atashi 桌面版发布

普通分支推送和拉取请求只做检查，不创建 Release。网站仍沿用 GitHub Pages 从 main 的 docs 目录部署。

## 先演练

在 Actions → Desktop checks and tags → Run workflow 选择 main。它会通过与推送标签相同的入口启动 Desktop release，自动选择模拟版本。演练会实际提交 Apple 公证、在自托管签名机上完成 Windows Certum 签名与解压验签、检查三个包并生成临时下载页。它不会创建标签、把安装包上传到 Release、修改 main 或发布 Release。各平台的中间包和最终包作为 Actions 产物保留 1 天，公开仓库的读者可以下载。

## 正式操作

先把要发布的代码和测试合并到 main。拉取最新提交，检查工作区干净，并确认 HEAD 与 origin/main 相同。以下示例会真正公开候选版，运行前请替换成计划的版本号。

```sh
git switch main
git pull --ff-only origin main
git status --short
git tag -a v3.0.0-rc.3 -m 'Atashi 3.0 RC3'
git push origin refs/tags/v3.0.0-rc.3
```

- `vX.Y.Z-alpha.N`、`vX.Y.Z-beta.N`、`vX.Y.Z-rc.N` 为预发行版，N 从 1 开始。例如 `v3.0.0-rc.3`。
- `vX.Y.Z` 为正式版并标为 Latest，例如 `v3.0.0`。每次只推一个版本标签。版本必须高于已发布的 macOS 版本。
- 不用修改 Info.plist、Windows 资源或下载链接。标签决定三个包的版本，内部构建号递增。网站的 Web 版本独立。
- 标签事件只负责测试并请求 main 上的构建。只有 main 的签名任务使用 apple-signing 环境。标签提交与 main 不一致时停止。请等页面更新完成再合并下一次变更。

## 发布渠道与镜像

- `vX.Y.Z-alpha.N`、`-beta.N` 和 `-rc.N` 发布为 Pre-release，仅提交构建号和应用版本到 Info.plist。稳定版下载清单、README、Pages 和 COS 保持不变。
- `vX.Y.Z` 发布为 Latest，更新下载页面并验证三个下载链接。每个版本提供 `release.json` 和 `SHA256SUMS`，发布前对照 GitHub 草稿逐个验证 SHA-256。
- 稳定版镜像使用 Actions 的 `COS_SECRET_ID`、`COS_SECRET_KEY`，目标为 `chobits-1302548221` 桶的 `chobits/updates/cursor/` 前缀，区域为 `ap-shanghai`。仅授予该前缀所需的上传与分片权限。三个文件均通过公网 SHA-256 校验后，工作流在对应 GitHub Release 说明中追加国内下载链接。
- 在 Mirror Cursor installers 留空标签可以在线验证 COS 权限。测试仅在 Cursor 前缀下上传一个分片，核对 ETag 后中止，不生成公开对象。可用 `node --test scripts/cos/test-upload.mjs` 离线检查分片与失败清理逻辑。
- 镜像失败时单独运行 Mirror Cursor installers，输入原始稳定版标签。镜像任务不移动 Latest，也不会重复追加链接。

本地验证运行 `npm test`、`python3 -B scripts/test_release.py` 和 `bash scripts/test_publish.sh`。最后一项在临时 Git 仓库中模拟发布。

## 验收与恢复

在 Actions 中先看 Desktop checks and tags，再看 Desktop release。第一个任务成功只表示请求已发送。

1. macOS arm64 运行原生自检、Developer ID 签名、公证、装订和 Gatekeeper 检查。Ubuntu amd64 DEB 在 Linux 上交叉打包并验证架构、版本、资源和权限，按 Linux 惯例不做代码签名，随包提供 SHA-256 校验。Windows x64 先在 Linux 交叉打包并修改图标与版本信息，再交给 label 为 `windows-sign` 的自托管签名机（SimplySignAuto HTTP API）对包内全部 `.exe` / `.dll` 签名，压缩 ZIP 后重新解压逐个执行 `signtool verify /pa` 并核对签名状态、证书序列号与可信时间戳，最后把签名后的 ZIP 交给发布任务。

## Windows 签名配置

- 自托管签名机复用 Mascot / LiveTalk 的 Windows 服务器（Certum SimplySignAuto），runner 目录 `C:\actions-runner-atashi`，标签 `windows-sign`，服务以 `NT AUTHORITY\SYSTEM` 运行。job 还绑定只允许 `main` 分支的 `windows-signing` environment，并在 workflow 内再次校验 ref 与提交 SHA。
- 签名不需要向 GitHub Secrets 写入证书或密码。脚本 `desktop/portable/sign-windows.mjs` 只读取服务器本机的 `C:\ProgramData\SimplySignAuto\ci-sign.json`（仅管理员/SYSTEM 可读），调用 `http://127.0.0.1:7080/v1/sign?waitSeconds=120`。签名前若文件已有嵌入签名（如 `d3dcompiler_47.dll`）会先 `signtool remove /s` 剥签，确保 Certum 证书是唯一主签名。
- SimplySignAuto 空闲时不做后台登录，`GET /v1/health/ready` 在空闲时返回 503（`LOGIN_REQUIRED`）属正常行为；收到 `/v1/sign` 请求时会自动拉起 session 1（`SimplySignAgent` 会话）的 SimplySignDesktop 并按需登录。不要在服务器上用交互式 RDP 登录 Administrator 并启动 SimplySignDesktop（会抢占会话导致桌面端跑错会话）。若签名接口报错，先用 SSH 检查 `SimplySignAuto.Service` 与 SimplySignDesktop 是否在 `SimplySignAgent` 会话运行。
- Windows 与 Ubuntu 的 SHA-256 在 `publish` 下载全部最终产物后统一生成 `SHA256SUMS`，避免混入签名前的旧哈希。Windows 目前仍未经真机实测；macOS 与 Ubuntu 仍按原流程。
2. 三包验证通过后，发布任务汇总 SHA-256，创建草稿，逐个比对 GitHub 返回的文件名和摘要。通过后才公开 Release。公开仓库中的中间构建产物可由读者下载，保留一天。
3. 仅正式版由机器人推送版本清单、说明和静态页面到 main，触发 Pages 构建并检查三个线上链接。请在下一次开发前拉取这个提交。
4. 构建失败时查看失败步骤并重跑。已有同名草稿时先核实来源和校验值，流程不会覆盖它。已公开的版本不要移动标签或重复发布。如果发布成功但页面更新失败，检查机器人提交和 Pages 构建记录。提交已推送时重跑 Pages 即可。若正式版发布时 main 前进，核实新版本已公开后，从最新 main 运行 `npm ci --ignore-scripts` 和 `python3 scripts/release.py site 已发布的标签`，检查差异并提交生成的页面与版本文件。

## Windows 签名机串行调度

Mascot（含签名冒烟测试）、LiveTalk 和 Cursor 的 Windows 作业共用一台签名机。
各仓库的 `concurrency` 仅约束本仓库。跨仓库互斥由检出前的
`Wait for shared Windows signing host` 步骤执行。所有 `windows-sign` Runner
必须在同一台机器上，并能读写受限目录 `%ProgramData%\SimplySignAuto`。

- 通过独占打开 `desktop-signing.gate` 串行读写 `desktop-signing.json`，用
  `Runner.Worker.exe` 的 PID 和启动时间识别持有者。锁覆盖检出、构建、签名、上传和清理。
- 作业退出、取消或机器重启后，下一个作业自动接管。磁盘上的旧记录可以保留，请勿在运行中手工删除。
- 等待者每 10 秒检查一次，最多等 175 分钟。日志中搜索 `Signing slot` 可查持有者、等待秒数和进入时间。
  GitHub 会把等待的作业显示为运行中。验证并发时应比较获得锁的时间与上一个作业的结束时间。
- 增加签名工作流或修改锁协议时，保持三个仓库的首个 Windows 步骤一致。旧提交中的工作流不会自动使用此锁。
