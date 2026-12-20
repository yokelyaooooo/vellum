import test from 'node:test'
import assert from 'node:assert/strict'
import { soundtrack } from '../src/sound.js'

test('the film score never creates an AudioContext before opt-in', () => {
  const music = soundtrack()
  // Node deliberately has no Web Audio: the default path must still work.
  music.move(1)
  music.ring('lamb')
  music.wish(.75)
  assert.doesNotThrow(() => {
    for (let t = 0; t <= 24; t += .25) music.score(t - .25, t)
  })
})
