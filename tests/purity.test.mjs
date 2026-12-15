import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import ts from 'typescript'

// Inspired by mirgkoner/candor-chart's purity.test.ts, upgraded to full TypeScript AST analysis:
// enforces pure determinism and zero platform/DOM/clock/randomness leakage inside src/core/.
const BANNED_FREE_IDENTIFIERS = new Set([
  'window', 'document', 'navigator', 'localStorage', 'sessionStorage',
  'HTMLElement', 'HTMLCanvasElement', 'CanvasRenderingContext2D', 'ResizeObserver',
  'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'setInterval',
  'clearTimeout', 'clearInterval', 'fetch', 'WebSocket', 'performance',
  'process', 'globalThis', 'Buffer', '__dirname', '__filename',
])

const BANNED_PROPERTIES = new Set([
  'measureText', 'setLineDash',
])

const BANNED_MEMBER_CALLS = new Set([
  'Date.now', 'Math.random', 'performance.now',
])

function isIdentifierReference(node) {
  const parent = node.parent
  if (!parent) return false
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return false
  if (ts.isPropertyAssignment(parent) && parent.name === node) return false
  if (ts.isShorthandPropertyAssignment(parent) && parent.name === node) return false
  if (ts.isPropertySignature(parent) && parent.name === node) return false
  if (ts.isMethodDeclaration(parent) && parent.name === node) return false
  if (ts.isMethodSignature(parent) && parent.name === node) return false
  if (ts.isGetAccessorDeclaration(parent) && parent.name === node) return false
  if (ts.isSetAccessorDeclaration(parent) && parent.name === node) return false
  if (ts.isFunctionDeclaration(parent) && parent.name === node) return false
  if (ts.isVariableDeclaration(parent) && parent.name === node) return false
  if (ts.isParameter(parent) && parent.name === node) return false
  if (ts.isBindingElement(parent) && (parent.name === node || parent.propertyName === node)) return false
  if (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) return false
  if (ts.isTypeAliasDeclaration(parent) && parent.name === node) return false
  if (ts.isInterfaceDeclaration(parent) && parent.name === node) return false
  return true
}

function collectDeclaredNames(sourceFile) {
  const declared = new Set()
  function walk(node) {
    if ((ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node) || ts.isParameter(node))
      && node.name && ts.isIdentifier(node.name)) {
      declared.add(node.name.text)
    }
    ts.forEachChild(node, walk)
  }
  walk(sourceFile)
  return declared
}

test('src/core/, src/modules/, and src/svg/ AST are strictly pure, deterministic, and zero-dependency', async () => {
  const dirs = ['src/core', 'src/modules', 'src/svg']
  const tsFiles = []
  for (const dir of dirs) {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const e of entries) {
      if (e.isFile() && e.name.endsWith('.ts')) tsFiles.push(join(dir, e.name))
    }
  }
  tsFiles.sort()
  assert.ok(tsFiles.length >= 13, 'Expected core, module, and svg TypeScript files')

  const violations = []
  for (const file of tsFiles) {
    const src = await readFile(file, 'utf8')
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS)
    const declared = collectDeclaredNames(sf)

    function visit(node) {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const spec = node.moduleSpecifier.text
        if (!spec.startsWith('./') && !spec.startsWith('../')) {
          violations.push(`${file}: external import "${spec}"`)
        }
      }
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Date') {
        if (!node.arguments || node.arguments.length === 0) {
          violations.push(`${file}: non-deterministic new Date()`)
        }
      }
      if (ts.isPropertyAccessExpression(node)) {
        if (BANNED_PROPERTIES.has(node.name.text)) {
          violations.push(`${file}: canvas-only property .${node.name.text}`)
        }
        if (ts.isIdentifier(node.expression)) {
          const pair = `${node.expression.text}.${node.name.text}`
          if (BANNED_MEMBER_CALLS.has(pair)) {
            violations.push(`${file}: non-deterministic ${pair}`)
          }
        }
      }
      if (ts.isIdentifier(node) && BANNED_FREE_IDENTIFIERS.has(node.text) && isIdentifierReference(node) && !declared.has(node.text)) {
        violations.push(`${file}: banned global "${node.text}"`)
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }

  assert.deepEqual(violations, [], `AST purity violations:\n${violations.join('\n')}`)
})
