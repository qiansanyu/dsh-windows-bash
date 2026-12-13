#!/usr/bin/env node
/**
 * 把本仓库的运行时/构建期 @deepseek-ai 依赖指到已安装的 dsh 0.3（单一实例）。
 *
 * 为什么需要：本插件以 `link:` 方式装进 profile，Node 从**真实路径**解析裸模块，
 * 于是 `@deepseek-ai/dsh-tools` 等会走本仓库自己的 node_modules。若那里是 0.2.x
 * 的副本，宿主（0.3）与插件就各持一份 dsh-tools/dsh-llm/dsh-sandbox，
 * `instanceof`、错误分类、沙箱拒绝标记都会跨版本错配。
 *
 * 用法：
 *   node scripts/link-dsh-030.mjs [--check]
 * dsh 安装目录默认取 DSH_INSTALL_DIR，否则退回本机全局安装路径。
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const DSH_INSTALL = process.env.DSH_INSTALL_DIR
  ?? 'D:\\Developtools\\NodeJS\\node_global\\node_modules\\@deepseek-ai\\dsh'
const DSH_NM = join(DSH_INSTALL, 'node_modules')

/** specifier（仓库内解析名） → dsh 安装里的真实包目录 */
const LINKS = [
  ['cordis', '@deepseek-ai/cordis'],
  ['@deepseek-ai/cordis', '@deepseek-ai/cordis'],
  ['@deepseek-ai/cordis-plugin-loader', '@deepseek-ai/cordis-plugin-loader'],
  ['schemastery', '@deepseek-ai/schemastery'],
  ['cosmokit', '@deepseek-ai/cosmokit'],
  ['@types/node', '@types/node'],
  ['@deepseek-ai/dsh-tools', '@deepseek-ai/dsh-tools'],
  ['@deepseek-ai/dsh-llm', '@deepseek-ai/dsh-llm'],
  ['@deepseek-ai/dsh-sandbox', '@deepseek-ai/dsh-sandbox'],
  ['@deepseek-ai/dsh-sandbox-policy', '@deepseek-ai/dsh-sandbox-policy'],
  ['@deepseek-ai/dsh-jobs', '@deepseek-ai/dsh-jobs'],
  ['@deepseek-ai/dsh-settings', '@deepseek-ai/dsh-settings'],
  ['@deepseek-ai/dsh-subprocess', '@deepseek-ai/dsh-subprocess'],
  ['@deepseek-ai/dsh-agent', '@deepseek-ai/dsh-agent'],
  ['@deepseek-ai/dsh-system-prompt', '@deepseek-ai/dsh-system-prompt'],
  ['@deepseek-ai/dsh-session', '@deepseek-ai/dsh-session'],
  ['@deepseek-ai/dsh-client-ui-slots', '@deepseek-ai/dsh-client-ui-slots'],
]

const check = process.argv.includes('--check')
const report = []
let failed = false

for (const [specifier, target] of LINKS) {
  const link = join(ROOT, 'node_modules', specifier)
  const real = join(DSH_NM, target)
  if (!existsSync(join(real, 'package.json'))) {
    report.push(`MISS ${specifier} -> dsh 安装里没有 ${target}`)
    failed = true
    continue
  }
  const expected = realpathSync(real)
  const present = existsSync(link)
  const ok = present && lstatSync(link).isSymbolicLink() && realpathSync(link) === expected
  if (check) {
    report.push(`${ok ? 'OK  ' : 'FAIL'} ${specifier}${ok ? '' : present ? ' -> ' + (lstatSync(link).isSymbolicLink() ? realpathSync(link) : '(普通目录，非 junction)') : ' (缺失)'}`)
    if (!ok) failed = true
    continue
  }
  if (present) {
    if (!lstatSync(link).isSymbolicLink() && !lstatSync(link).isDirectory()) throw new Error(`拒绝删除非目录条目 ${link}`)
    rmSync(link, { recursive: true, force: true })
  }
  mkdirSync(dirname(link), { recursive: true })
  symlinkSync(real, link, 'junction')
  report.push(`LINK ${specifier} -> ${target} (${JSON.parse(readFileSync(join(real, 'package.json'), 'utf8')).version})`)
}

for (const line of report) console.log(line)
if (failed) process.exitCode = 1
