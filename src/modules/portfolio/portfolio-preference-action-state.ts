export interface PortfolioPreferenceActionState {
  status: "idle" | "success" | "error";
  message: string;
}

export const initialPortfolioPreferenceActionState: PortfolioPreferenceActionState =
  {
    status: "idle",
    message: "",
  };
