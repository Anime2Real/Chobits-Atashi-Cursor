import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {
  certificateTableSize, findPeFiles, loadConfig, queryAuthenticodeSignatures, signDirectory, signFile, verifyDirectory
} from './sign-windows.mjs'

function fakePe(size = 4096, withCert = false) {
  const buffer = Buffer.alloc(size)
  buffer.write('MZ', 0, 'latin1')
  buffer.writeUInt32LE(64, 60)
  buffer.write('PE\0\0', 64, 'latin1')
  buffer.writeUInt16LE(0x20b, 64 + 24)
  if (withCert) {
    buffer.writeUInt32LE(size + 1024, 64 + 24 + 112 + 32)
    buffer.writeUInt32LE(1024, 64 + 24 + 112 + 36)
  }
  return buffer
}

function withTempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'atashi-sign-test-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  return dir
}

function makeAtashiDir(t) {
  const base = withTempDir(t)
  const root = join(base, 'Atashi')
  mkdirSync(join(root, 'resources', 'app'), {recursive: true})
  writeFileSync(join(root, 'resources', 'app', 'package.json'), JSON.stringify({version: '3.0.0-rc.3'}))
  const exe = fakePe(8192, false)
  exe.write('3.0.0-rc.3', 200, 'utf16le')
  writeFileSync(join(root, 'Atashi.exe'), exe)
  writeFileSync(join(root, 'libA.dll'), fakePe(4096, true))
  mkdirSync(join(root, 'sub'), {recursive: true})
  writeFileSync(join(root, 'sub', 'libB.DLL'), fakePe(4096, false))
  return root
}

const CONFIG = {baseUrl: 'http://127.0.0.1:7080/', token: 'test-token', certificateSerialNumber: '2AB7BD9B0001'}

test('certificateTableSize validates PE headers and reads security directory size', () => {
  assert.equal(certificateTableSize(fakePe(4096, false)), 0)
  assert.equal(certificateTableSize(fakePe(4096, true)), 1024)
  assert.throws(() => certificateTableSize(Buffer.from('MZ bad')), /missing MZ|Invalid PE header|Truncated|Out of range/)
  assert.throws(() => certificateTableSize(Buffer.alloc(100)), /missing MZ/)
})

test('loadConfig requires baseUrl, token and certificateSerialNumber', t => {
  const dir = withTempDir(t)
  const file = join(dir, 'ci-sign.json')
  writeFileSync(file, JSON.stringify({baseUrl: 'http://127.0.0.1:7080', token: 'x'}))
  assert.throws(() => loadConfig(file), /certificateSerialNumber/)
  writeFileSync(file, JSON.stringify(CONFIG))
  assert.deepEqual(loadConfig(file), CONFIG)
})

test('findPeFiles finds exe/dll case-insensitively in deterministic order and rejects non-PE', t => {
  const root = makeAtashiDir(t)
  writeFileSync(join(root, 'notes.txt'), 'ignore me')
  const files = findPeFiles(root)
  assert.deepEqual(files.map(f => f.split('/').pop()), ['Atashi.exe', 'libA.dll', 'libB.DLL'])
  writeFileSync(join(root, 'broken.exe'), Buffer.from('not a pe at all'))
  assert.throws(() => findPeFiles(root), /Not a PE file/)
})

test('signDirectory strips pre-existing signatures, signs via API, and verifies final output', async t => {
  const root = makeAtashiDir(t)
  const removed = []
  const verified = []
  const execFileSyncImpl = (cmd, args) => {
    assert.equal(cmd, 'signtool.exe')
    if (args[0] === 'remove') {
      const file = args[2]
      removed.push(file)
      const b = readFileSync(file)
      b.writeUInt32LE(0, 64 + 24 + 112 + 32 + 4)
      writeFileSync(file, b)
      return Buffer.alloc(0)
    }
    assert.deepEqual(args.slice(0, 2), ['verify', '/pa'])
    verified.push(args[2])
    return Buffer.alloc(0)
  }
  const seenKeys = new Set()
  const fetchImpl = async (url, init) => {
    assert.equal(url, 'http://127.0.0.1:7080/v1/sign?waitSeconds=120')
    assert.equal(init.headers.Authorization, 'Bearer test-token')
    assert.ok(!seenKeys.has(init.headers['Idempotency-Key']), 'idempotency keys must be unique')
    seenKeys.add(init.headers['Idempotency-Key'])
    assert.equal(init.body.get('parameters') instanceof Blob, false)
    const params = JSON.parse(init.body.get('parameters'))
    assert.deepEqual(params, {
      kind: 'authenticode', certificateSerialNumber: CONFIG.certificateSerialNumber,
      digestAlgorithm: 'sha256', appendSignature: false
    })
    const part = init.body.get('file')
    assert.equal(part.type, 'application/octet-stream')
    const bytes = Buffer.from(await part.arrayBuffer())
    assert.equal(certificateTableSize(bytes), 0, 'file sent to API must already be unsigned')
    const signed = Buffer.concat([bytes, Buffer.alloc(2048, 7)])
    signed.writeUInt32LE(signed.length, 64 + 24 + 112 + 32)
    signed.writeUInt32LE(2048, 64 + 24 + 112 + 32 + 4)
    return new Response(signed, {status: 200})
  }
  const querySignatures = files => files.map(file => ({
    Path: file, Status: 'Valid', SerialNumber: '2ab7bd9b0001', HasTimestamp: true
  }))
  const result = await signDirectory(root, {
    config: CONFIG, signtool: 'signtool.exe', fetchImpl, execFileSyncImpl, querySignatures
  })
  assert.equal(result.count, 3)
  assert.equal(result.version, '3.0.0-rc.3')
  assert.equal(removed.length, 1)
  assert.ok(removed[0].endsWith('libA.dll'))
  assert.equal(verified.length, 6)
})

