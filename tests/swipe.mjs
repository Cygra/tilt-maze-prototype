import test from 'node:test'
import assert from 'node:assert/strict'
import {Swipe} from '../dist/swipe.js'

const point = (x,y,id=1) => ({clientX:150+x,clientY:250+y,pointerId:id})

test('a drag follows screen axes, ignores tiny movements and limits diagonal tilt', () => {
  const drag = new Swipe()
  drag.start(point(0,0))
  for (const [dx,dy] of [[0,0],[2,2],[-3,0]]) {
    drag.move(point(dx,dy),320)
    assert.deepEqual(drag.input(),[0,0])
  }
  for (const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1],[.6,-.8]]) {
    drag.move(point(20*dx,20*dy),320)
    const small = Math.hypot(...drag.input())
    drag.move(point(40*dx,40*dy),320)
    const medium = Math.hypot(...drag.input())
    assert(small>0 && small<medium && medium<1)
    drag.move(point(200*dx,200*dy),320)
    assert.deepEqual(drag.input(),[dx,dy])
  }
  drag.end(1)
  assert.deepEqual(drag.input(),[0,0])
})

test('only the original finger steers, ending it never transfers control, and cancel clears a pending flick', () => {
  const drag = new Swipe()
  const first = point(0,0), second = point(0,-150,2)
  drag.start(first)
  drag.start(second)
  drag.move(point(80,0),320)
  drag.move(second,320)
  drag.end(2)
  assert.deepEqual(drag.input(),[1,0])
  drag.end(1)
  drag.move(second,320)
  assert.deepEqual(drag.input(),[0,0])
  drag.start(first)
  drag.move(point(0,-80),320)
  drag.end(1)
  assert.deepEqual(drag.input(),[0,-1])
  assert.deepEqual(drag.input(),[0,0])
  drag.start(first)
  drag.move(point(-80,0),320)
  drag.release()
  assert.deepEqual(drag.input(),[0,0])
})
