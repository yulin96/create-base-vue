# create-base-vue

从 `yulin96/base_vite_vue3` 创建新项目，可选择自动创建 / 推送到公司 Gitea。

## 使用

```bash
npx create-base-vue
```

在交互式终端中创建成功后，会自动在新项目目录启动子 Shell（Windows 使用 PowerShell，其他系统使用 `$SHELL` 或 `/bin/sh`），可直接执行：

```bash
pnpm install
pnpm dev
```

输入 `exit` 退出子 Shell，返回原终端目录。非交互运行时不会启动子 Shell，会显示进入项目目录的 `cd` 命令。

## 与基础库同步维护

模板源码为 `yulin96/base_vite_vue3`，本地通常是同级 `base-vue3` 目录。转换入口是 `bin/create-base-vue.js` 中的 `customizeProject`，PC 转换集中在 `applyPcMode`。

修改模板路径、环境变量、移动端初始化、pxtorem、Tailwind 尺寸规则或端别文档时，核对 [基础库的脚手架同步维护清单](https://github.com/yulin96/base_vite_vue3#脚手架同步维护) 和对应转换。PC 生成项目的根指令使用所选画布尺寸，移动项目保留 H5 设计约定。共用的路由、交互和 API 约定随两种产物保留。

正常生成使用 GitHub 模板。修改脚手架后用本地测试验证两种模式；发布 npm 新版本后，`npx` 用户即可使用更新后的生成逻辑。

固定 npm 版本只固定生成器。每次生成都会拉取 GitHub 模板默认分支的当前提交。排查问题时，请附上终端里的 `create-base-vue@版本` 和 `模板提交`，以便定位当时使用的组合。

## 发布

这个包发布到 npm 后，就可以通过 `npx create-base-vue` 使用。

当前推荐使用 npm OIDC Trusted Publishing 发布，不在 GitHub 仓库里保存 npm token。

### 首次发布

npm 的 OIDC 发布需要先在 npm 包设置里绑定 GitHub workflow。新包如果还没有 npm 页面，通常需要先手动发布第一个版本：

```bash
cd C:\Users\ZYuLi\web\create-base-vue
npm login
npm publish --access public
```

本地终端没有 OIDC 环境，所以首次发布不要带 `--provenance`。首次发布成功后，再到 npm 包页面配置 Trusted Publisher。

### OIDC 发布配置

在 npmjs.com 的包设置里添加 Trusted Publisher：

- Provider：GitHub Actions
- GitHub user / org：`yulin96`
- Repository：`create-base-vue`
- Workflow filename：`publish.yml`
- Allowed actions：`npm publish`

GitHub 侧已经添加发布工作流：

```text
.github/workflows/publish.yml
```

这个 workflow 会：

1. 安装依赖。
2. 执行 `pnpm lint` 和 `pnpm test`，用检出的模板验证移动端和 PC 生成结果。
3. 用 `npm pack` 生成发布包。在临时目录用 npm 安装这个包，运行 CLI 从 GitHub 拉取模板，验证 H5 和 PC 生成结果。
4. 使用 OIDC 将通过验证的同一份发布包上传到 npm。
5. 从 npm 安装本次发布的确切版本，再生成 H5 和 PC 项目。如果 npm 暂时查不到该版本，安装测试会限时等待。每次生成都会记录生成器版本和实际拉取的模板提交。

后续发布新版本：

```bash
pnpm version patch
git push
git push --tags
```

推送 `v*` tag 后，GitHub Actions 会自动发布。也可以在 GitHub Actions 页面手动运行 `Publish`。

## 本地测试

`pnpm test` 使用同级 `../base-vue3` 的最新本地提交生成两种项目，验证包名、环境变量和适配配置。模板在其他位置时，通过 `BASE_VUE_TEMPLATE_DIR` 指定本地 Git 仓库路径。测试使用临时目录和 `--local --yes`。

`npm run test:install` 从 npm 安装当前 `package.json` 中的确切版本，并使用 GitHub 在线模板生成两种项目。测试待发布包时，先运行 `npm pack`，再把生成的 `.tgz` 路径传给 `npm run test:install -- <包路径>`。

不要用 `pnpm dlx .\create-base-vue` 测本地目录包；`dlx` 会在临时目录里解析依赖，容易找不到相对路径。

推荐直接运行：

```bash
cd C:\Users\ZYuLi\web\create-base-vue
$env:GITEA_TOKEN_HOME="你的Token"
pnpm dev
```

或者从 `web` 目录直接执行入口文件：

```bash
cd C:\Users\ZYuLi\web
$env:GITEA_TOKEN_HOME="你的Token"
node .\create-base-vue\bin\create-base-vue.js
```

如果要模拟全局命令：

```bash
cd C:\Users\ZYuLi\web\create-base-vue
npm link

cd C:\Users\ZYuLi\web
$env:GITEA_TOKEN_HOME="你的Token"
create-base-vue
```

常用环境变量：

```bash
GITEA_TOKEN_HOME=你的Token
GITEA_URL=https://gitea.eventnet.cn
GITEA_OWNER=yulin
```

也可以直接传参生成本地 PC 项目。

```bash
npx create-base-vue --name dzdp2606-dp --type pc --width 1920 --height 1080 --local --yes
```

生成本地移动端项目。

```bash
npx create-base-vue --name dz2606 --type mobile --local --yes
```

## 流程

1. 询问项目名。
2. 检查当前目录下是否已有同名文件夹。
3. 询问是否创建并上传到 Gitea。
4. 如果选择上传，校验 Token 并检查 `https://gitea.eventnet.cn/yulin/<项目名>.git` 是否已存在。
5. 选择项目类型：移动端 H5 / PC 固定比例大屏。
6. PC 项目继续询问设计稿宽高。
7. 从 GitHub 拉取 `yulin96/base_vite_vue3`。
8. 删除模板里的 `renovate.json` 和 `.github/workflows` 工作流。
9. 修改包名并保留模板环境变量。网站标题和缓存名称可按项目在 `.env` 中填写。PC 模式写入设计稿尺寸、切换适配配置并保留 PC 互动说明。移动端保留通用 README 和项目指令。两种模式都继承 `DESIGN.md` 和项目检查。
10. 如果选择上传，创建 Gitea 仓库。
11. 如果选择上传，初始化 Git，设置 remote，提交并推送。
12. 显示安装依赖、启动开发的命令，并在交互式终端中自动进入新项目目录的子 Shell；非交互运行时显示 `cd` 命令。

## 参数

- `--name`：项目名，例如 `dzdp2606-dp`
- `--type`：`mobile` 或 `pc`
- `--width`：PC 设计稿宽度
- `--height`：PC 设计稿高度
- `--gitea`：Gitea 地址，默认 `https://gitea.eventnet.cn`
- `--owner`：Gitea 用户或组织，默认 `yulin`
- `--token`：Gitea Token，也可以用 `GITEA_TOKEN_HOME`
- `--public`：创建公开仓库，默认私有
- `--push`：上传到 Gitea；不传时交互询问
- `--local`：只生成本地项目，不校验 Gitea，也不上传
- `--yes` 跳过最终确认。未提供 `--local` 或 `--push` 时仍会询问是否推送。

## 注意

- 不上传时不会校验 Gitea Token，也不会检查仓库名。
- Token 不会写入项目文件。
- 上传时 remote 会设置为干净地址，例如 `https://gitea.eventnet.cn/yulin/dzdp2606-dp.git`。
- 推送使用本机已有 Git 凭据；Token 只用于 Gitea API 检查和创建仓库。
- 本机需要已有 `git` 命令。
