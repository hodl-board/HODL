export interface SchwabImportState {
  status: "idle" | "success" | "error";
  message: string;
}

export const initialSchwabImportState: SchwabImportState = {
  status: "idle",
  message: "",
};
