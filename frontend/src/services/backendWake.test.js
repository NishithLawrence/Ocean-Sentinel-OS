import assert from 'node:assert/strict'
import { test } from 'node:test'
import { healthUrl } from './healthUrl.js'

test('derives public health from a production API base', () => {
  assert.equal(healthUrl('https://api.example.test/api/v1', 'https://app.example.test'),
    'https://api.example.test/health')
})

test('derives public health from a local or subpath API base', () => {
  assert.equal(healthUrl('http://127.0.0.1:8000/api/v1/', 'http://localhost:5173'),
    'http://127.0.0.1:8000/health')
  assert.equal(healthUrl('/backend/api/v1', 'http://localhost:5173'),
    'http://localhost:5173/backend/health')
})
