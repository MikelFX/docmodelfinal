import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'fs'

function drawIcon(size) {
  const c = createCanvas(size, size)
  const ctx = c.getContext('2d')
  const s = size / 512

  // Background rounded square
  const r = 108 * s
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.lineTo(size - r, 0)
  ctx.quadraticCurveTo(size, 0, size, r)
  ctx.lineTo(size, size - r)
  ctx.quadraticCurveTo(size, size, size - r, size)
  ctx.lineTo(r, size)
  ctx.quadraticCurveTo(0, size, 0, size - r)
  ctx.lineTo(0, r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.closePath()

  const bg = ctx.createLinearGradient(0, 0, size, size)
  bg.addColorStop(0, '#13111e')
  bg.addColorStop(1, '#08070f')
  ctx.fillStyle = bg
  ctx.fill()

  // DT text
  const fontSize = Math.round(208 * s)
  ctx.font = `800 ${fontSize}px "Arial Black", Arial, sans-serif`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.letterSpacing = `${-10 * s}px`
  ctx.fillText('DT', size / 2, 316 * s)

  // Purple fade accent line
  const lineY = 348 * s
  const lineH = 5 * s
  const lineX1 = 118 * s
  const lineW = 276 * s
  const accent = ctx.createLinearGradient(lineX1, 0, lineX1 + lineW, 0)
  accent.addColorStop(0, 'rgba(127,119,221,0)')
  accent.addColorStop(0.5, '#a89ef5')
  accent.addColorStop(1, 'rgba(127,119,221,0)')
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(lineX1, lineY, lineW, lineH, lineH / 2)
  ctx.fill()

  return c.toBuffer('image/png')
}

writeFileSync('public/icon-512.png', drawIcon(512))
writeFileSync('public/icon-192.png', drawIcon(192))
console.log('Icons generated: icon-512.png, icon-192.png')
