const MISSING_PLACEHOLDERS = new Set(["na", "n/a", "null", "?"]);

const isMissingValue = (value) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" &&
    (value.trim() === "" || MISSING_PLACEHOLDERS.has(value.trim().toLowerCase())));

const SMALL_NUMBER_WORDS = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const parseNumberWords = (value) => {
  const words = value.toLowerCase().replace(/-/g, " ").trim().split(/\s+/);
  let total = 0;
  let current = 0;
  let foundNumber = false;

  for (const word of words) {
    if (word === "and") continue;
    if (Object.prototype.hasOwnProperty.call(SMALL_NUMBER_WORDS, word)) {
      current += SMALL_NUMBER_WORDS[word];
      foundNumber = true;
    } else if (word === "hundred" && current > 0) {
      current *= 100;
    } else if (["thousand", "million"].includes(word) && current > 0) {
      total += current * (word === "thousand" ? 1000 : 1000000);
      current = 0;
    } else {
      return null;
    }
  }

  return foundNumber ? total + current : null;
};

export const parseHumanNumber = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (isMissingValue(value)) return null;

  const text = String(value).trim();
  const wordValue = parseNumberWords(text);
  if (wordValue !== null) return wordValue;

  const numericText = text
    .replace(/^\((.*)\)$/, "-$1")
    .replace(/[$€£¥,\s]/g, "");
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(numericText)) {
    return null;
  }
  const number = Number(numericText);
  return Number.isFinite(number) ? number : null;
};

export { isMissingValue };
