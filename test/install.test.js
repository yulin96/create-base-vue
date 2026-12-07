import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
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

function runNpm(args) {
  const { stdout, stderr, status, error } = spawnSync(process.execPath, [
    npmCli, '--registry', 'https://registry.npmjs.org', '--cache', join(cwd, 'npm-cache'), ...args,
  ], { cwd, env, encoding: 'utf8', timeout: 120_000 })

  if (error) throw error
  return { output: stripVTControlCharacters(stdout ?? ''), stderr, status }
}

before(async () => {
  const install = ['install', '--no-save', '--no-package-lock', '--prefer-online', packageSpec]
  const retryDelays = archive ? [] : [5, 10, 20, 40, 80]
  let result = runNpm(install)

  for (const seconds of retryDelays) {
    if (result.status === 0 || !result.stderr.includes('ETARGET') ||
      !result.stderr.includes(`No matching version found for ${generator}.`)) break

    console.log(`npm 暂未提供 ${generator}，${seconds} 秒后再试`)
    await setTimeout(seconds * 1000)
    result = runNpm(install)
  }

  if (result.output) process.stdout.write(result.output)
  if (result.stderr) process.stderr.write(result.stderr)
  assert.equal(result.status, 0, `npm could not install ${packageSpec}`)
})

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
  test(`generates ${type} with ${generator} using the GitHub template`, () => {
    const projectName = `smoke-${type}`
    const { output, stderr, status } = runNpm([
      'exec', '--no', '--package', generator, '--', name, '--name', projectName, '--type', type, '--local', '--yes', ...args,
    ])

    if (output) process.stdout.write(output)
    if (stderr) process.stderr.write(stderr)
    assert.equal(status, 0, 'The installed generator should run successfully')

    assert.equal(output.match(/创建 base-vue 项目 · (\S+)/)?.[1], generator)
    assert.match(output, /模板提交：[0-9a-f]{40}）/)

    const projectDir = join(cwd, projectName)
    assert.equal(JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8')).name, projectName)
    assert.match(readFileSync(join(projectDir, file), 'utf8'), pattern)
  })
}
