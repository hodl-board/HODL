import { registerPlugin, WebPlugin } from "@capacitor/core";

interface SecureSessionPlugin {
  get(): Promise<{ value: string | null }>;
  set(options: { value: string }): Promise<void>;
  remove(): Promise<void>;
}

class SecureSessionWeb extends WebPlugin implements SecureSessionPlugin {
  async get() {
    return { value: window.localStorage.getItem("hodl.refreshToken") };
  }

  async set(options: { value: string }) {
    window.localStorage.setItem("hodl.refreshToken", options.value);
  }

  async remove() {
    window.localStorage.removeItem("hodl.refreshToken");
  }
}

export const SecureSession = registerPlugin<SecureSessionPlugin>(
  "SecureSession",
  { web: () => Promise.resolve(new SecureSessionWeb()) },
);
