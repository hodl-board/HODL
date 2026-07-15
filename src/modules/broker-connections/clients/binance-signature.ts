import { createHmac } from "node:crypto";

export function signBinanceQuery(query: string, secretKey: string): string {
  return createHmac("sha256", secretKey).update(query).digest("hex");
}
