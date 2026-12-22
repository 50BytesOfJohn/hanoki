const COMBINING_MARKS = /\p{M}/gu;

/** Case and accents never matter: "zolw" finds "Żółw". */
export function foldForSearch(text: string): string {
  return text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase().replace(/ł/g, "l");
}
