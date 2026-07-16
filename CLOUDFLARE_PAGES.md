# Cloudflare Pages 部署

SoundLeap 使用以下 Cloudflare 免费能力：

- Pages：托管 Vite 构建产物 `dist`
- Pages Functions：提供 `/api/*`
- D1：保存排行榜和挑战状态
- Secret：保存成绩凭证签名密钥

## 1. 创建 D1 数据库

在 Cloudflare 控制台进入 `Workers & Pages` → `D1 SQL database`，创建数据库：

```text
soundleap
```

在数据库 Console 中执行 [`migrations/0001_cloudflare_d1.sql`](./migrations/0001_cloudflare_d1.sql)，或者使用 Wrangler：

```bash
npx wrangler d1 migrations apply soundleap --remote
```

仓库中的 `wrangler.jsonc` 是 Pages 和本地开发共同使用的配置源，已绑定生产 D1。`wrangler pages dev` 仍会使用 `.wrangler/` 中的本地数据库；远程 migration 必须显式加上 `--remote`。

## 2. 创建 Pages 项目

将 GitHub 仓库连接到 Cloudflare Pages，使用以下构建配置：

| 配置                   | 值              |
| ---------------------- | --------------- |
| Framework preset       | Vite            |
| Build command          | `npm run build` |
| Build output directory | `dist`          |
| Root directory         | `/`             |
| Node.js version        | `22`            |

Pages 在没有顶层 `404.html` 时会自动按 SPA 方式回退到 `index.html`。`public/_routes.json` 将 Functions 调用限制在 `/api/*`，因此普通静态资源请求不会消耗 Functions 请求额度。

## 3. 配置 D1 binding

进入 Pages 项目：

```text
Settings → Bindings → Add → D1 database
```

配置：

```text
Variable name: DB
D1 database: soundleap
```

Production 和 Preview 环境都应绑定；修改 binding 后需要重新部署。

## 4. 配置签名 Secret

生成至少 32 字符的随机值：

```bash
openssl rand -base64 48
```

进入 Pages 项目：

```text
Settings → Variables and Secrets → Add
```

配置为加密 Secret：

```text
Name: SCORE_SIGNING_SECRET
Value: 上一步生成的随机值
```

Production 和 Preview 应使用不同值。不要将生产值写入 Git、`.env` 或 Pages 普通明文变量。

## 5. 绑定域名

首次部署成功后进入：

```text
Custom domains → Set up a custom domain
```

添加：

```text
toker.top
```

确认 Cloudflare DNS 中不再保留原来指向 `bynk5yj1j.helige.cc` 的记录。Pages 完成域名验证后会自动签发 HTTPS 证书。

## 本地完整预览

```bash
cp .dev.vars.example .dev.vars
npm run pages:dev
```

该命令会：

1. 构建前端
2. 对本地 D1 应用 migrations
3. 启动包含 Pages Functions 的本地服务

本地 D1 数据保存在 `.wrangler/`，不会提交到 Git。
