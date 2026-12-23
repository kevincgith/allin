import { type RefObject, useLayoutEffect, useRef, useState } from "react";

// An element's size, kept up to date as the screen turns or resizes.
export function useSize(): [RefObject<HTMLDivElement | null>, { W: number; H: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ W: 0, H: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setSize({ W: el.clientWidth, H: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size];
}
