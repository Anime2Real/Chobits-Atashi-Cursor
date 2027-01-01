import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { upload } from './upload.mjs'

function mock() {
  const calls = []
  return {
    calls,
    async multipartInit({ Key }) {
      assert.equal(Key, 'chobits/updates/cursor/package')
      calls.push('init')
      return { UploadId: 'id' }
    },
    async multipartUpload({ PartNumber, Body, UploadId }) {
      assert.equal(UploadId, 'id')
      calls.push(['part', PartNumber, Body.length])
      return { ETag: String(PartNumber) }
    },
    async multipartComplete({ Parts }) {
      calls.push('complete')
      assert.deepEqual(Parts, [{ PartNumber: 1, ETag: '1' }, { PartNumber: 2, ETag: '2' }])
    },
    async multipartListPart() {
      return { Part: [{ PartNumber: '1', ETag: '1' }] }
    },
    async multipartAbort() { calls.push('abort') }
  }
}

test('test upload checks its own part and never publishes an object', async () => {
  const cos = mock()
  await upload(cos, 'package', null, true)
  assert.deepEqual(cos.calls, ['init', ['part', 1, 20], 'abort'])
})

test('real upload completes in order, failure aborts without completing', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'cursor-upload-'))
  try {
    const file = join(temp, 'package')
    const chunk = 8 * 1024 * 1024
    await writeFile(file, Buffer.alloc(chunk + 3))
    const cos = mock()
    await upload(cos, 'package', file)
    assert.deepEqual(cos.calls, ['init', ['part', 1, chunk], ['part', 2, 3], 'complete'])
    const failed = mock()
    failed.multipartUpload = async () => { throw new Error('private details') }
    await assert.rejects(upload(failed, 'package', file), /^Error: UploadPart failed: unexpected response$/)
    assert.deepEqual(failed.calls, ['init', 'abort'])
  } finally {
    await rm(temp, { recursive: true })
  }
})
