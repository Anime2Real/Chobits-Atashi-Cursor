# Atashi 桌面版发布

普通分支推送和拉取请求只做检查，不创建 Release。网站仍沿用 GitHub Pages 从 main 的 docs 目录部署。

## 先演练

在 Actions → Desktop checks and tags → Run workflow 选择 main。它会通过与推送标签相同的入口启动 Desktop release，自动选择模拟版本。演练会实际提交 Apple 公证、检查三个包并生成临时下载页。它不会创建标签、上传安装包、修改 main 或发布 Release。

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

## 验收与恢复

在 Actions 中先看 Desktop checks and tags，再看 Desktop release。第一个任务成功只表示请求已发送。

1. macOS arm64 运行原生自检、Developer ID 签名、公证、装订和 Gatekeeper 检查。Windows x64 ZIP 和 Ubuntu amd64 DEB 在 Linux 上交叉打包，验证架构、版本、资源和权限。两者未签名，仍需实机测试。
2. 三包验证通过后，发布任务汇总 SHA-256，创建草稿，逐个比对 GitHub 返回的文件名和摘要。通过后才公开 Release。公开仓库中的中间构建产物可由读者下载，保留一天。
3. 机器人推送版本清单、说明和静态页面到 main，触发 Pages 构建并检查三个线上链接。请在下一次开发前拉取这个提交。
4. 构建失败时查看失败步骤并重跑。已有同名草稿时先核实来源和校验值，流程不会覆盖它。已公开的版本不要移动标签或重复发布。如果发布成功但页面更新失败，检查机器人提交和 Pages 构建记录。提交已推送时重跑 Pages 即可。若 main 在发布时前进，核实新版本已公开后，从最新 main 运行 `npm ci --ignore-scripts` 和 `python3 scripts/release.py site 已发布的标签`，检查差异并提交生成的页面与版本文件。
