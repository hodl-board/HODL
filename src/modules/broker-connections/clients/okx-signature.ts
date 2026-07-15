import { createHmac } from "node:crypto";

export function signOkxRequest(
  timestamp: string,
  method: string,
  requestPath: string,
  body: string,
  secretKey: string,
): string {
  return createHmac("sha256", secretKey)
    .update(`${timestamp}${method.toUpperCase()}${requestPath}${body}`)
    .digest("base64");
}
