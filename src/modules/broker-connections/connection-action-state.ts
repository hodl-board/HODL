export interface BinanceActionState {
  status: "idle" | "success" | "error";
  message: string;
}

export const initialBinanceActionState: BinanceActionState = {
  status: "idle",
  message: "",
};

export type OkxActionState = BinanceActionState;

export const initialOkxActionState: OkxActionState = {
  status: "idle",
  message: "",
};

export type CoinbaseActionState = BinanceActionState;

export const initialCoinbaseActionState: CoinbaseActionState = {
  status: "idle",
  message: "",
};
