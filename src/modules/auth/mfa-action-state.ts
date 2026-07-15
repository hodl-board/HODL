export interface MfaSetupActionState {
  status: "idle" | "ready" | "enabled" | "error";
  message: string;
  qrCodeDataUrl?: string;
  manualKey?: string;
  setupUri?: string;
  recoveryCodes?: string[];
}

export interface MfaVerificationActionState {
  status: "idle" | "error" | "success";
  message: string;
}

export const initialMfaSetupActionState: MfaSetupActionState = {
  status: "idle",
  message: "",
};

export const initialMfaVerificationActionState: MfaVerificationActionState = {
  status: "idle",
  message: "",
};
