// Post dates are stored in front matter as "MM-DD-YYYY"

export const parsePostDate = (date: string) => {
  const [month, day, year] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
};

// "May 5, 2026" by default; pass options for another style
export const formatPostDate = (
  date: string,
  options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  },
) => parsePostDate(date).toLocaleDateString("en-US", options);

const ordinal = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return "th";
  return ["th", "st", "nd", "rd"][n % 10] ?? "th";
};

// "May 15th, 2026"
export const formatPostDateLong = (date: string) => {
  const d = parsePostDate(date);
  const month = d.toLocaleDateString("en-US", { month: "long" });
  return `${month} ${d.getDate()}${ordinal(d.getDate())}, ${d.getFullYear()}`;
};
