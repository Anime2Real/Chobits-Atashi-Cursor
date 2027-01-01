"""Prepare identical desktop versions on all runners, and check the release files."""
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import subprocess
import sys

plist = Path('desktop/Info.plist')
manifest = Path('desktop/downloads.json')
targets = ('macOS-arm64.zip', 'Windows-x64.zip', 'Ubuntu-amd64.deb')


def version(tag):
    n = r'(0|[1-9][0-9]{0,4})'
    match = re.fullmatch(r'v' + r'\.'.join([n]*3) + r'(?:-(alpha|beta|rc)\.([1-9][0-9]{0,4}))?', tag)
    if not match:
        raise ValueError('Use vX.Y.Z or vX.Y.Z-{alpha,beta,rc}.N')
    major, minor, patch, stage, serial = match.groups()
    parts = tuple(map(int, (major, minor, patch)))
    if max(parts) > 65535:
        raise ValueError('Invalid Windows version')
    return (*parts, ('alpha','beta','rc',None).index(stage), int(serial or 0))


def stamp(tag):
    old = json.loads(manifest.read_text())
    info = plistlib.loads(plist.read_bytes())
    if version(tag) <= max(version(old['mac']), version('v'+info['AtashiRelease'])):
        raise ValueError('Release must be newer than the published version')
    info['AtashiRelease'] = tag[1:]
    info['CFBundleShortVersionString'] = tag[1:].split('-')[0]
    info['CFBundleVersion'] = str(int(info['CFBundleVersion'])+1)
    if int(info['CFBundleVersion']) > 65535:
        raise ValueError('Windows build number overflow')
    plist.write_bytes(plistlib.dumps(info,sort_keys=False))
    return old


def site(tag):
    old = stamp(tag)
    manifest.write_text(json.dumps(dict(mac=tag,portable=tag),indent=2)+'\n')
    for path in map(Path, ['README.md','README.ja.md','README.en.md','desktop/README.md','desktop/portable/README.md']):
        text = path.read_text()
        # Match whole tags only, so rc.2 cannot change rc.20.
        pattern = '|'.join(map(re.escape, old.values()))
        text = re.sub(r'(?<![\w.])(' + pattern + r')(?![\w.])', tag, text)
        path.write_text(text)
    subprocess.run(['node','build.mjs','--pages-only'],check=True)
    html = Path('docs/index.html').read_text()
    for target in targets:
        if html.count(f'/download/{tag}/Atashi-{tag}-{target}"') != 1:
            raise ValueError('Missing or duplicate link: '+target)
    nav = html.split('<nav aria-label="桌面版下载"')[-1].split('</nav>')[0]
    if f'/tag/{tag}"' not in html or 'Windows 已代码签名 · Ubuntu 未签名（附 SHA-256）' not in nav or '预览版 2' in nav:
        raise ValueError('Incorrect guide or version')
    Path('dist/notes.md').write_text(f"""## Atashi {tag} · macOS / Windows / Ubuntu

[中文](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=zh) · [English](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=en) · [日本語](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja)

**macOS 14+ · Apple Silicon** — Developer ID 签名，已获 Apple 公证。退出旧版，解压后将 Atashi.app 拖入「应用程序」。
Signed with Developer ID and notarized by Apple. Quit the previous version, unzip and move Atashi.app to Applications.
Developer ID 署名・Apple 公証済み。旧版を終了し、展開した Atashi.app を「アプリケーション」に移動してください。

**Windows x64** — 已由 Certum 个人代码签名证书签名（含 RFC3161 可信时间戳），尚未在 Windows 实机测试。证书信誉积累期间 SmartScreen 可能提示「Windows 已保护你的电脑」，点击「更多信息」→「仍要运行」即可。解压后可在 PowerShell 运行 `Get-AuthenticodeSignature .\\Atashi\\Atashi.exe` 确认状态为 `Valid`。
Code-signed with a Certum individual certificate (RFC3161 timestamped) and not yet tested on target hardware. While SmartScreen reputation builds, click "More info" → "Run anyway". Verify with `Get-AuthenticodeSignature` after extracting.
Certum 個人証明書で署名（RFC3161 タイムスタンプ付き）・実機未検証。SmartScreen の表示が出た場合は「詳細情報」→「それでも実行」をクリックしてください。
- Windows · 完整解压 / Extract the entire ZIP / ZIP をすべて展開 → `Atashi/Atashi.exe`

**Ubuntu amd64** — 按 Linux 惯例未做代码签名，提供 SHA-256 校验，尚未在 Ubuntu 实机测试。Unsigned (standard on Linux) with SHA-256 checksums; untested on target hardware. 未署名（SHA-256 チェックサム付き）・実機未検証。
- Ubuntu · X11 / Wayland (window mode) · `sudo apt install ./Atashi-{tag}-Ubuntu-amd64.deb`

**SHA-256** · Compare your download with `SHA256SUMS` using `shasum -a 256 -c`, `sha256sum -c` or PowerShell `Get-FileHash`. macOS also includes `Atashi-{tag}-macOS-arm64.zip.sha256`.
""")


def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as src:
        for chunk in iter(lambda: src.read(1024*1024), b''):
            h.update(chunk)
    return h.hexdigest()


def collect(tag, folder):
    version(tag)
    files = [f'Atashi-{tag}-{target}' for target in targets]
    for name in files:
        path = folder/name
        if not path.is_file():
            raise FileNotFoundError(str(path))
        if not path.stat().st_size:
            raise ValueError('Empty release file: '+name)
    expected = {name: sha256(folder/name) for name in files}
    sidecar = (folder/(files[0]+'.sha256')).read_text().splitlines()
    if len(sidecar) != 1 or '  ' not in sidecar[0]:
        raise ValueError('Unexpected macOS checksum sidecar')
    digest, name = sidecar[0].split('  ')
    if name != files[0] or digest != expected[files[0]]:
        raise ValueError('macOS checksum sidecar does not match archive')
    repo = os.environ.get('GITHUB_REPOSITORY', 'Anime2Real/Chobits-Atashi-Cursor')
    assets = []
    for name, platform, arch in zip(files, ('macos','windows','linux'), ('arm64','x64','x64')):
        assets.append(dict(name=name, platform=platform, arch=arch, size=(folder/name).stat().st_size,
                           sha256=expected[name], signed=platform != 'linux',
                           url=f'https://github.com/{repo}/releases/download/{tag}/{name}'))
    channel = tag.split('-')[1].split('.')[0] if '-' in tag else 'stable'
    report = dict(tag=tag, version=tag[1:], channel=channel, commit=os.environ.get('GITHUB_SHA'), assets=assets)
    (folder/'release.json').write_text(json.dumps(report, indent=2)+'\n')
    for extra in (files[0]+'.sha256', 'release.json'):
        expected[extra] = sha256(folder/extra)
    (folder/'SHA256SUMS').write_text(''.join(f'{value}  {name}\n' for name, value in expected.items()))


if __name__ == '__main__':
    action, tag = sys.argv[1:]
    if action == 'plan':
        current = 'v'+plistlib.loads(plist.read_bytes())['AtashiRelease']
        if not tag:
            major,minor,patch,stage,n = version(current)
            tag = f'v{major}.{minor}.{patch}-rc.{n+1}' if stage == 2 else f'v{major}.{minor}.{patch+1}-rc.1'
        stamp(tag)
        print('tag='+tag)
    elif action == 'collect':
        collect(tag,Path('dist/release'))
    else:
        {'stamp':stamp,'site':site}[action](tag)
