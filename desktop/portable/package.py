"""Package official x64 Electron builds on a macOS or Linux build host."""
from pathlib import Path
import hashlib, json, shutil, subprocess, tarfile, tempfile, zipfile

cache = Path('dist/platform-cache')
out = Path('dist/platforms')
cache.mkdir(exist_ok=True)
out.mkdir(exist_ok=True)
version = json.loads(Path('dist/portable/package.json').read_text())['version']
electron = '45.8.3'
# electron@45.8.3/checksums.json
hashes = {
    'linux': '274b637d90afc70e027efac2423161769b4ccc953c3af248d0287af6e6fe5d4c',
    'win32': 'ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600'
}

def sha(path):
    h = hashlib.sha256()
    with path.open('rb') as src:
        for block in iter(lambda: src.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()

def populate(os, dest):
    name = f'electron-v{electron}-{os}-x64.zip'
    archive = cache / name
    if not archive.exists() or sha(archive) != hashes[os]:
        url = f'https://github.com/electron/electron/releases/download/v{electron}/{name}'
        subprocess.run(['curl','-fLsS','--retry','3',url,'-o',archive],check=True)
    if sha(archive) != hashes[os]:
        raise ValueError('Electron checksum mismatch: '+name)
    with zipfile.ZipFile(archive) as z:
        z.extractall(dest)
    (dest/'resources/default_app.asar').unlink()
    shutil.copytree('dist/portable',dest/'resources/app')

def windows(root):
    dest = root/'Atashi'
    populate('win32',dest)
    exe = dest/'Atashi.exe'
    (dest/'electron.exe').rename(exe)
    subprocess.run(['node','desktop/portable/windows.mjs',exe],check=True)
    (dest/'窗口模式.cmd').write_bytes(b'@start "" "%~dp0Atashi.exe" --windowed\r\n')
    result = out/f'Atashi-v{version}-Windows-x64.zip'
    with zipfile.ZipFile(result,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        for f in sorted(dest.rglob('*')):
            if f.is_file():
                z.write(f,f.relative_to(root))
    return result

def pack(folder,archive):
    def metadata(item):
        item.uid=item.gid=0
        item.uname=item.gname='root'
        item.mode=0o755 if item.isdir() or item.name.endswith(('/atashi','/chrome_crashpad_handler')) else 0o644
        if item.name=='./opt/atashi/chrome-sandbox':
            item.mode=0o4755
        return item
    with tarfile.open(archive,'w:gz',format=tarfile.GNU_FORMAT,compresslevel=5) as t:
        t.add(folder,arcname='.',filter=metadata)

def ubuntu(root):
    data = root/'data'
    dest = data/'opt/atashi'
    populate('linux',dest)
    (dest/'electron').rename(dest/'atashi')
    launcher = data/'usr/share/applications/atashi.desktop'
    launcher.parent.mkdir(parents=True)
    launcher.write_text('''[Desktop Entry]
Name=Atashi
Type=Application
Exec=/opt/atashi/atashi
Icon=/opt/atashi/resources/app/icon.png
Terminal=false
Categories=Utility;
Actions=Window;

[Desktop Action Window]
Name=Window mode
Name[zh_CN]=窗口模式
Exec=/opt/atashi/atashi --windowed
''')
    control = root/'control'
    control.mkdir()
    size = sum(p.stat().st_size for p in dest.rglob('*') if p.is_file())//1024
    debver = version.replace('-','~')
    (control/'control').write_text(f'''Package: atashi
Version: {debver}
Architecture: amd64
Section: utils
Priority: optional
Maintainer: Anime2Real <Anime2Real@users.noreply.github.com>
Installed-Size: {size}
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libxss1, libxtst6, libgbm1, libasound2 | libasound2t64, libnotify4, libatspi2.0-0 | libatspi2.0-0t64, libxkbcommon0, libdrm2, libx11-xcb1, libxrandr2
Recommends: libayatana-appindicator3-1
Description: Atashi desktop companion
 A cursor-following 3D companion for X11 with a window mode for Wayland.
''')
    (root/'debian-binary').write_bytes(b'2.0\n')
    pack(control,root/'control.tar.gz')
    pack(data,root/'data.tar.gz')
    result=out/f'Atashi-v{version}-Ubuntu-amd64.deb'
    # Debian packages use short-name Unix ar members in this exact order.
    with result.open('wb') as deb:
        deb.write(b'!<arch>\n')
        for name in ('debian-binary','control.tar.gz','data.tar.gz'):
            src=root/name
            length=src.stat().st_size
            deb.write(f'{name:<16}{0:<12}{0:<6}{0:<6}100644  {length:<10}`\n'.encode())
            with src.open('rb') as stream:
                shutil.copyfileobj(stream,deb)
            if length%2:
                deb.write(b'\n')
    return result

for build in (windows,ubuntu):
    with tempfile.TemporaryDirectory() as tmp:
        package=build(Path(tmp))
        print(package,sha(package),flush=True)
