// Every text shown on screen must have a Hindi and a Hinglish version.
// Run: npm run check:texts
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

const root = 'src'
const files = readdirSync(root, { recursive: true })
  .filter((f) => /\.tsx?$/.test(f) && !/i18n|preview\.ts/.test(f))
  .map((f) => join(root, f))

const parse = (path) =>
  ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

/** Texts passed to t(), and other sentence-like strings that may reach it through a variable. */
const direct = new Map()
const others = new Map()
const add = (map, text, path) => map.has(text) || map.set(text, path)

for (const path of files) {
  const collect = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(direct, node.text, path)
    // The values of {placeholders} are not texts of their own.
    else if (!ts.isCallExpression(node)) node.forEachChild(collect)
  }
  const arg = (node) => {
    if (ts.isConditionalExpression(node)) {
      arg(node.whenTrue)
      arg(node.whenFalse)
    } else if (ts.isBinaryExpression(node)) {
      arg(node.left)
      arg(node.right)
    } else if (ts.isParenthesizedExpression(node)) arg(node.expression)
    else if (ts.isStringLiteral(node)) collect(node)
  }
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText()
      if ((callee === 't' || callee === 't.message') && node.arguments[0]) arg(node.arguments[0])
    }
    if (
      ts.isStringLiteral(node) &&
      !ts.isImportDeclaration(node.parent) &&
      /^[A-Z+−₹0-9].*[a-z]/.test(node.text) &&
      !/^[A-Z][a-z]+-|metadata/.test(node.text)
    )
      add(others, node.text, path)
    if (ts.isJsxText(node) && /[A-Za-z]{2}/.test(node.text)) add(others, 'JSX: ' + node.text.trim(), path)
    node.forEachChild(visit)
  }
  visit(parse(path))
}

const { texts } = await import('../src/i18n/texts.ts')
const { messages } = await import('../src/i18n/messages.ts')
const dictionary = { ...texts, ...messages }
const twice = Object.keys(texts).filter((key) => messages[key])
const missing = [...direct].filter(([text]) => !dictionary[text])
const maybe = [...others].filter(([text]) => !direct.has(text) && !dictionary[text])
const broken = Object.entries(dictionary).filter(([key, values]) => {
  const names = (text) => (text.match(/\{\w+\}/g) ?? []).sort()
  // A translated message may leave a value out; a screen text must show all of them.
  const fits = (v) =>
    names(v).every((name) => key.includes(name)) && (messages[key] || names(v).join() === names(key).join())
  return values.length !== 2 || values.some((v) => !v || !fits(v))
})

for (const [text, path] of missing) console.log('MISSING', JSON.stringify(text), path)
if (process.argv.includes('--all'))
  for (const [text, path] of maybe) console.log('maybe', JSON.stringify(text), path)
for (const key of twice) console.log('IN BOTH FILES', JSON.stringify(key))
for (const [key] of broken) console.log('PLACEHOLDERS DIFFER', JSON.stringify(key))
console.log(`${direct.size} texts, ${missing.length} missing, ${broken.length} broken`)
process.exitCode = missing.length || broken.length || twice.length ? 1 : 0
