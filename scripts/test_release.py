import hashlib
import json
import os
from pathlib import Path
import plistlib
import shutil
import tempfile
import unittest
import release


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        shutil.copytree('desktop',Path(tmp.name)/'desktop')
        os.chdir(tmp.name)
        info = plistlib.loads(release.plist.read_bytes())
        info['AtashiRelease'] = '3.0.0-rc.2'
        release.plist.write_bytes(plistlib.dumps(info))
        release.manifest.write_text('{"mac":"v3.0.0-rc.2","portable":"v3.0.0-preview.2"}')

    def test_tags(self):
        tags = ['v3.0.0-alpha.1','v3.0.0-beta.1','v3.0.0-rc.2','v3.0.0-rc.10','v3.0.0','v3.0.1']
        self.assertEqual(sorted(reversed(tags),key=release.version),tags)
        for tag in ['v3','3.0.0','v3.0.0-rc.0','v3.0.0-rc.1','v3.0.0-rc.2','v3.0.0\n','v4.0.0;echo','v99999.0.0']:
            with self.assertRaises(ValueError):
                release.stamp(tag)

    def test_stamp(self):
        build = int(plistlib.loads(release.plist.read_bytes())['CFBundleVersion'])
        release.stamp('v3.1.0-rc.1')
        info = plistlib.loads(release.plist.read_bytes())
        self.assertEqual(info['CFBundleShortVersionString'],'3.1.0')
        self.assertEqual(info['AtashiRelease'],'3.1.0-rc.1')
        self.assertEqual(int(info['CFBundleVersion']),build+1)

    def test_artifacts(self):
        tag = 'v3.0.0'
        files = [Path(f'Atashi-{tag}-{target}') for target in release.targets]
        lines = []
        for f in files:
            f.write_bytes(f.name.encode())
            lines.append(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n')
        files[0].with_suffix('.zip.sha256').write_text(lines[0])
        report = Path('SHA256SUMS')
        files[2].unlink()
        with self.assertRaises(FileNotFoundError):
            release.collect(tag,Path('.'))
        files[2].write_bytes(files[2].name.encode())
        report.write_text('stale unsigned hash  Atashi-' + tag + '-Windows-x64.zip\n')
        release.collect(tag,Path('.'))
        for extra in (files[0].with_suffix('.zip.sha256'), Path('release.json')):
            lines.append(release.sha256(extra)+'  '+extra.name+'\n')
        self.assertEqual(report.read_text(),''.join(lines))
        manifest = json.loads(Path('release.json').read_text())
        self.assertEqual(manifest['channel'], 'stable')
        self.assertEqual([a['sha256'] for a in manifest['assets']], [release.sha256(f) for f in files])
        self.assertEqual([a['signed'] for a in manifest['assets']], [True, True, False])

        original_mac = files[0].read_bytes()
        files[0].write_bytes(b'corrupt')
        with self.assertRaises(ValueError):
            release.collect(tag,Path('.'))
        files[0].write_bytes(original_mac)
        files[0].with_suffix('.zip.sha256').write_text(lines[1])
        with self.assertRaises(ValueError):
            release.collect(tag,Path('.'))


if __name__ == '__main__':
    unittest.main()
