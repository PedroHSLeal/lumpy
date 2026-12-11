// Date and size formats shown in the interface (moved here from services/note-status, which used Vue).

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