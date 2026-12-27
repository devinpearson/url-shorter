import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "1 click", "2 clicks". */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
