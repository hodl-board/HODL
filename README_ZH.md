# HODL

HODL 是一个可自行部署的个人投资组合管理面板，用于统一查看 Binance、OKX、Coinbase、Charles Schwab 和 Firstrade 账户中的资产。首个版本有意采用只读模式：系统会标准化持仓与交易数据，将资产价值换算为用户选择的基础货币，并计算投资组合表现，但不会执行任何交易。

本仓库包含可运行的应用：数据库驱动的投资组合仪表盘、标准化 PostgreSQL 数据结构、密码、邮箱免密链接与 Google 登录、真实只读 Binance、OKX 和 Coinbase 接口、Schwab 与 Firstrade CSV 导入、实时行情、财务计算服务、Docker 部署配置和单元测试。

仓库的 `mobile/` 目录还包含独立的 React + Capacitor iOS 客户端。移动端把本地 SPA 打包进应用，通过版本化的 `/api/mobile/v1` JSON API 复用本项目的数据库、投资组合计算和券商服务；它不会在 WebView 中直接加载线上网站。移动端采用短期 Access Token、可轮换 Refresh Token、可撤销设备会话和 TOTP MFA，iOS Refresh Token 保存在 Keychain 中。

英文文档请参阅 [README.md](./README.md)。

## 已实现内容

- Next.js 16 App Router、React 19、严格模式 TypeScript、Tailwind CSS 4 和 shadcn/ui
- 在根布局中全局启用 Vercel Web Analytics 和 Speed Insights
- 响应式投资组合仪表盘，包括汇总指标、历史走势图、资产配置图、持仓、近期交易、连接健康状态和最后同步时间
- 支持搜索、排序、筛选和分页的持仓表格
- 登录、仪表盘、持仓、交易、账户、连接、设置和管理后台页面
- 覆盖用户、券商连接、投资账户、资产、持仓、交易、投资组合快照、市场价格、汇率、同步任务、导入文件和审计日志的 Prisma 数据模型
- 真实 Binance 现货 HMAC 集成，包括凭证加密、只读权限强制校验、服务器时间同步、余额、USDT 估值、24 小时涨跌、交易分页，以及按 90 天窗口分页获取充值和提现历史
- 真实 OKX 只读账户集成，以及一条由服务器共享的公共行情 WebSocket；服务器合并所有在线用户实际持有的币种，每秒向页面推送一次最新价格，不会每秒写数据库
- 真实 Coinbase API Key 集成：凭证加密保存，支持 Ed25519 和 ECDSA，强制校验只读权限，并同步账户余额、分页交易记录和 Advanced Trade 成交
- 仪表盘、持仓、交易、账户、连接状态和投资组合快照全部按当前登录用户读取数据库；运行时页面不使用演示或模拟资产数据
- Schwab OAuth 授权码流程、CSRF state 校验、Token 加密存储，以及用于账户同步的统一 `BrokerAdapter` 框架
- 可替换的汇率提供商和市场数据提供商接口
- 用于加密券商 API Key 和 OAuth Token 的 AES-256-GCM 工具
- Auth.js 密码注册、一次性邮箱链接和 Google OAuth 登录；支持 Google 首次登录自动创建用户、用户与登录方式持久化、邮箱验证、无状态会话、CSRF 防护、Proxy 路由预检查，以及受保护布局中的第二层会话校验
- 每次登录可单独选择会话时长：默认在最后一次使用后 12 小时失效；勾选“30 天内保持登录”后，密码、邮箱链接和 Google 登录都会使用 30 天滚动会话
- 密码采用带随机盐且可升级版本的 `scrypt` 单向哈希；未验证邮箱不能使用密码登录；连续失败会触发数据库级限流；原先通过 Google 或邮箱链接创建的用户可以在“设置 → 安全”中补设密码
- 可选的 TOTP 双因素认证：支持扫码、手动导入密钥、30 秒动态码、单次恢复码、失败锁定，以及与每次登录会话绑定的 MFA 验证 Cookie
- 通用 CSV 持仓校验、逐行错误信息、SHA-256 文件指纹和交易指纹
- 明确的数据保留选项：断开 API 时可选择保留历史记录，或永久删除该连接同步的账户、持仓、交易和资产历史；Firstrade 与 Schwab 的 CSV 导入数据也可以单独删除，并受 MFA 保护
- 应用与 PostgreSQL 的 Docker Compose 服务配置
- 覆盖平均成本、已实现与未实现盈亏、总回报、资产配置、货币换算、投资组合聚合、CSV 校验、重复检测、凭证加密，以及 Binance、OKX 与 Coinbase 数据标准化的单元测试

