import { upload } from './upload.mjs'
// Exercise the SDK's resumable upload path without publishing an object.
import COS from 'cos-nodejs-sdk-v5'
import { randomUUID } from 'node:crypto'

const { COS_SECRET_ID: SecretId, COS_SECRET_KEY: SecretKey } = process.env
if (!SecretId || !SecretKey) throw new Error('Missing Cursor COS secrets')
const cos = new COS({ SecretId, SecretKey, UseAccelerate: true, Timeout: 30000 })
await upload(cos, 'Atashi-dry-run-' + randomUUID(), null, true)
console.log('Uploaded and verified a test part, then aborted. No object published.')
