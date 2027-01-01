import COS from 'cos-nodejs-sdk-v5'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

const release = JSON.parse(await readFile('release.json', 'utf8'))
const tag = release.tag_name
if (!/^v\d+\.\d+\.\d+$/.test(tag) || tag !== process.env.EXPECTED_TAG ||
    release.draft || release.prerelease) throw Error('Expected the current stable release')
const prefix = 'chobits/updates/cursor/'
const cos = new COS({
  SecretId: process.env.COS_SECRET_ID, SecretKey: process.env.COS_SECRET_KEY,
  UseAccelerate: true, Timeout: 600000
})
async function check(stream, asset) {
  const hash = createHash('sha256')
  let bytes = 0
  for await (const chunk of stream) {
    bytes += chunk.length
    hash.update(chunk)
  }
  if (bytes !== asset.size || 'sha256:' + hash.digest('hex') !== asset.digest)
    throw Error('Digest mismatch for ' + asset.name)
}
for (const suffix of ['macOS-arm64.zip', 'Windows-x64.zip', 'Ubuntu-amd64.deb']) {
  const name = 'Atashi-' + tag + '-' + suffix
  const asset = release.assets.find(a => a.name === name && a.state === 'uploaded')
  if (!asset?.digest) throw Error('Missing release asset or digest: ' + name)
  const file = 'installers/' + name
  await check(createReadStream(file), asset)
  if (process.argv.includes('--check-only')) continue
  for (let attempt = 1; ; attempt++) {
    try {
      await new Promise((resolve, reject) => cos.sliceUploadFile({
        Bucket: 'chobits-1302548221', Region: 'ap-shanghai', Key: prefix + name,
        FilePath: file, ChunkSize: 8388608, AsyncLimit: 8,
        Headers: {'Cache-Control': 'public, max-age=31536000, immutable',
          'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment'}
      }, err => err ? reject(new Error('COS upload: ' + (err.code || err.statusCode))) : resolve()))
      break
    } catch (error) {
      if (attempt === 3) throw error
      await delay(3000 * attempt)
    }
  }
  const response = await fetch('https://download.anime2real.cn/' + prefix + name,
    {signal: AbortSignal.timeout(600000), redirect: 'error'})
  if (!response.ok) throw Error('Public download failed: ' + response.status)
  await check(response.body, asset)
  console.log('Verified SHA-256 on GitHub and COS:', name)
}