当前界面只展示当前用户已经同步到 PostgreSQL 的真实记录。尚未连接账户时会显示明确的空状态，不会展示样例金额。

## 项目架构

```text
src/
├── app/                         Next.js 路由、布局和 Auth.js 处理器
├── components/                  产品界面和项目内维护的 shadcn 组件
├── lib/                         环境变量、格式化工具和延迟初始化的 Prisma 访问
└── modules/
    ├── auth/                    凭证加密与认证服务
    ├── broker-connections/      统一适配器接口和券商适配器
    ├── currency/                可替换的汇率提供商
    ├── imports/                 CSV 解析、校验和重复检测
    ├── market-prices/           可替换的市场数据提供商
    ├── portfolio/               用户数据访问、聚合和收益计算
    └── sync/                    可接入任务队列的同步执行器
prisma/
├── migrations/                 带版本管理的 PostgreSQL 数据库迁移
└── schema.prisma               领域数据模型
```

投资组合模块只处理标准化后的领域对象，不需要了解 Binance、OKX、Coinbase、Schwab、Firstrade 或 CSV 文件各自的数据格式。因此，交易 API、未来新增的券商以及新的行情提供商不会把平台特有逻辑带入财务计算或界面组件。

Prisma 和环境变量解析采用延迟初始化。Next.js 在构建过程中可能会加载服务端模块，因此数据库客户端和运行时密钥不会在模块导入时立即初始化。

## 本地开发

环境要求：Node.js 22+、npm，以及 PostgreSQL 15+ 或 Docker。

1. 在 Google Cloud Console 中配置 OAuth 同意屏幕，并为 Web 应用创建
   **OAuth 客户端 ID**。本地开发需要添加：

   - 已获授权的 JavaScript 来源：`http://localhost:3000`
   - 已获授权的重定向 URI：`http://localhost:3000/api/auth/callback/google`

2. 复制环境变量示例、生成密钥，并填入 Google OAuth 凭证：

   ```bash
   cp .env.example .env
   openssl rand -base64 32  # AUTH_SECRET
   openssl rand -base64 32  # ENCRYPTION_KEY
   ```

   ```dotenv
   AUTH_GOOGLE_ID="你的客户端ID.apps.googleusercontent.com"
   AUTH_GOOGLE_SECRET="你的客户端密钥"
   ```

3. 安装依赖并初始化数据库：

   ```bash
   npm install
   npm run db:generate
   npm run db:deploy
   ```

4. 启动开发服务器：

   ```bash
   npm run dev
   ```

打开 `http://localhost:3000`。新邮箱用户点击 **Create an account**，设置至少
12 个字符的密码，并通过一次性邮件链接验证邮箱；完成验证前不能使用密码登录。
已有用户可以使用密码、一次性邮箱链接或 Google 登录。Google 用户首次登录时仍会
自动创建账户；在密码功能上线前已经注册的用户，可以在 **Settings → Security**
中补设密码。

### 启用 MFA 双因素认证

1. 登录后打开 **Settings → Security**，点击 **Set up MFA**。
2. 使用 Google Authenticator、Microsoft Authenticator、1Password、Bitwarden
   或其他兼容 TOTP 的应用扫描二维码；也可以复制页面上的密钥手动导入。
