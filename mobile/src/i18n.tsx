import { type ReactNode, useEffect, useMemo, useState } from "react";
import { I18nContext, type I18nValue, type Locale } from "./i18n-context";

const zh: Record<string, string> = {
  "Secure portfolio": "安全投资组合",
  "Sign in to HODL": "登录 HODL",
  "One account for a complete view of stocks and digital assets.":
    "一个账户，查看股票与数字资产的完整表现。",
  Email: "邮箱",
  Password: "密码",
  "Enter password": "输入密码",
  "Keep me signed in on this device": "在这台设备上保持登录",
  "Sign in": "登录",
  "Continue with Google": "通过 Google 登录",
  "Continue with Apple": "通过 Apple 登录",
  "or use email": "或使用邮箱",
  "No account?": "没有账户？",
  "Create account": "创建账户",
  "Read-only access": "只读访问",
  "Encrypted credentials": "凭证加密",
  "Create your account": "创建你的账户",
  "Get started with HODL": "开始使用 HODL",
  "Verify your email after creating the account.":
    "创建账户后，请通过邮件完成验证。",
  Name: "姓名",
  "Your name": "你的姓名",
  "At least 12 characters": "至少 12 位",
  "Confirm password": "确认密码",
  "Enter again": "再次输入",
  "Already have an account?": "已有账户？",
  "Back to sign in": "返回登录",
  Back: "返回",
  "Verify identity": "验证身份",
  "Enter the 6-digit authenticator code or a recovery code.":
    "输入身份验证器中的 6 位动态码，也可以使用恢复码。",
  "Verify and sign in": "验证并登录",
  Refresh: "刷新",
  Overview: "概览",
  Holdings: "持仓",
  Transactions: "交易",
  Intelligence: "舆情",
  Accounts: "账户",
  Settings: "设置",
  "View source code": "查看源代码",
  Menu: "菜单",
  Close: "关闭",
  "Portfolio overview": "投资组合",
  "Today's portfolio overview": "今日资产概览",
  "Hello, {name}": "你好，{name}",
  "{count} assets": "{count} 项资产",
  "Market events affecting your holdings": "影响持仓的重要事件",
  "Activity across all accounts": "所有账户的活动记录",
  "{count} investment accounts": "{count} 个投资账户",
  "Preferences and security": "偏好与安全",
  Retry: "重试",
  "Loading…": "正在加载…",
  "Syncing your latest portfolio data": "正在同步最新投资组合数据",
  "Total portfolio value": "总资产估值",
  "Market data updated": "市场数据已更新",
  today: "今日",
  All: "全部",
  "Daily gain": "今日盈亏",
  "Unrealized gain": "未实现盈亏",
  "Asset allocation": "资产分布",
  "Top holdings": "前五大持仓",
  "Largest positions by market value": "按实时市值排序",
  "View all": "查看全部",
  "Connect an account to view top holdings": "连接账户后即可查看主要持仓",
  "{count} classes": "{count} 类",
  "Connect an account to view allocation": "连接账户后即可查看资产分布",
  "Connection status": "连接状态",
  "No data sources yet": "尚未添加数据源",
  "Waiting for portfolio snapshots": "等待投资组合快照",
  Sort: "排序",
  "Value: high to low": "市值：从高到低",
  "Daily change: high to low": "涨跌幅：从高到低",
  "Return: high to low": "收益率：从高到低",
  "Symbol: A to Z": "代码：A 到 Z",
  "Date: newest first": "日期：最新优先",
  "Date: oldest first": "日期：最早优先",
  "Amount: high to low": "金额：从高到低",
  "Amount: low to high": "金额：从低到高",
  "No holdings": "暂无持仓",
  "Position value": "持仓市值",
  Today: "今日盈亏",
  "Total return": "累计盈亏",
  "Total profit / loss": "总盈亏",
  Quantity: "数量",
  "Avg. cost": "平均成本",
  "Market price": "市场价",
  "No cost basis": "暂无成本",
  "vs. yesterday": "较昨日",
  "current holdings": "当前持仓",
  "Live market prices": "实时市场价格",
  "Using last prices": "使用上次行情",
  "No transactions": "暂无交易记录",
  "Page {page} of {total}": "第 {page} / {total} 页",
  Previous: "上一页",
  Next: "下一页",
  "No investment accounts": "暂无投资账户",
  "Investment accounts": "投资账户",
  "Included in portfolio total": "已计入投资组合总额",
  "Connect Binance Spot with a read-only API key":
    "使用只读 API Key 连接 Binance 现货账户",
  Connected: "已连接",
  Saved: "已保存",
  "Not connected": "未连接",
  "Last sync": "上次同步",
  Access: "访问权限",
  "Read only": "只读",
  "Check permissions": "请检查权限",
  "Open Binance API Management": "打开 Binance API 管理",
  "Create a key in Binance, then return here to paste it":
    "在 Binance 创建密钥后，返回这里粘贴",
  "Create an HMAC API key in Binance": "在 Binance 创建 HMAC API Key",
  "Enable Reading; disable trading and withdrawals":
    "仅开启读取，关闭交易与提现权限",
  "Copy the API Key and Secret Key before leaving Binance":
    "离开 Binance 前复制 API Key 和 Secret Key",
  "API Key": "API Key",
  "Secret Key": "Secret Key",
  "Paste Binance API Key": "粘贴 Binance API Key",
  "Paste Binance Secret Key": "粘贴 Binance Secret Key",
  "Hide secret": "隐藏 Secret Key",
  "Show secret": "显示 Secret Key",
  "Keys are encrypted before storage. HODL never displays your Secret Key again.":
    "密钥会加密保存，HODL 此后不会再次显示你的 Secret Key。",
  "API credentials": "API 凭证",
  "Encrypted and saved on the server": "已在服务器加密保存",
  "Replace API credentials": "更换 API 凭证",
  "Update and sync": "更新并同步",
  "Encrypt, connect and sync": "加密、连接并同步",
  "Binance connection failed.": "Binance 连接失败。",
  "Exchange connection failed.": "交易所连接失败。",
  "Crypto exchanges": "加密货币交易所",
  "Select to configure": "选择后配置",
  "Connect OKX with a read-only API key": "使用只读 API Key 连接 OKX",
  "Open OKX API settings": "打开 OKX API 设置",
  "Create a key in OKX, then return here to paste it":
    "在 OKX 创建密钥后，返回这里粘贴",
  "Create an API key and choose a Passphrase":
    "创建 API Key，并设置 Passphrase",
  "Enable Read only; disable Trade and Withdraw":
    "仅开启只读，关闭交易和提现权限",
  "Copy the API Key, Secret Key and Passphrase":
    "复制 API Key、Secret Key 和 Passphrase",
  "Connect Coinbase with a view-only API key":
    "使用仅查看权限的 API Key 连接 Coinbase",
  "Open Coinbase API settings": "打开 Coinbase API 设置",
  "Create a key in Coinbase, then return here to paste it":
    "在 Coinbase 创建密钥后，返回这里粘贴",
  "Create an Ed25519 API key in Coinbase": "在 Coinbase 创建 Ed25519 API Key",
  "Choose View only; disable Trade and Transfer":
    "选择仅查看，关闭交易和转账权限",
  "Copy the Key name and API secret": "复制 Key name 和 API secret",
  "Key name": "Key name",
  "API secret": "API secret",
  "Paste the Ed25519 Base64 secret or ECDSA private key":
    "粘贴 Ed25519 Base64 Secret 或 ECDSA Private Key",
  "Paste API Key": "粘贴 API Key",
  "Paste Secret Key": "粘贴 Secret Key",
  Passphrase: "Passphrase",
  "Passphrase chosen when creating the key": "创建密钥时设置的 Passphrase",
  "Stock brokers": "股票券商",
  "Official websites": "官方网站",
  "Import positions, transactions, or both": "导入持仓、交易记录，或同时导入",
  "Export positions": "导出持仓",
  "Export transactions": "导出交易记录",
  "Positions CSV": "持仓 CSV",
  "Transactions CSV": "交易记录 CSV",
  "Account history CSV": "账户历史 CSV",
  "Preview and import CSV": "预览并导入 CSV",
  "Confirm import": "确认导入",
  "CSV import failed.": "CSV 导入失败。",
  "Review these changes. Nothing has been imported yet.":
    "请检查以下变更，目前尚未导入任何数据。",
  "Choose a Firstrade CSV file first.": "请先选择 Firstrade CSV 文件。",
  "Choose a Schwab positions or transactions CSV first.":
    "请先选择 Schwab 持仓或交易记录 CSV。",
  "Sign in to manage your Schwab brokerage account":
    "登录并管理 Schwab 券商账户",
  "Open Schwab": "打开 Schwab",
  "Export the official account-history CSV": "导出官方账户历史 CSV",
  "Open Firstrade export": "打开 Firstrade 导出页面",
  Authorized: "已授权",
  "CSV imported": "已导入 CSV",
  Imported: "已导入",
  "Not imported": "未导入",
  "Enter a valid OKX API key, Secret key, and Passphrase.":
    "请输入有效的 OKX API Key、Secret Key 和 Passphrase。",
  "OKX rejected the key, Secret key, Passphrase, signature, or IP allowlist.":
    "OKX 拒绝了密钥、Passphrase、签名或 IP 白名单设置。",
  "The OKX request could not be completed.": "无法完成 OKX 请求。",
  "Enter a valid Coinbase key name and API secret.":
    "请输入有效的 Coinbase Key name 和 API secret。",
  "Coinbase rejected the API key, signature, permission, or IP allowlist.":
    "Coinbase 拒绝了 API Key、签名、权限或 IP 白名单设置。",
  "The Coinbase request could not be completed.": "无法完成 Coinbase 请求。",
  "Enter a valid Binance API key and secret key.":
    "请输入有效的 Binance API Key 和 Secret Key。",
  "Too many connection attempts. Wait five minutes and try again.":
    "连接尝试过多，请等待五分钟后重试。",
  "Binance rejected this key. Check the key, IP allowlist, and read permission.":
    "Binance 拒绝了这个密钥，请检查密钥、IP 白名单和读取权限。",
  "The server clock is outside Binance's allowed window. Please try again.":
    "服务器时间超出 Binance 允许范围，请重试。",
  "The Binance request could not be completed.": "无法完成 Binance 请求。",
  "Portfolio preferences": "投资组合偏好",
  "Choose how HODL displays and calculates your portfolio.":
    "选择 HODL 展示和计算投资组合的方式。",
  "US Dollar": "美元",
  "Hong Kong Dollar": "港币",
  "Chinese Yuan": "人民币",
  Tether: "泰达币",
  "Portfolio values use the latest available reference rate.":
    "投资组合使用最新可用参考汇率计算。",
  "Hide balances below $1": "隐藏低于 $1 的余额",
  "Hide small positions without deleting imported data.":
    "隐藏小额持仓，但不会删除已导入的数据。",
  "Save changes": "保存更改",
  "Portfolio preferences saved.": "投资组合偏好已保存。",
  "Change password": "修改密码",
  "Add password": "添加密码",
  "Use at least 12 characters for your new password.":
    "新密码至少需要 12 个字符。",
  "Current password": "当前密码",
  "New password": "新密码",
  "Confirm new password": "确认新密码",
  "Password changed successfully.": "密码修改成功。",
  "Password added successfully.": "密码添加成功。",
  "Current password is incorrect.": "当前密码不正确。",
  "Password could not be saved. Please try again.":
    "密码暂时无法保存，请重试。",
  "Authenticator MFA": "验证器两步验证",
  "MFA is enabled for this account.": "此账户已开启两步验证。",
  "Require a code from your authenticator when signing in.":
    "登录时需要输入验证器生成的动态码。",
  Enabled: "已开启",
  Off: "未开启",
  "Set up MFA": "开启两步验证",
  "Disable MFA": "关闭两步验证",
  "Current MFA or recovery code": "当前动态码或恢复代码",
  "HODL MFA setup QR code": "HODL 两步验证设置二维码",
  "Scan with an authenticator app, or copy the setup key.":
    "使用验证器扫描，或复制下方设置密钥。",
  "6-digit authenticator code": "6 位验证器动态码",
  "Verify and enable MFA": "验证并开启 MFA",
  "Save these recovery codes now": "请立即保存这些恢复代码",
  "MFA is enabled. Save these recovery codes now.":
    "MFA 已开启，请立即保存这些恢复代码。",
  "MFA has been disabled.": "MFA 已关闭。",
  "MFA could not be disabled.": "暂时无法关闭 MFA。",
  "MFA could not be enabled.": "暂时无法开启 MFA。",
  "MFA setup could not be started.": "暂时无法开始 MFA 设置。",
  "The verification or recovery code is invalid.": "动态码或恢复代码无效。",
  "Display preference could not be saved.": "无法保存显示偏好。",
  "Negative-value positions are always hidden.": "负值持仓始终隐藏。",
  "Base currency": "基础货币",
  "Data security": "数据安全",
  "Read-only mode": "只读模式",
  "Mobile session": "移动会话",
  Encrypted: "已加密",
  Language: "语言",
  Appearance: "外观",
  System: "跟随系统",
  Light: "浅色",
  Dark: "深色",
  Chinese: "中文",
  English: "English",
  "Sign out": "退出登录",
  "HODL provides portfolio analytics, does not execute trades, and is not investment advice.":
    "HODL 提供投资组合分析，不执行交易，也不构成投资建议。",
  "Account created. Verify your email, then return to sign in.":
    "账户已创建。请先查收验证邮件，然后回来登录。",
  "Email or password is incorrect, or the email is not verified.":
    "邮箱或密码不正确，或邮箱尚未验证。",
  "Too many attempts. Try again later.": "尝试次数过多，请稍后再试。",
  "The authentication or recovery code is incorrect.": "动态码或恢复码不正确。",
  "Too many verification failures. Try again later.":
    "验证失败次数过多，请稍后再试。",
  "Verification expired. Sign in again.": "验证已过期，请重新登录。",
  "Your session expired. Sign in again.": "登录已过期，请重新登录。",
  "Check the email format and entered information.":
    "请检查邮箱格式和填写内容。",
  "This email is already registered.": "这个邮箱已经注册，请直接登录。",
  "Registration is temporarily unavailable.":
    "注册服务暂时不可用，请稍后再试。",
  "Registration failed. Try again later.": "注册失败，请稍后再试。",
  "Social sign-in is not configured for this app yet.":
    "当前版本尚未完成此登录方式的配置。",
  "Google or Apple could not verify this account.":
    "Google 或 Apple 无法验证这个账户。",
  "Google sign-in expired. Please try again.": "Google 登录已过期，请重试。",
  "This Google login is linked to a different app client.":
    "此 Google 登录属于不同的应用客户端。",
  "Google returned an identity from an unexpected issuer.":
    "Google 返回了来源异常的身份信息。",
  "The email returned by the login provider is not verified.":
    "登录服务返回的邮箱尚未通过验证。",
  "Request failed. Try again later.": "请求失败，请稍后重试。",
  "Cannot connect to HODL. Check the network and server address.":
    "无法连接 HODL 服务，请检查网络和服务器地址。",
  "Live data": "实时数据",
  "Live source temporarily unavailable": "实时数据源暂时不可用",
  "No live news for your holdings": "暂时没有与你持仓相关的实时资讯",
  "No live news for this filter": "当前筛选条件下没有实时资讯",
  "Market pulse": "市场温度",
  "Attention map": "关注地图",
  "Sentiment from recent live coverage": "近期真实报道的情绪变化",
  "Leaning positive": "偏积极",
  "New events": "新增事件",
  "Needs attention": "需要关注",
  "Related holdings": "关联持仓",
  Stocks: "美股",
  Crypto: "加密货币",
  Stock: "股票",
  Cash: "现金",
  Buy: "买入",
  Sell: "卖出",
  Deposit: "入金",
  Withdrawal: "出金",
  Dividend: "股息",
  "Staking reward": "质押奖励",
  Other: "其他",
  Healthy: "正常",
  Disconnected: "已断开",
  "Important signals": "重要信号",
  "Duplicate coverage merged": "已合并重复报道",
  "Why it matters": "为什么值得关注",
  Relevance: "相关度",
  "Original publisher": "原始发布方",
  "Sources merged": "个来源已合并",
  "Open original source": "打开原始报道",
  Sentiment: "情绪",
  Coverage: "报道数",
  "Automated ranking is for research only and is not investment advice.":
    "自动排序仅用于研究，不构成投资建议。交易前请核对原始来源。",
};

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = window.localStorage.getItem("hodl.locale");
    return saved === "en" ? "en" : "zh-CN";
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem("hodl.locale", locale);
  }, [locale]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale: setLocaleState,
      t: (key, values) => {
        let result = locale === "zh-CN" ? (zh[key] ?? key) : key;
        for (const [name, value] of Object.entries(values ?? {})) {
          result = result.replaceAll(`{${name}}`, String(value));
        }
        return result;
      },
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
