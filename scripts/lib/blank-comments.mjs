// The one comment stripper for the guards. Every comment becomes spaces (newlines kept), so an index or a line
// number into the result is the same place in the file, and a string holding "/*" or "//" is left alone: it reads
// the comments from the parser rather than guessing at them with a regex. Throws when the source does not parse.
import { parse } from "@babel/parser";

/** @param {string} src */
export function blankComments(src) {
  const { comments } = parse(src, { sourceType: "module", plugins: ["jsx", "typescript"] });
  let out = "", at = 0;
  for (const c of comments || []) {
    out += src.slice(at, c.start) + src.slice(c.start, c.end).replace(/[^\n]/g, " ");
    at = c.end;
  }
  return out + src.slice(at);
}