3. 输入应用生成的 6 位动态码完成启用，然后立即保存页面显示的 10 个单次
   恢复码。恢复码只显示一次，并且每个只能使用一次。

启用后，无论使用密码、邮箱链接还是 Google，每个新的登录会话都需要再完成一次 MFA 验证。动态码采用
30 秒周期，只接受当前或相邻一个时间窗口；同一个动态码不能重复使用。连续
失败 5 次会锁定 15 分钟。TOTP 密钥使用 `ENCRYPTION_KEY` 加密后保存，恢复码
只保存 SHA-256 摘要。

### 连接 Binance 现货账户

1. 在 Binance API 管理中创建 API Key，并开启**读取权限**。
2. 关闭**现货及杠杆交易**和**提现权限**。如果开启其中任何一项，HODL
   会拒绝保存该密钥。服务器拥有固定出口 IP 时，建议同时配置 IP 白名单。
3. 打开 HODL 的 **Connections** 页面，填写 API Key 和 Secret Key，然后点击
   **Connect and sync Binance**。Secret Key 会在写入数据库前加密，且永远不会
   返回浏览器。

当前集成覆盖 Binance 现货钱包：当前余额、市场价格、24 小时涨跌、已发现
交易对的现货成交记录、加密货币充值和提现。Binance 的现货成交接口必须逐个
交易对查询，并不存在一次返回全账户成交历史的接口。HODL 会根据当前余额、
充值/提现历史和之前同步过的资产发现交易对；如果某项资产只通过交易买入后又
全部卖出，可能仍需要后续的历史交易对发现或导入功能。合约、杠杆、Convert、
资金账户和 Simple Earn 属于独立 Binance 产品接口，不会伪装成现货数据。

如果 HODL 服务器位于 Binance.com API 不提供服务的地区，Binance 可能返回
HTTP 451。此时应把服务器部署到 Binance 支持的地区；HODL 不会把用户密钥
转发到任何非官方代理。

### 连接 OKX 账户

1. 在 OKX API 管理中创建 API Key，只开启 **Read** 权限，并关闭交易和提现。
2. 在 **Connections** 页面填写 API Key、Secret Key 和 Passphrase，然后连接账户。
3. 账户余额与交易记录在登录时和在线期间按同步策略更新；实时价格通过无需用户
   密钥的 OKX 公共 WebSocket 获取。

默认公共行情地址为：

```dotenv
OKX_PUBLIC_WS_URL="wss://ws.okx.com:8443/ws/v5/public"
```

同一应用实例只建立一条 OKX WebSocket，并合并所有在线用户的持仓币种。行情在
服务器内存中实时更新，再按一秒一次的频率合并发送给页面；数据库仍由账户同步
流程更新，避免每秒产生大量写入。页面关闭后，最后一个订阅者离线 30 秒，服务器
会主动断开空闲连接。

### 连接 Coinbase 账户

