import { useLayoutEffect, useRef } from "react";
import { pace } from "../settings";
import { amount, signedAmount } from "./amount";

// A number that runs up or down to where it's going. `from`: where it starts
// the first time it's seen (else it just shows).
export function Count({ n, from, signed = false }: { n: number; from?: number; signed?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const at = useRef(from ?? n);
  const say = signed ? signedAmount : amount;
  useLayoutEffect(() => {
    const el = ref.current!;
    const start = at.current;
    const long = 600 * pace();
    if (start === n || !long) {
      at.current = n;
      el.textContent = say(n);
      return;
    }
    const t0 = performance.now();
    let frame = 0;
    const step = () => {
      const x = Math.min(1, (performance.now() - t0) / long);
      at.current = x === 1 ? n : Math.round(start + (n - start) * (1 - (1 - x) ** 3));
      el.textContent = say(at.current);
      if (x < 1) frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [n, say]);
  return <span ref={ref} className="number" />;
}
