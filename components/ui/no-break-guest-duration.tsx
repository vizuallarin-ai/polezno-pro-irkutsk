/** Keep the duration together visually without rewriting any stored or visible
 * words or replacing the author's punctuation. */
export function NoBreakGuestDuration({ text }: { text: string }) {
  return <>{text.split(/((?<!\d)2[ \u00a0\u202f]*[-\u2013\u2011][ \u00a0\u202f]*5(?!\d))/u).map((part, index) =>
    index % 2 === 1 ? <span className="whitespace-nowrap" key={index}>{part}</span> : part
  )}</>;
}
