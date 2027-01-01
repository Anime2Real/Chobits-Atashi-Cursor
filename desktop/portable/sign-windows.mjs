import {execFileSync} from 'node:child_process'
import {createHash, randomBytes} from 'node:crypto'
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs'
import {basename, extname, join} from 'node:path'
import {pathToFileURL} from 'node:url'

export const DEFAULT_CONFIG_PATH = 'C:\\ProgramData\\SimplySignAuto\\ci-sign.json'
export const DEFAULT_SIGNTOOL = 'C:\\Tools\\signtool.exe'
const PE_EXTENSIONS = new Set(['.exe', '.dll', '.node'])

export function certificateTableSize(buffer) {
  if (buffer.length < 64 || buffer.toString('latin1', 0, 2) !== 'MZ') throw new Error('Not a PE file (missing MZ header)')
  const peOffset = buffer.readUInt32LE(60)
  if (peOffset + 24 > buffer.length || buffer.toString('latin1', peOffset, peOffset + 4) !== 'PE\0\0') {
    throw new Error('Invalid PE header')
  }
  const magic = buffer.readUInt16LE(peOffset + 24)
  if (magic !== 0x20b && magic !== 0x10b) throw new Error(`Unsupported PE optional header magic 0x${magic.toString(16)}`)
  const directory = peOffset + 24 + (magic === 0x20b ? 112 : 96) + 4 * 8
  if (directory + 8 > buffer.length) throw new Error('Truncated PE data directories')
  return buffer.readUInt32LE(directory + 4)
}

export function findPeFiles(root) {
  if (!existsSync(root)) throw new Error(`Directory not found: ${root}`)
  const found = []
  const walk = dir => {
    for (const entry of readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && PE_EXTENSIONS.has(extname(entry.name).toLowerCase())) found.push(full)
    }
  }
  walk(root)
  found.forEach(file => certificateTableSize(readFileSync(file)))
  return found.sort((a, b) => {
    const rank = file => basename(file).toLowerCase() === 'atashi.exe' ? 0 : 1
    return rank(a) - rank(b) || a.localeCompare(b)
  })
}

export function loadConfig(configPath = DEFAULT_CONFIG_PATH) {
  const cfg = JSON.parse(readFileSync(configPath, 'utf8'))
  for (const key of ['baseUrl', 'token', 'certificateSerialNumber']) {
    if (!cfg[key] || typeof cfg[key] !== 'string') throw new Error(`Invalid signing config: missing ${key}`)
  }
  return cfg
}

const normalizeSerial = value => String(value || '').replace(/^0+/, '').toLowerCase()

export function createIdempotencyKey(filePath) {
  const digest = createHash('sha256').update(readFileSync(filePath)).digest('hex').slice(0, 16)
  return `atashi-${process.env.GITHUB_RUN_ID || 'local'}-${Date.now()}-${randomBytes(4).toString('hex')}-${digest}`
}

