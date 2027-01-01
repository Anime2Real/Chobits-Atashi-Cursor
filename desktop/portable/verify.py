"""Check both distribution archives without executing target binaries."""
from pathlib import Path
import hashlib, json, struct, subprocess, tarfile, zipfile
from tempfile import TemporaryDirectory

app=Path('dist/portable')
out=Path('dist/platforms')
version=json.loads((app/'package.json').read_text())['version']
prefix='Atashi-v'+version
win=out/(prefix+'-Windows-x64.zip')
deb=out/(prefix+'-Ubuntu-amd64.deb')
with zipfile.ZipFile(win) as archive:
    assert archive.testzip() is None
    with archive.open('Atashi/Atashi.exe') as binary:
        header=binary.read(4096)
        pe=struct.unpack_from('<I',header,60)[0]
        assert header[:2]==b'MZ' and header[pe:pe+6]==b'PE\0\0\x64\x86'
    assert version.encode('utf-16-le') in archive.read('Atashi/Atashi.exe')
    for file in app.iterdir():
        assert archive.read('Atashi/resources/app/'+file.name)==file.read_bytes()
    print('Verified Windows x64 PE and bundled resources')
with TemporaryDirectory() as tmp:
    subprocess.run(['ar','x',deb.absolute()],cwd=tmp,check=True)
    assert (Path(tmp)/'debian-binary').read_bytes()==b'2.0\n'
    with tarfile.open(Path(tmp)/'control.tar.gz') as control:
        metadata = control.extractfile('./control').read().splitlines()
        assert b'Architecture: amd64' in metadata
        assert ('Version: '+version.replace('-','~')).encode() in metadata
    with tarfile.open(Path(tmp)/'data.tar.gz') as data:
        base='./opt/atashi/'
        exe=data.getmember(base+'atashi')
        header=data.extractfile(exe).read(20)
        assert exe.mode==0o755 and header[:5]==b'\x7fELF\x02' and header[18:]==b'\x3e\x00'
        helper=data.getmember(base+'chrome-sandbox')
        assert helper.uid==0 and helper.mode==0o4755
        assert b'Exec=/opt/atashi/atashi\n' in data.extractfile('./usr/share/applications/atashi.desktop').read()
        for file in app.iterdir():
            assert data.extractfile(base+'resources/app/'+file.name).read()==file.read_bytes()
    print('Verified Ubuntu amd64 ELF, launcher, permissions and bundled resources')
with (out/'SHA256SUMS').open('w') as report:
    for path in sorted([win,deb]):
        if path.suffix in ('.zip','.deb'):
            digest=hashlib.sha256()
            with path.open('rb') as source:
                for chunk in iter(lambda:source.read(1024*1024),b''):
                    digest.update(chunk)
            print(digest.hexdigest(),path.name,sep='  ',file=report)
