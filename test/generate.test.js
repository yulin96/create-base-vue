import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const cliPath = fileURLToPath(new URL('../bin/create-base-vue.js', import.meta.url))
const templatePath = process.env.BASE_VUE_TEMPLATE_DIR
  ? resolve(process.env.BASE_VUE_TEMPLATE_DIR)
  : fileURLToPath(new URL('../../base-vue3/', import.meta.url))
const tempDir = mkdtempSync(join(tmpdir(), 'create-base-vue-test-'))
const snapshot = join(tempDir, 'template')
const gitEnv = { ...process.env, GIT_ALLOW_PROTOCOL: 'file' }

before(() => {
  execFileSync('git', ['clone', '--depth', '1', pathToFileURL(templatePath).href, snapshot], { env: gitEnv })
})

after(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

function generate(type, options = []) {
  const name = 'demo-' + type
  execFileSync(process.execPath, [cliPath, '--name', name, '--type', type, '--local', '--yes', ...options], {
    cwd: tempDir,
    env: {
      ...gitEnv,
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'url.' + pathToFileURL(snapshot).href + '.insteadOf',
      GIT_CONFIG_VALUE_0: 'https://github.com/yulin96/base_vite_vue3.git',
    },
    timeout: 30_000,
  })

  const directory = join(tempDir, name)
  const read = (path) => readFileSync(join(directory, path), 'utf8')
  const pkg = JSON.parse(read('package.json'))
  const templatePkg = JSON.parse(readFileSync(join(snapshot, 'package.json'), 'utf8'))
  assert.equal(pkg.name, name)
  assert.deepEqual(pkg.scripts, templatePkg.scripts)
  assert.match(read('.env'), new RegExp('^VITE_APP_TITLE=' + name + '$', 'm'))
  assert.match(read('.env'), new RegExp('^VITE_APP_LOCALSTORAGE_NAME=' + name + '$', 'm'))

  for (const file of ['.codex/rules/project.rules', 'tests/viewport.test.mjs']) {
    assert.equal(read(file), readFileSync(join(snapshot, file), 'utf8'), file)
  }
  for (const path of ['.git', '.github/workflows', 'renovate.json', 'AGENTS-PC.md', 'HANDOFF.MD']) {
    assert.equal(existsSync(join(directory, path)), false, path)
  }

  return read
}

const setRemImport = /^[ \t]*import ['"]@\/plugins\/setup\/setRem['"]/m
const pxtoremCall = /^[ \t]*pxtorem\(/m
const mobileRemCss = /^[ \t]*@import ['"]\.\/rem\.m\.css['"]/m
const mobileSizeCss = /^[ \t]*@import ['"]\.\/size\.css['"]/m
const pixelSpacing = /^[ \t]*--spacing:\s*1px;/m
const pixelSize = 'calc(--value(integer) * 1px)'

test('generates a mobile project with the template rem setup', () => {
  const read = generate('mobile')
  const readme = read('README.md')
  const agents = read('AGENTS.md')
  assert.doesNotMatch(readme, /^## PC 互动项目$/m)
  assert.match(readme, /^## 接入参考$/m)
  assert.doesNotMatch(agents, /README\.md#pc-互动项目/)
  assert.match(agents, /H5 默认按 `750`/)
  assert.match(read('DESIGN.md'), /^## 移动 H5$/m)
  assert.equal(read('DESIGN.md'), readFileSync(join(snapshot, 'DESIGN.md'), 'utf8'))
  assert.match(read('src/api/README.md'), /apiMenus/)
  assert.doesNotMatch(read('src/api/README.md'), /Electron|F12/)
  const generalInstructions = readFileSync(join(snapshot, 'AGENTS.md'), 'utf8')
    .split(/\r?\n/)
    .filter((line) => !line.includes('README.md#pc-互动项目'))
    .join('\n').trimEnd()
  assert.equal(agents.replaceAll('\r\n', '\n').trimEnd(), generalInstructions)
  assert.match(read('src/main.ts'), setRemImport)
  assert.match(read('vite.config.ts'), pxtoremCall)
  assert.match(read('src/assets/styles/main.css'), mobileRemCss)
  assert.match(read('src/assets/styles/tailwind.css'), mobileSizeCss)
  assert.ok(read('src/assets/styles/tailwind.css').includes(pixelSize))
  assert.match(read('src/assets/styles/theme.css'), pixelSpacing)
})

test('generates a PC project that scales to the requested canvas', () => {
  const read = generate('pc', ['--width', '1600', '--height', '900'])
  assert.equal(read('README.md'), readFileSync(join(snapshot, 'README.md'), 'utf8'))
  assert.match(read('AGENTS.md'), /1600 × 900/)
  assert.match(read('AGENTS.md'), /README\.md#pc-互动项目/)
  assert.match(read('AGENTS.md'), /replaceTo/)
  assert.doesNotMatch(read('AGENTS.md'), /750/)
  assert.doesNotMatch(read('DESIGN.md'), /^## 移动 H5$/m)
  assert.match(read('DESIGN.md'), /focusDom/)
  assert.equal(read('src/api/README.md'), readFileSync(join(snapshot, 'src/api/README.md'), 'utf8'))
  assert.doesNotMatch(read('src/main.ts'), setRemImport)
  assert.doesNotMatch(read('vite.config.ts'), pxtoremCall)
  assert.doesNotMatch(read('src/assets/styles/main.css'), mobileRemCss)
  const tailwind = read('src/assets/styles/tailwind.css')
  assert.doesNotMatch(tailwind, mobileSizeCss)
  assert.ok(!tailwind.includes(pixelSize))
  assert.ok(tailwind.includes('calc(--value(integer) * 0.25rem)'))
  const theme = read('src/assets/styles/theme.css')
  assert.doesNotMatch(theme, pixelSpacing)
  assert.match(theme, /^html\s*\{\s*--page-width:\s*1600;\s*--page-height:\s*900;/m)
  assert.match(theme, /font-size:\s*min\(var\(--page-width-size\),\s*var\(--page-height-size\)\);/)
})
