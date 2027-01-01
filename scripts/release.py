"""Prepare identical desktop versions on all runners, and check the release files."""
import hashlib
import json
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
    if version(tag) <= version(old['mac']):
        raise ValueError('Release must be newer than the published version')
    info = plistlib.loads(plist.read_bytes())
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
    for path in map(Path, ['README.md','desktop/README.md','desktop/portable/README.md']):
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
    if f'/tag/{tag}"' not in html or 'Windows / Ubuntu · 预览版 2 · 未签名' in html.split('<nav aria-label="桌面版下载"')[-1].split('</nav>')[0]:
        raise ValueError('Incorrect guide or version')
    Path('dist/notes.md').write_text(f"""## Atashi {tag} · macOS / Windows / Ubuntu

[中文](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=zh) · [English](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=en) · [日本語](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja)

**macOS 14+ · Apple Silicon** — Developer ID 签名，已获 Apple 公证。退出旧版，解压后将 Atashi.app 拖入「应用程序」。
Signed with Developer ID and notarized by Apple. Quit the previous version, unzip and move Atashi.app to Applications.
Developer ID 署名・Apple 公証済み。旧版を終了し、展開した Atashi.app を「アプリケーション」に移動してください。

**Windows x64 / Ubuntu amd64** — 未签名、未经实机测试。Unsigned and untested on target hardware. 未署名・実機未検証。
- Windows · 完整解压 / Extract the entire ZIP / ZIP をすべて展開 → `Atashi/Atashi.exe`
- Ubuntu · X11 / Wayland (window mode) · `sudo apt install ./Atashi-{tag}-Ubuntu-amd64.deb`

**SHA-256** · Compare your file with `SHA256SUMS` using `shasum -a 256`, `sha256sum` or PowerShell `Get-FileHash`.
""")


def collect(tag, folder):
    version(tag)
    files = [f'Atashi-{tag}-{target}' for target in targets]
    expected = {}
    for report in [folder/(files[0]+'.sha256'),folder/'SHA256SUMS']:
        for line in report.read_text().splitlines():
            digest, name = line.split('  ')
            if name in expected or name not in files:
                raise ValueError('Unexpected checksum entry')
            expected[name] = digest
    for name in files:
        path = folder/name
        if not path.stat().st_size or hashlib.sha256(path.read_bytes()).hexdigest() != expected[name]:
            raise ValueError('Bad checksum for '+name)
    (folder/'SHA256SUMS').write_text(''.join(f'{expected[name]}  {name}\n' for name in files))


if __name__ == '__main__':
    action, tag = sys.argv[1:]
    if action == 'plan':
        current = json.loads(manifest.read_text())['mac']
        if not tag:
            major,minor,patch,stage,n = version(current)
            tag = f'v{major}.{minor}.{patch}-rc.{n+1}' if stage == 2 else f'v{major}.{minor}.{patch+1}-rc.1'
        stamp(tag)
        print('tag='+tag)
    elif action == 'collect':
        collect(tag,Path('dist/release'))
    else:
        {'stamp':stamp,'site':site}[action](tag)
