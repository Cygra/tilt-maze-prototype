import {clamp} from './world.js'

const rest = [0,0]
const valid = t => t && Number.isFinite(t.clientX) && Number.isFinite(t.clientY)

// The first finger sets a local origin anywhere on the play surface. Work
// in screen coordinates even in landscape, independently of the sensor axes.
export class Swipe {
  constructor() { this.release() }

  start(touch) {
    if (this.origin || !valid(touch)) return
    this.origin = {id:touch.pointerId, x:touch.clientX, y:touch.clientY}
    this.value = rest
    this.sampled = false
  }

  move(touch,side) {
    const origin = this.origin
    if (!origin || !valid(touch) || touch.pointerId!==origin.id || !(side>0)) return
    const dx = touch.clientX-origin.x, dy = touch.clientY-origin.y
    const distance = Math.hypot(dx,dy)
    // Ignore tap jitter and keep full tilt within thumb reach on tablets.
    const range = clamp(side*.18,48,84)
    const strength = clamp((distance-3)/(range-3),0,1)
    this.value = strength ? [dx/distance*strength,dy/distance*strength] : rest
  }

  end(pointerId) {
    if (!this.origin || pointerId!==this.origin.id) return
    this.origin = null
    // A quick flick may start and finish between two animation frames.
    if (this.sampled) this.value = rest
  }

  input() {
    const value = this.value
    if (value!==rest) this.sampled = true
    if (!this.origin) this.value = rest
    return value
  }

  release() {
    this.origin = null
    this.value = rest
  }
}
