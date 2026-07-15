export interface SensitiveActionState {
  status: "idle" | "success" | "error";
  message: string;
}

export const initialSensitiveActionState: SensitiveActionState = {
  status: "idle",
  message: "",
};
