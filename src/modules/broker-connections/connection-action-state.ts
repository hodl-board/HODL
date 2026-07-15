export interface BinanceActionState {
  status: "idle" | "success" | "error";
  message: string;
}

export const initialBinanceActionState: BinanceActionState = {
  status: "idle",
  message: "",
};
