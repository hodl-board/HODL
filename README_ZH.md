# HODL

[![许可证：AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)
[![移动端：Apache 2.0](https://img.shields.io/badge/mobile-Apache--2.0-green.svg)](./mobile/LICENSE)
[![状态：Alpha](https://img.shields.io/badge/status-alpha-orange.svg)](#项目状态)

[English](./README.md) · [官网](https://hodlboard.com) · [安全政策](./SECURITY.md) · [贡献指南](./CONTRIBUTING.md) · [许可范围](./LICENSING.md)

![HODL——所有投资，一目了然](./public/readme/hodl-overview-zh.png)

HODL 是一个可自行部署、严格只读的投资组合管理工具。它把加密货币交易所和券商账户集中到一个仪表盘，统一持仓与交易数据，换算为你选择的基础货币，并计算投资组合表现。

HODL 不会执行任何交易。

> [!WARNING]
> HODL 目前是面向有技术经验的自托管用户的 Alpha 软件。请备份数据、只使用只读凭证，并以原始金融机构记录为准。HODL 不提供投资、税务、会计或法律建议。

## 核心能力

- 统一查看 Binance、OKX、Coinbase、Charles Schwab 和 Firstrade
- 展示实时余额、持仓、交易、资产配置和投资表现
- 强制检查只读权限，并加密保存券商凭证
- 支持密码、邮箱链接和 Google 登录，可选 TOTP 双因素认证
- 提供响应式 Next.js Web 应用和 React + Capacitor 原生 iOS 客户端
- 使用 PostgreSQL + Prisma，并按用户隔离数据和记录审计日志
- 支持 CSV 校验、重复检测和明确的数据删除控制
- 支持 Docker Compose 部署，拥有 136 项单元测试

## 支持的数据源

| 平台           | 连接方式           | 当前覆盖范围                          |
| -------------- | ------------------ | ------------------------------------- |
| Binance        | 只读 API           | 现货余额、行情、成交、充值和提现      |
| OKX            | 只读 API           | 交易与资金账户余额、成交、充值和提现  |
| Coinbase       | View-only API      | 余额、交易、Advanced Trade 成交和奖励 |
| Charles Schwab | CSV + 实验性 OAuth | CSV 导入；OAuth 账户同步仍在开发中    |
| Firstrade      | CSV                | 持仓和交易导入                        |

仪表盘只展示当前用户已同步的真实记录。未连接的账户会保持空白，不会用演示金额替代。

## 架构

```mermaid
flowchart LR
    Sources["券商 API 与 CSV 文件"] --> Adapters["只读适配器"]
    Adapters --> Database["标准化 PostgreSQL 数据"]
    Quotes["市场价格与汇率"] --> Services["投资组合服务"]
    Database --> Services
    Services --> Web["Next.js Web 应用"]
    Services --> API["移动端 API"]
    API --> iOS["Capacitor iOS 应用"]
```

平台特有的数据格式只存在于适配器层。投资组合计算和界面只使用标准化记录，因此新增平台时不需要重写财务逻辑。

## 快速开始

环境要求：Node.js 22+、npm，以及 PostgreSQL 15+ 或 Docker。

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:deploy
npm run dev
```

为 `AUTH_SECRET` 和 `ENCRYPTION_KEY` 分别生成独立的高强度密钥，并在 `.env` 中配置至少一种登录方式。然后打开 [http://localhost:3000](http://localhost:3000)。

使用容器部署：

```bash
docker compose up --build -d
```

生产环境必须使用 HTTPS，且不得把 PostgreSQL 直接暴露到公网。配置项参阅 [.env.example](./.env.example)，iOS 开发参阅 [mobile/README.md](./mobile/README.md)。

## 安全要点

- 交易所密钥只能开启读取权限，必须关闭交易、转账和提现。
- 券商凭证与 OAuth Token 在保存前使用 AES-256-GCM 加密。
- 密码采用可升级的 `scrypt` 哈希；敏感操作可以要求新的 MFA 验证。
- 密钥只存在于服务端，禁止使用 `NEXT_PUBLIC_` 环境变量。
- 所有查询与修改都必须同时校验登录会话和数据所有权。
- 生产部署需要 HTTPS、数据库隔离、限流、安全更新和备份。

请按照 [SECURITY.md](./SECURITY.md) 私密报告漏洞。不要在 Issue 中提交真实密钥、账户标识、投资组合文件或个人财务数据。

## 项目状态

投资组合计算、标准化数据、导入、凭证加密、身份认证和提供商数据标准化已经过充分的单元测试。实时同步、iOS 客户端、MFA 流程和自托管生产运行在 `1.0` 前仍属于**实验性功能**。

当前重点：

- 完成 Schwab 账户、持仓和交易同步；
- 增加带锁、重试和进度记录的持久化后台任务；
- 完善历史行情、汇率与每日快照；
- 增加浏览器级无障碍和端到端测试。

`1.0` 之前 API 和数据库迁移仍可能变化。欢迎贡献，请先阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 开发检查

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check
npx prisma validate
npm --prefix mobile run build
```

## 许可证与商标

HODL 服务端、Web 应用、数据库代码和 API 采用 [GNU AGPL v3.0 only](./LICENSE)（`AGPL-3.0-only`）许可。通过网络提供修改版时，必须向其用户提供对应源代码。为适配应用商店分发，[`mobile/`](./mobile) 下的独立客户端单独采用 [Apache License 2.0](./mobile/LICENSE)。准确的适用范围请参阅 [LICENSING.md](./LICENSING.md)。AGPL 覆盖部分的商业许可可另行协商。

软件许可证不授予将 HODL 名称、美术素材、Logo 或 App 图标用作修改版产品或托管服务品牌的权利，详情请参阅 [HODL 商标政策](./TRADEMARKS.md)。HODL 与任何受支持的交易所、券商、Apple 或 Google 均不存在附属或认可关系；第三方名称和商标归其权利人所有。
