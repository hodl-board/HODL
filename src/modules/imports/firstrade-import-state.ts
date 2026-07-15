export interface FirstradeImportState {
  status: "idle" | "success" | "error";
  message: string;
}

export const initialFirstradeImportState: FirstradeImportState = {
  status: "idle",
  message: "",
};
