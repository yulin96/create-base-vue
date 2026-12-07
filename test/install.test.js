import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { stripVTControlCharacters } from 'node:util'

const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const generator = `${name}@${version}`
const archive = process.argv[2]
const packageSpec = archive ? resolve(archive) : generator
const npmCli = process.env.npm_execpath
assert.ok(npmCli && process.env.npm_config_user_agent?.startsWith('npm/'), 'Run via npm run test:install')

const cwd = mkdtempSync(join(tmpdir(), 'create-base-vue-install-'))
after(() => rmSync(cwd, { recursive: true, force: true }))

const gitConfig = join(cwd, 'empty.gitconfig')
writeFileSync(gitConfig, '')
const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: gitConfig,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_CONFIG_COUNT: '0',
  GIT_ALLOW_PROTOCOL: 'https',
  GIT_TERMINAL_PROMPT: '0',
}
delete env.GIT_CONFIG_PARAMETERS

const cases = [
  { type: 'mobile', args: [], file: 'src/main.ts', pattern: /^\s*import ['"]@\/plugins\/setup\/setRem['"]/m },
  {
    type: 'pc',
    args: ['--width', '1600', '--height', '900'],
    file: 'src/assets/styles/theme.css',
    pattern: /^html\s*\{\s*--page-width:\s*1600;\s*--page-height:\s*900;/m,
  },
]

for (const { type, args, file, pattern } of cases) {
  test(`installs ${packageSpec} and generates ${type} using the GitHub template`, () => {
    const projectName = `smoke-${type}`
    const result = spawnSync(process.execPath, [
      npmCli, 'exec', '--yes', '--registry', 'https://registry.npmjs.org', '--cache', join(cwd, 'npm-cache'),
      '--package', packageSpec, '--', name, '--name', projectName, '--type', type, '--local', '--yes', ...args,
    ], { cwd, env, encoding: 'utf8', timeout: 120_000 })

    const output = stripVTControlCharacters(result.stdout ?? '')
    if (output) process.stdout.write(output)
    if (result.stderr) process.stderr.write(result.stderr)
    if (result.error) throw result.error
    assert.equal(result.status, 0, 'The installed generator should run successfully')

    assert.equal(output.match(/创建 base-vue 项目 · (\S+)/)?.[1], generator)
    assert.match(output, /模板提交：[0-9a-f]{40}）/)

    const projectDir = join(cwd, projectName)
    assert.equal(JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8')).name, projectName)
    assert.match(readFileSync(join(projectDir, file), 'utf8'), pattern)
  })
}
