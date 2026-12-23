const SHAPES = {
  S: "M12 2C9 7 3 10 3 15a4.4 4.4 0 0 0 7.6 3L9 22h6l-1.6-4A4.4 4.4 0 0 0 21 15c0-5-6-8-9-13Z",
  H: "M12 21C7 16 2.5 12.5 2.5 8A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2c0 4.5-4.5 8-9.5 13Z",
  C: "M12 2a4.6 4.6 0 0 0-4 6.9A4.6 4.6 0 1 0 10.7 17L9 22h6l-1.7-5A4.6 4.6 0 1 0 16 8.9 4.6 4.6 0 0 0 12 2Z",
  D: "M12 2 4.5 12 12 22l7.5-10Z",
} as const;

export const Suit = ({ suit }: { suit: keyof typeof SHAPES }) => <svg viewBox="0 0 24 24" fill="currentColor"><path d={SHAPES[suit]} /></svg>;
