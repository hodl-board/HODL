export interface EmailSignInActionState {
  status: "idle" | "success" | "error";
  message: string;
  email?: string;
}

export const initialEmailSignInActionState: EmailSignInActionState = {
  status: "idle",
  message: "",
};
