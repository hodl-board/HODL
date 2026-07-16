import { createPrivateKey, randomBytes, sign as cryptoSign } from "node:crypto";
import { sign, type JwtHeader } from "jsonwebtoken";

export interface CoinbaseJwtCredentials {
  keyName: string;
  privateKey: string;
}

export function normalizeCoinbasePrivateKey(value: string): string {
  return value.trim().replaceAll("\\n", "\n");
}

function ed25519PrivateKey(secret: string) {
  if (secret.startsWith("-----BEGIN PRIVATE KEY-----")) {
    const key = createPrivateKey(secret);
    if (key.asymmetricKeyType !== "ed25519") {
      throw new Error("The private key is not an Ed25519 key.");
    }
    return key;
  }
  const decoded = Buffer.from(secret, "base64");
  if (decoded.length !== 32 && decoded.length !== 64) {
    throw new Error(
      "The Ed25519 secret must be a 32-byte or 64-byte Base64 key.",
    );
  }
  return createPrivateKey({
    key: Buffer.concat([
      Buffer.from("302e020100300506032b657004220420", "hex"),
      decoded.subarray(0, 32),
    ]),
    format: "der",
    type: "pkcs8",
  });
}

export function coinbaseSigningAlgorithm(
  privateKeyValue: string,
): "EdDSA" | "ES256" {
  const privateKey = normalizeCoinbasePrivateKey(privateKeyValue);
  if (!privateKey.startsWith("-----BEGIN")) {
    ed25519PrivateKey(privateKey);
    return "EdDSA";
  }
  const key = createPrivateKey(privateKey);
  if (key.asymmetricKeyType === "ed25519") return "EdDSA";
  if (
    key.asymmetricKeyType === "ec" &&
    key.asymmetricKeyDetails?.namedCurve === "prime256v1"
  ) {
    return "ES256";
  }
  throw new Error("Coinbase requires an Ed25519 or ECDSA private key.");
}

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function createCoinbaseJwt(
  credentials: CoinbaseJwtCredentials,
  method: "GET",
  requestPath: string,
  now = Math.floor(Date.now() / 1000),
): string {
  const keyName = credentials.keyName.trim();
  const privateKey = normalizeCoinbasePrivateKey(credentials.privateKey);
  const algorithm = coinbaseSigningAlgorithm(privateKey);
  const payload = {
    iss: "cdp",
    nbf: now,
    exp: now + 120,
    sub: keyName,
    uri: `${method} api.coinbase.com${requestPath}`,
  };
  const nonce = randomBytes(16).toString("hex");

  if (algorithm === "EdDSA") {
    const encodedHeader = base64url({
      alg: "EdDSA",
      typ: "JWT",
      kid: keyName,
      nonce,
    });
    const encodedPayload = base64url(payload);
    const signingInput = `${encodedHeader}.${encodedPayload}`;
    const signature = cryptoSign(
      null,
      Buffer.from(signingInput),
      ed25519PrivateKey(privateKey),
    ).toString("base64url");
    return `${signingInput}.${signature}`;
  }

  return sign(payload, privateKey, {
    algorithm: "ES256",
    header: { alg: "ES256", kid: keyName, nonce } as JwtHeader,
  });
}
