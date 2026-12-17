// PostgreSQL has no Hebrew dictionary, so text and questions both pass through this small normalizer.
// It is approximate by design: it adds variants of a word instead of trying to find its one true root.

const STOP_WORDS = new Set('מה של על את האם איך מי לא כל זה הוא היא או גם עם יש אם'.split(' '));
const PREFIX = /^[והבלמשכ]/;
const SUFFIX = /(ות|ים|ה|ת)$/;
const FINAL_LETTERS: Record<string, string> = { ם: 'מ', ן: 'נ', ץ: 'צ', ף: 'פ', ך: 'כ' };
const MIN_LETTERS = 3;

function variants(word: string): string[] {
  if (!/^[א-ת]+$/.test(word)) return [word];
  const forms = [word];
  // Up to two attached letters: "ולבדיקה" also gives "לבדיקה" and "בדיקה".
  for (let i = 0, rest = word; i < 2 && PREFIX.test(rest) && rest.length > MIN_LETTERS; i++) {
    rest = rest.slice(1);
    forms.push(rest);
  }
  for (const form of [...forms]) {
    const stem = form.replace(SUFFIX, '');
    if (stem.length >= MIN_LETTERS) forms.push(stem);
  }
  return forms.map((form) => form.replace(/[םןץףך]/g, (letter) => FINAL_LETTERS[letter]!));
}

export function searchTokens(text: string): string[] {
  const words = text
    .replace(/־/g, ' ') // the Hebrew hyphen joins two words
    .replace(/[֑-ׇ]/g, '') // vowel marks
    .replace(/(?<=[א-ת])["'״׳](?=[א-ת])/g, '') // ש״ח
    .replace(/(?<=\d),(?=\d)/g, '') // 50,000
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '' && !STOP_WORDS.has(word));
  return [...new Set(words.flatMap(variants))];
}