1. 打开 [Coinbase API 设置](https://www.coinbase.com/settings/api)，创建
   Secret API Key，建议选择 Ed25519。
2. 权限只开启 **View**，关闭 **Trade** 和 **Transfer**；服务器有固定出口 IP
   时，建议同时设置 IP 白名单。
3. 在 **Connections** 页面完整粘贴 Key Name
   (`organizations/.../apiKeys/...`) 和 API Secret，然后点击
   **Connect and sync Coinbase**。

HODL 会先加密凭证，再验证权限并同步余额、已完成的买卖、充值、提取、转账与奖励。
Ed25519 Base64 密钥和 ECDSA PEM 私钥会被自动识别。

### 授权 Charles Schwab

1. 在 Schwab Developer Portal 中创建 **Trader API - Individual** 应用，并
   等待应用状态变为可用。
2. 注册准确的 HTTPS 回调地址，路径必须以 `/api/schwab/callback` 结尾。
   发起授权时也必须通过同一个域名访问 HODL。
3. 在 `.env` 中填写应用配置并重启 HODL：

   ```dotenv
   SCHWAB_CLIENT_ID="你的App Key"
   SCHWAB_CLIENT_SECRET="你的App Secret"
   SCHWAB_CALLBACK_URL="https://你的域名/api/schwab/callback"
   ```

4. 打开 **Connections**，点击 **Connect Schwab**。登录和账户授权页面完全由
   Schwab 提供；HODL 只保存加密后的 OAuth Token，不会取得或保存 Schwab
   用户名和密码。

Schwab OAuth 授权和 Token 持久化已经完成；账户、持仓、余额和交易记录同步是
下一阶段。

## 使用 Docker Compose 部署

创建 `.env` 文件，为 `POSTGRES_PASSWORD`、`AUTH_SECRET` 和
`ENCRYPTION_KEY` 设置高强度值，并配置有效的 `AUTH_GOOGLE_ID` 和
`AUTH_GOOGLE_SECRET`。Google 后台的重定向 URI 必须使用你的公网 HTTPS
域名并以 `/api/auth/callback/google` 结尾，然后运行：

```bash
docker compose up --build -d
```

应用会等待 PostgreSQL 就绪，执行仓库中已有的数据库迁移，然后在 3000 端口提供服务。生产环境应在容器前方配置 nginx、Caddy 或其他反向代理，用于处理 TLS、请求大小限制和网络层限流。不要将 PostgreSQL 直接暴露到公网。

如果部署多个应用实例，还需要配置共享的 Next.js 缓存、固定的 `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` 和部署标识。OKX 行情连接目前按应用实例共享；多实例部署若要保证全站只有一条连接，应把行情中心拆成独立常驻进程并通过 Redis Pub/Sub 分发。单实例容器不需要这些额外配置。

## 验证命令

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check
npx prisma validate
```

## 财务计算假设

- 平均成本采用移动加权平均法，不采用先进先出法（FIFO）或指定批次法。
- 买入手续费计入成本基础；卖出手续费从卖出所得和已实现收益中扣除。
- 卖出数量超过当前记录持仓数量时，系统会拒绝计算。
- 入金和出金属于外部现金流，不计为投资收益。
- 用户自有账户之间的转账不会产生收益，也不会重置成本基础。后续同步阶段会关联相匹配的转出和转入记录。
- 质押奖励按收入类交易处理，但不会自动推断特定司法辖区的税务成本基础。
- 接入真实交易数据后，加密货币之间的兑换应标准化为一笔资产处置和一笔资产购入。
- 成本基础缺失时保持为 `null`，HODL 不会将其虚构为零。这类持仓仍计入投资组合市值，但不会计入未实现收益合计，并会在界面中明确标识。
- 数据库金额使用 PostgreSQL 高精度 Decimal 字段。Binance 返回的字符串金额会在持久化边界转换，并且只在展示时进行舍入。
- 当前资产价值使用所选提供商的最新汇率；历史交易和投资组合快照应使用对应时间点的汇率。

以上计算仅用于投资组合分析，不构成税务建议。

## 安全模型

- 券商凭证在写入数据库前使用随机 96 位 Nonce 和 AES-256-GCM 认证加密。`ENCRYPTION_KEY` 解码后必须正好为 32 字节，并且应与数据库分开备份。
- 任何密钥都不使用 `NEXT_PUBLIC_` 前缀，因此不会被打包到浏览器代码中。
- Binance 连接必须使用只读 API Key，且不得开启提现权限。
- Coinbase 连接必须只开启 View，并关闭 Trade 与 Transfer 权限。
- Schwab Access Token 和 Refresh Token 使用相同的加密凭证封装，并且只允许在服务端刷新。
- Auth.js 提供带签名的 HTTP-only、SameSite Cookie 和请求伪造防护。生产流量必须使用 HTTPS，以确保 Cookie 启用 Secure 属性。
- 密码采用 Node.js `scrypt` 和独立随机盐进行单向哈希，明文密码不会保存或写入日志。密码登录失败次数会按邮箱和客户端 IP 的私有 HMAC 摘要进行限制，限流表不会保存原始邮箱或 IP。
- Web 端 Auth.js Cookie 仅属于浏览器会话实现。密码校验、会话时长策略与 MFA 已拆分为独立服务，未来 iOS 可以在版本化移动端 API 后复用同一套规则。原生应用应使用短期 Access Token 和可轮换 Refresh Token，不应解析或复用浏览器 Cookie。
- 密码账户必须先通过一次性邮件链接验证邮箱；Google 登录也只接受 Google 已确认的邮箱。HODL 会保存 Google 账号关联、邮箱、显示名称和头像，但不会保存 Google Access Token、Refresh Token 或 ID Token，因为本应用不需要访问 Gmail、Drive 或其他 Google 服务。
- 用户启用 MFA 后，密码、邮箱链接或 Google 身份验证都只是第一步；受保护页面和服务端数据操作还会检查绑定到当前登录会话的 MFA 签名 Cookie。MFA Cookie 不能跨用户或跨登录会话复用，其有效期会与本次选择的 12 小时或 30 天会话保持一致。
- Proxy 只负责快速的乐观式路由预检查。受保护布局以及未来所有数据访问和修改函数都必须独立校验会话及数据所有权。
- 断开连接和删除导入数据等破坏性操作必须经过明确确认；启用 MFA 后还要提供新的动态码或恢复码，并写入去除敏感信息的审计记录。删除范围严格限定在所选券商连接，不会影响其他券商中代码相同的持仓。
- 敏感 Route Handler 启用前，必须使用 Zod 校验请求体，并同时配置应用层和反向代理层的限流。
- 不得记录登录凭证、OAuth 或券商接口的请求体。加密工具和适配器不会提供包含密钥的调试输出。

密码用户仍可通过邮箱所有权或 Google 登录找回账户。HODL 的 TOTP MFA 会在密码、邮箱链接或 Google 登录之后统一生效，删除数据等敏感操作仍需新的验证码。生产部署时，应把 Google OAuth 同意屏幕、授权来源和重定向 URI 严格限制在部署方控制的域名内。

## 同步设计

`runBrokerSync()` 是一个与具体任务队列无关的编排边界。它通过标准化适配器加载账户、持仓、交易和余额，并报告可预测的同步进度。生产实现建议遵循以下流程：

1. 创建 `SyncJob`，并取得对应券商连接的独占锁。
2. 只在适配器调用期间解密凭证。
3. 在券商限流允许的情况下，并行获取互不依赖的数据。
4. 使用数据库事务更新标准化记录，并保留数据源时间戳。
5. 刷新市场价格和汇率，计算投资组合快照，然后将任务标记为成功。
6. 仅保存经过清理的错误代码和错误信息，不保存可能包含凭证的响应内容。

MVP 可以通过 Cron 驱动的工作进程调用该边界。以后迁移到 Redis、RabbitMQ 或数据库任务队列时，不需要修改适配器或投资组合计算代码。

## 后续开发里程碑

- 将 Binance 覆盖范围扩展到 Convert、资金账户、Simple Earn、杠杆和合约，并把它们明确建模为不同账户类型。
- 为 Binance 无法通过交易对必填接口自动发现的“已全部卖出”现货资产增加历史交易对发现或导入流程。
- 完成 Schwab Refresh Token 轮换、账户和持仓标准化，以及交易记录分页。
- 持久化同步进度，增加重试、指数退避和锁机制，并调度工作进程。
- 接入生产级市场数据提供商、历史汇率和每日投资组合快照。
- 为连接、导入和同步操作增加带审计、限流和 Zod 校验的 Route Handler。
- 增加浏览器级无障碍测试和端到端测试。

交易功能有意排除在 MVP 之外。将来可以在统一适配器中增加明确的能力标识，并通过独立且需要强确认的交易接口提供交易功能，而无需修改现有的只读投资组合聚合逻辑。
