// The extensions store: every known extension (built-in and user), its status and error, and the decisions
// saved in `.lumpy/extensions.json`.
import { createEmitter } from "../emitter";

export type ExtensionMode = "inherit" | "normal" | "sandbox";

export type ExtensionStatus =
  | "carregada" | "erro" | "desligada" | "nova" | "carregando"
  | "aguardando aprovação" | "não respondeu" | "precisa do modo normal" | "aguardando serviço";

export type ExtensionRecord = {
  id: string,
  builtin: boolean,
  name: string,
  description: string,
  status: ExtensionStatus,
  error?: string,
  /** For user extensions: the files that belong to it (paths relative to the workspace). */
  files: string[],
  /** The mode chosen for a user extension. */
  mode?: ExtensionMode,
  /** Sandboxed: whether it runs in a box now, and its granted permissions in Portuguese. */
  sandboxed?: boolean,
  permissions?: string[],
};

export type Decision = { enabled: boolean, mode: ExtensionMode, granted?: Record<string, unknown> };

export type ExtensionsFile = {
  sandboxByDefault: boolean,
  extensions: Record<string, Decision>,
};

const records = new Map<string, ExtensionRecord>();
export const extensionsChanged = createEmitter<{ change: void }>();
const changed = () => extensionsChanged.emit("change", undefined);

export const extensionsStore = {
  all: () => [...records.values()],
  get: (id: string) => records.get(id),
  set(record: ExtensionRecord) { records.set(record.id, record); changed(); },
  update(id: string, patch: Partial<ExtensionRecord>) {
    const record = records.get(id);
    if (!record) return;
    Object.assign(record, patch);
    if (patch.status && patch.status != "erro" && !("error" in patch)) delete record.error;
    changed();
  },
  remove(id: string) { records.delete(id); changed(); },
  clearUser() { for (const [id, r] of records) if (!r.builtin) records.delete(id); changed(); },
};
