export interface SchwabImportState {
  status: "idle" | "preview" | "success" | "error";
  message: string;
  confirmationToken?: string;
  previewLines?: string[];
}

export const initialSchwabImportState: SchwabImportState = {
  status: "idle",
  message: "",
};
