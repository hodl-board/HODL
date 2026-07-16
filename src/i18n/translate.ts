import type { Locale } from "@/i18n/config";
import { zhMessages } from "@/i18n/messages";

type TranslationValues = Record<string, string | number>;

export function translate(
  locale: Locale,
  message: string,
  values: TranslationValues = {},
): string {
  if (locale === "zh-CN") {
    const relativeTime = message.match(
      /^(\d+) (minute|minutes|hour|hours|day|days) ago$/,
    );
    if (relativeTime) {
      const [, count, unit] = relativeTime;
      const translatedUnit = unit.startsWith("minute")
        ? "分钟"
        : unit.startsWith("hour")
          ? "小时"
          : "天";
      return `${count} ${translatedUnit}前`;
    }

    const connectionResult = message.match(
      /^(Binance|OKX|Coinbase) connected: (\d+) holdings and (\d+) transactions synchronized\.$/,
    );
    if (connectionResult) {
      const [, broker, holdings, transactions] = connectionResult;
      return `${broker} 已连接，已同步 ${holdings} 项持仓和 ${transactions} 条交易记录。`;
    }

    const syncResult = message.match(
      /^Sync complete: (\d+) holdings and (\d+) new or updated transactions\.$/,
    );
    if (syncResult) {
      const [, holdings, transactions] = syncResult;
      return `同步完成：${holdings} 项持仓，${transactions} 条新增或更新的交易记录。`;
    }
  }
  const template =
    locale === "zh-CN" ? (zhMessages[message] ?? message) : message;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    values[key] === undefined ? match : String(values[key]),
  );
}
