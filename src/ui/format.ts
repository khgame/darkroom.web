export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0")}`;
export const number = (n: number) =>
  Number.isInteger(n) ? String(n) : n.toFixed(1);
