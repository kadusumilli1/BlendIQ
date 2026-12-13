// Link to the exact sentence on the source page. Text fragments
// (#:~:text=start,end) scroll to and highlight it in Chrome, Edge and Safari;
// other browsers just open the page.
const EDGE_WORDS = 4;
const MARK = /^[*_`]+|[*_`]+$/g; // markdown emphasis wrapping a word
const QUOTE = /^["“”'‘’]+|["“”'‘’]+$/g;

const enc = (s: string) =>
  encodeURIComponent(s).replace(/-/g, "%2D").replace(/,/g, "%2C").replace(/&/g, "%26");

export function quoteLink(url: string, quote: string): string {
  if (!url) return url;
  const words = quote
    .split(/\s+/)
    .map((w) => w.replace(MARK, ""))
    .filter((w) => w && !/^#+$/.test(w));
  if (words.length) words[0] = words[0].replace(QUOTE, "");
  if (words.length) words[words.length - 1] = words[words.length - 1].replace(QUOTE, "");
  const clean = words.filter(Boolean);
  if (clean.length === 0) return url;
  const text =
    clean.length <= EDGE_WORDS * 2
      ? enc(clean.join(" "))
      : `${enc(clean.slice(0, EDGE_WORDS).join(" "))},${enc(clean.slice(-EDGE_WORDS).join(" "))}`;
  // Keep an existing fragment (anchors, hash routes); the directive goes after it.
  const [base, frag = ""] = url.split(/#(.*)/s, 2);
  return `${base}#${frag.split(":~:")[0]}:~:text=${text}`;
}
