import test from 'node:test'
import assert from 'node:assert/strict'

test('three stops have no wash or ghost of the previous plate', async () => {
  const { frameAt, duration } = await import('../src/sequence.js')
  assert.equal(duration, 24)
  for (const scene of [0, 1, 2]) {
    const frame = frameAt(scene * 12, false)
    assert.equal(frame.chapter, scene)
    assert.equal(frame.blend, scene)
    assert.ok(frame.flash < 0.001)
  }
})

test('scrubbing is reversible, with the same story even without motion', async () => {
  const { frameAt, duration } = await import('../src/sequence.js')
  const captions = new Set()
  let lastBlend = 0
  for (let tick = 0; tick <= duration * 24; tick++) {
    const t = tick / 24
    const frame = frameAt(t, false)
    const still = frameAt(t, true)
    assert.ok(frame.blend >= lastBlend && frame.blend <= 2)
    assert.deepEqual(frameAt(t, false), frame)
    assert.equal(still.blend, frame.chapter)
    assert.equal(still.flash, 0)
    assert.equal(still.push, 0)
    assert.equal(still.caption, frame.caption)
    if (frame.caption) captions.add(frame.caption)
    lastBlend = frame.blend
  }
  assert.equal(captions.size, 3)
})

test('a small deliberate wheel movement advances by one and an overshoot settles nearby', async () => {
  const { destination } = await import('../src/sequence.js')
  assert.equal(destination(0, 1.3), 1)
  assert.equal(destination(24, 22), 1)
  assert.equal(destination(0, 12.2), 1)
  assert.equal(destination(12, 11.98), 1)
  assert.equal(destination(24, 24), 2)
  assert.equal(destination(0, 23.5), 2)
  assert.equal(destination(8, 9), 1)
  assert.equal(destination(21, 23.5), 2)
  assert.equal(destination(12, 13.1), 2)
})
