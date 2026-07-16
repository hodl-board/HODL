export interface FirstradeImportState {
  status: "idle" | "preview" | "success" | "error";
  message: string;
  confirmationToken?: string;
  previewLines?: string[];
}

export const initialFirstradeImportState: FirstradeImportState = {
  status: "idle",
  message: "",
};
