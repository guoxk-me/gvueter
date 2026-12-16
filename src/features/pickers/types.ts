export interface PickerOption {
  id: string;
  label: string;
  disabled?: boolean;
  thumbnail?: string;
}
export interface PickerProps {
  modelValue?: string | string[] | null;
  multiple?: boolean;
  disabled?: boolean;
  disabledIds?: readonly string[];
  label?: string;
}
export type PickerModel = string | string[] | null;
export interface PickerSource {
  // AI modified: domain invalidations cover picker labels and options as well as lists.
  queryRoot?: (context: string) => readonly string[];
  key: string;
  load: (
    request: { keyword: string; page: number; pageSize: number },
    signal: AbortSignal,
  ) => Promise<{ records: PickerOption[]; total: number }>;
  resolve: (id: string, signal: AbortSignal) => Promise<PickerOption | undefined>;
}
