import type { DrawCommand } from '../core/DrawCommand.ts'

// Deterministic zero-dependency SVG renderer consuming the exact DrawCommand[]
// stream used by Web Canvas2D and Flutter CustomPainter.
// Engineering verification pattern credited to AryB16/tape.
const hex2 = (n: number) => n.toString(16).padStart(2, '0')

function argbToSvg(argb: number): { hex: string; opacity: number } {
  const u = argb >>> 0
  const a = (u >>> 24) & 0xff
  const r = (u >>> 16) & 0xff
  const g = (u >>> 8) & 0xff
  const b = u & 0xff
  return { hex: `#${hex2(r)}${hex2(g)}${hex2(b)}`, opacity: Number((a / 255).toFixed(4)) }
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const num = (v: number) => Number(v.toFixed(2))

export function renderSvg(commands: readonly DrawCommand[], width: number, height: number): string {
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">`,
  ]
  for (const layer of ['base', 'overlay'] as const) {
    parts.push(`  <g data-layer="${layer}">`)
    for (const c of commands) {
      if (c.layer !== layer) continue
      const { hex, opacity } = argbToSvg(c.color)
      const opAttr = opacity < 1 ? ` opacity="${opacity}"` : ''
      if (c.kind === 'rect') {
        const rAttr = c.radius > 0 ? ` rx="${num(c.radius)}" ry="${num(c.radius)}"` : ''
        parts.push(`    <rect x="${num(c.x)}" y="${num(c.y)}" width="${num(c.w)}" height="${num(c.h)}"${rAttr} fill="${hex}"${opAttr}/>`)
      } else if (c.kind === 'line') {
        parts.push(`    <line x1="${num(c.x)}" y1="${num(c.y)}" x2="${num(c.x2)}" y2="${num(c.y2)}" stroke="${hex}" stroke-width="${num(c.width)}"${opAttr}/>`)
      } else if (c.kind === 'circle') {
        parts.push(`    <circle cx="${num(c.x)}" cy="${num(c.y)}" r="${num(c.radius)}" fill="${hex}"${opAttr}/>`)
      } else if (c.kind === 'text') {
        const anchor = c.align === 'right' ? 'end' : c.align === 'center' ? 'middle' : 'start'
        parts.push(
          `    <text x="${num(c.x)}" y="${num(c.y)}" fill="${hex}" font-size="${num(c.size)}" text-anchor="${anchor}" dominant-baseline="central"${opAttr}>${esc(c.text)}</text>`
        )
      }
    }
    parts.push('  </g>')
  }
  parts.push('</svg>')
  return parts.join('\n') + '\n'
}