export async function signFile(filePath, {config, wait = ms => new Promise(resolve => setTimeout(resolve, ms)), signtool = DEFAULT_SIGNTOOL, fetchImpl = fetch, execFileSyncImpl = execFileSync} = {}) {
  let current = readFileSync(filePath)
  certificateTableSize(current)
  if (certificateTableSize(current) > 0) {
    execFileSyncImpl(signtool, ['remove', '/s', filePath], {stdio: 'pipe'})
    current = readFileSync(filePath)
    if (certificateTableSize(current) !== 0) throw new Error(`Failed to strip existing signature: ${filePath}`)
  }
  const form = new FormData()
  form.append('file', new Blob([current], {type: 'application/octet-stream'}), basename(filePath))
  form.append('parameters', JSON.stringify({
    kind: 'authenticode',
    certificateSerialNumber: config.certificateSerialNumber,
    digestAlgorithm: 'sha256',
    appendSignature: false
  }))
  const key = createIdempotencyKey(filePath)
  let body
  for (let attempt = 0; ; attempt++) {
    const resp = await fetchImpl(`${config.baseUrl.replace(/\/$/, '')}/v1/sign?waitSeconds=120`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${config.token}`, 'Idempotency-Key': key},
      body: form
    })
    body = Buffer.from(await resp.arrayBuffer())
    if (resp.status === 200) break
    // Retry only an explicit readiness rejection before a signing job was created.
    let detail
    if (resp.status === 503) {
      try { detail = JSON.parse(body.toString('utf8')) } catch { /* fail closed below */ }
    }
    if (detail?.code !== 'service_unavailable' || detail.jobId !== null || attempt >= 4) {
      throw new Error(`Signing API HTTP ${resp.status} for ${basename(filePath)}`)
    }
    console.warn(`Signing service not ready for ${basename(filePath)}, retry ${attempt+1}/4`)
    await wait(10000 * 2 ** attempt)
  }
  if (certificateTableSize(body) === 0 || body.equals(current)) {
    throw new Error(`Signing API returned an unsigned or unchanged file for ${basename(filePath)}`)
  }
  writeFileSync(filePath, body)
  execFileSyncImpl(signtool, ['verify', '/pa', filePath], {stdio: 'pipe'})
}

export function queryAuthenticodeSignatures(files, {execFileSyncImpl = execFileSync, powershellPath = 'powershell.exe'} = {}) {
  const script = [
    "$ProgressPreference='SilentlyContinue'",
    '$paths = ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd())',
    'for ($i = 0; $i -lt $paths.Count; $i++) {',
    '  $p = [string]$paths[$i]',
    '  $s = Get-AuthenticodeSignature -LiteralPath $p',
    '  $row = [pscustomobject]@{',
    '    Path = $p',
    '    Status = $s.Status.ToString()',
    "    SerialNumber = $(if ($null -ne $s.SignerCertificate) { $s.SignerCertificate.SerialNumber } else { '' })",
    '    HasTimestamp = ($null -ne $s.TimeStamperCertificate)',
    '  }',
    '  [Console]::Out.WriteLine((ConvertTo-Json -InputObject $row -Compress))',
    '}'
  ].join('\n')
  const out = execFileSyncImpl(powershellPath, ['-NoProfile', '-Command', script], {
    input: JSON.stringify(files), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
  })
  return String(out).split(/\r?\n/).map(line => line.trim()).filter(line => line.startsWith('{')).map(line => JSON.parse(line))
}

export function verifyDirectory(root, {config, signtool = DEFAULT_SIGNTOOL, execFileSyncImpl = execFileSync, querySignatures} = {}) {
  const cfg = config || loadConfig()
  const files = findPeFiles(root)
  const exe = join(root, 'Atashi.exe')
  if (!files.includes(exe)) throw new Error(`Atashi.exe missing from ${root}`)
  const manifest = JSON.parse(readFileSync(join(root, 'resources', 'app', 'package.json'), 'utf8'))
  if (!readFileSync(exe).includes(Buffer.from(String(manifest.version), 'utf16le'))) {
    throw new Error(`Atashi.exe version string does not match ${manifest.version}`)
  }
  for (const file of files) {
    try {
      execFileSyncImpl(signtool, ['verify', '/pa', file], {stdio: 'pipe'})
    } catch (err) {
      throw new Error(`signtool verify failed for ${file}: ${err.message}`)
    }
  }
  const query = querySignatures || (list => queryAuthenticodeSignatures(list, {execFileSyncImpl}))
  const results = query(files)
  if (!Array.isArray(results) || results.length !== files.length) {
    throw new Error(`Authenticode signature query count mismatch: got ${results?.length}, expected ${files.length}`)
  }
  for (const item of results) {
    if (item.Status !== 'Valid') throw new Error(`Signature status ${item.Status} for ${item.Path}`)
    if (item.HasTimestamp !== true) throw new Error(`Missing trusted timestamp for ${item.Path}`)
    if (normalizeSerial(item.SerialNumber) !== normalizeSerial(cfg.certificateSerialNumber)) {
      throw new Error(`Signer serial ${item.SerialNumber} does not match expected ${cfg.certificateSerialNumber} for ${item.Path}`)
    }
  }
  return {count: files.length, version: manifest.version}
}

export async function signDirectory(root, options = {}) {
  const config = options.config || loadConfig(options.configPath || DEFAULT_CONFIG_PATH)
  const files = findPeFiles(root)
  const exe = join(root, 'Atashi.exe')
  if (!files.includes(exe)) throw new Error(`Atashi.exe missing from ${root}`)
  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    await signFile(file, {...options, config})
    console.log(`Signed ${i + 1}/${files.length}: ${basename(file)}`)
  }
  const result = verifyDirectory(root, {...options, config})
  console.log(`Verified ${result.count} signed PE files for Atashi ${result.version}`)
  return result
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isCli) {
  const [command, root] = process.argv.slice(2)
  const run = async () => {
    if (!root || !['sign', 'verify'].includes(command)) {
      throw new Error('Usage: node sign-windows.mjs <sign|verify> <AtashiDir> [configPath]')
    }
    const config = loadConfig(process.argv[4] || DEFAULT_CONFIG_PATH)
    const signtool = process.env.ATASHI_SIGNTOOL || DEFAULT_SIGNTOOL
    if (command === 'sign') await signDirectory(root, {config, signtool})
    else verifyDirectory(root, {config, signtool})
  }
  run().catch(err => {
    console.error(err.message)
    process.exit(1)
  })
}
