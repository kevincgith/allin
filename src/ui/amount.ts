// Numbers of chips, as they're written.
export const amount = (n: number): string => n.toLocaleString("en-US");
export const signedAmount = (n: number): string => (n > 0 ? `+${amount(n)}` : n < 0 ? `\u2212${amount(-n)}` : "0");
