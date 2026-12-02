import { shallowRef } from "vue";

// Quando cada nota foi gravada pela última vez (caminho relativo → data), para o carimbo SALVO.
// Estado no módulo, como em opened-files: todos os componentes veem o mesmo mapa.
const savedAt = shallowRef<Map<string, Date>>(new Map());
// quando cada nota foi gravada nesta sessão: só essas gravações "batem" o carimbo
const sessionSaves = shallowRef<Map<string, number>>(new Map());
// última gravação que falhou, por nota (some quando uma gravação dá certo)
const saveErrors = shallowRef<Map<string, string>>(new Map());

export function useNoteStatus() {
  function getSavedAt(path: string) {
    return savedAt.value.get(path);
  }

  // lastModified do arquivo no disco; uma gravação feita nesta sessão vence
  function setFromFile(path: string, lastModified: number) {
    if (savedAt.value.has(path)) return;
    savedAt.value = new Map(savedAt.value).set(path, new Date(lastModified));
  }

  function markSaved(path: string, when = new Date()) {
    savedAt.value = new Map(savedAt.value).set(path, when);
    sessionSaves.value = new Map(sessionSaves.value).set(path, when.getTime());
    if (saveErrors.value.has(path)) {
      const errors = new Map(saveErrors.value);
      errors.delete(path);
      saveErrors.value = errors;
    }
  }

  function markFailed(path: string, message: string) {
    saveErrors.value = new Map(saveErrors.value).set(path, message);
  }

  function getSaveError(path: string) {
    return saveErrors.value.get(path);
  }

  // a gravação acabou de acontecer (o carimbo anima); abrir ou trocar de nota mostra o carimbo parado
  function isFreshSave(path: string, window = 1500) {
    const at = sessionSaves.value.get(path);
    return at != undefined && Date.now() - at < window;
  }

  return { savedAt, getSavedAt, setFromFile, markSaved, markFailed, getSaveError, isFreshSave };
}

// "01 DEZ 14:02": o carimbo leva dia, mês abreviado e hora
const MONTHS = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

export function formatStamp(date: Date) {
  const day = String(date.getDate()).padStart(2, "0");
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  return `${day} ${MONTHS[date.getMonth()]} ${time}`;
}

// coluna da direita da árvore: hora se for hoje, senão dd/mm (ano só quando não é o atual)
export function formatShortDate(timestamp: number, now = new Date()) {
  const date = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, "0");
  if (date.toDateString() == now.toDateString()) return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const dayMonth = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
  return date.getFullYear() == now.getFullYear() ? dayMonth : `${dayMonth}/${String(date.getFullYear()).slice(2)}`;
}

// "4,2 KB": tamanho com vírgula decimal, como no resto da interface
export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value.toFixed(1).replace(".", ",")} ${units[unit]}`;
}