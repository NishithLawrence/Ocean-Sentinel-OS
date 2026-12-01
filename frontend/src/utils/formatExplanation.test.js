import assert from 'node:assert/strict'
import test from 'node:test'
import { formatExplanation } from './formatExplanation.js'

test('rounds display decimals without changing the source string', () => {
  const original = 'Bleaching probability 0.876543 and anomaly 1.23456 °C.'
  assert.equal(formatExplanation(original), 'Bleaching probability 0.88 and anomaly 1.23 °C.')
  assert.equal(original, 'Bleaching probability 0.876543 and anomaly 1.23456 °C.')
})

test('preserves short decimals, identifiers and non-text values', () => {
  assert.equal(formatExplanation('Site 1.2 has 0.50 risk; version 1.234.5'), 'Site 1.2 has 0.50 risk; version 1.234.5')
  assert.equal(formatExplanation(null), null)
})
