import { open } from 'node:fs/promises'

const bucket = { Bucket: 'chobits-1302548221', Region: 'ap-shanghai' }
const chunkSize = 8 * 1024 * 1024

// Avoid listing other users' in-progress uploads on the shared bucket.
export async function upload(cos, name, file, checkOnly = false) {
  const target = { ...bucket, Key: 'chobits/updates/cursor/' + name }
  let step = 'InitiateMultipartUpload'
  let pending
  try {
    const { UploadId } = await cos.multipartInit({
      ...target, Headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment'
      }
    })
    pending = { ...target, UploadId }
    const Parts = []
    async function send(Body) {
      step = 'UploadPart'
      const PartNumber = Parts.length + 1
      const { ETag } = await cos.multipartUpload({ ...pending, PartNumber, Body, ContentLength: Body.length })
      if (!ETag) throw new Error('Missing ETag')
      Parts.push({ PartNumber, ETag })
    }
    if (checkOnly) {
      await send(Buffer.from('COS permission check'))
      step = 'ListParts'
      const { Part } = await cos.multipartListPart(pending)
      if (Part.length !== 1 || Number(Part[0].PartNumber) !== 1 || Part[0].ETag !== Parts[0].ETag) throw new Error('Expected one part')
      return
    }
    const input = await open(file, 'r')
    try {
      const { size } = await input.stat()
      for (let offset = 0; offset < size; offset += chunkSize) {
        const data = Buffer.alloc(Math.min(size - offset, chunkSize))
        const { bytesRead } = await input.read(data, 0, data.length, offset)
        if (bytesRead !== data.length) throw new Error('Incomplete read')
        await send(data)
      }
    } finally {
      await input.close()
    }
    step = 'CompleteMultipartUpload'
    await cos.multipartComplete({ ...pending, Parts })
    pending = undefined
  } catch (error) {
    throw new Error(step + ' failed: ' + (error.code || error.statusCode || 'unexpected response'))
  } finally {
    if (pending) await cos.multipartAbort(pending).catch(error => {
      throw new Error('AbortMultipartUpload failed: ' + (error.code || error.statusCode || 'network error'))
    })
  }
}