test('signFile rejects API errors and unsigned API responses', async t => {
  const dir = withTempDir(t)
  const file = join(dir, 'Atashi.exe')
  writeFileSync(file, fakePe(4096, false))
  const execFileSyncImpl = () => Buffer.alloc(0)
  await assert.rejects(signFile(file, {
    config: CONFIG, execFileSyncImpl,
    fetchImpl: async () => new Response('{"code":"login_failed"}', {status: 503})
  }), /HTTP 503/)
  await assert.rejects(signFile(file, {
    config: CONFIG, execFileSyncImpl,
    fetchImpl: async (_url, init) => new Response(await init.body.get('file').arrayBuffer(), {status: 200})
  }), /unsigned or unchanged/)
})

test('queryAuthenticodeSignatures parses NDJSON lines into one result per file', () => {
  const files = ['C:\\a.exe', 'C:\\dir with space\\b.dll']
  let capturedInput
  const rows = [
    {Path: files[0], Status: 'Valid', SerialNumber: 'ABC', HasTimestamp: true},
    {Path: files[1], Status: 'Valid', SerialNumber: 'ABC', HasTimestamp: true}
  ]
  const execFileSyncImpl = (cmd, args, opts) => {
    capturedInput = opts.input
    assert.ok(args.includes('-Command'))
    return rows.map(r => JSON.stringify(r)).join('\r\n') + '\r\n'
  }
  const result = queryAuthenticodeSignatures(files, {execFileSyncImpl})
  assert.equal(capturedInput, JSON.stringify(files))
  assert.equal(result.length, 2)
  assert.deepEqual(result.map(r => r.Path), files)
})

test('verifyDirectory rejects wrong signer, untrusted status, missing timestamp and bad version', t => {
  const root = makeAtashiDir(t)
  const execFileSyncImpl = () => Buffer.alloc(0)
  const base = {config: CONFIG, execFileSyncImpl}
  const good = files => files.map(Path => ({Path, Status: 'Valid', SerialNumber: CONFIG.certificateSerialNumber, HasTimestamp: true}))
  assert.equal(verifyDirectory(root, {...base, querySignatures: good}).count, 3)

  const exe = join(root, 'Atashi.exe')
  writeFileSync(exe, fakePe(8192, false))
  assert.throws(() => verifyDirectory(root, {...base, querySignatures: good}), /version string/)
  const fixed = fakePe(8192, false)
  fixed.write('3.0.0-rc.3', 200, 'utf16le')
  writeFileSync(exe, fixed)

  assert.throws(() => verifyDirectory(root, {
    ...base, querySignatures: files => good(files).map((r, i) => i ? r : {...r, SerialNumber: 'FFFFFFFF'})
  }), /does not match expected/)
  assert.throws(() => verifyDirectory(root, {
    ...base, querySignatures: files => good(files).map((r, i) => i ? r : {...r, Status: 'UnknownError'})
  }), /Signature status/)
  assert.throws(() => verifyDirectory(root, {
    ...base, querySignatures: files => good(files).map((r, i) => i ? r : {...r, HasTimestamp: false})
  }), /Missing trusted timestamp/)
  assert.throws(() => verifyDirectory(root, {
    ...base, execFileSyncImpl: (cmd, args) => { if (args[2]?.endsWith('libA.dll')) throw new Error('bad sig') }
  }), /signtool verify failed/)
})

test('retry only readiness rejections without a job, preserving the same idempotency key', async t => {
  const file = join(withTempDir(t), 'Atashi.exe')
  writeFileSync(file, fakePe())
  const keys = []
  const delays = []
  const options = {
    config: CONFIG, execFileSyncImpl: () => {}, wait: ms => delays.push(ms),
    fetchImpl: async (_url, init) => {
      keys.push(init.headers['Idempotency-Key'])
      return keys.length === 1
        ? Response.json({code: 'service_unavailable', jobId: null}, {status: 503})
        : new Response(fakePe(8192, true))
    }
  }
  await signFile(file, options)
  assert.deepEqual(delays, [10000])
  assert.equal(keys.length, 2)
  assert.equal(keys[0], keys[1])
  writeFileSync(file, fakePe())
  for (const status of [202, 503]) {
    const fetchImpl = async () => Response.json({code: 'service_unavailable', jobId: 'existing'}, {status})
    await assert.rejects(signFile(file, {...options, fetchImpl}), /Signing API HTTP/)
  }
  assert.equal(delays.length, 1)
  const fetchImpl = async () => Response.json({code: 'service_unavailable', jobId: null}, {status: 503})
  await assert.rejects(signFile(file, {...options, fetchImpl}), /HTTP 503/)
  assert.deepEqual(delays.slice(1), [10000, 20000, 40000, 80000])
  assert.deepEqual(readFileSync(file), fakePe())
})
