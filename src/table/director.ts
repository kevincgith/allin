import { useEffect, useRef, useState } from "react";
import type { Session } from "../session/session";

export interface Frame<View, Event> {
  view: View;
  events: Event[]; // what just happened, for calls and sounds
}

// Shows a session's changes one at a time, each for as long as it needs, so
// quick moves are still seen one after another. The game itself never waits:
// `live` says the table shows how things really stand. For a new session,
// give the component a new key.
export function useDirector<View, Move, Event>(
  session: Session<View, Move, Event>,
  hold: (events: Event[]) => number, // ms; 0 shows everything at once
  onShow: (events: Event[], view: View) => void, // for sound
): Frame<View, Event> & { live: boolean } {
  const [frame, setFrame] = useState<Frame<View, Event>>(() => ({ view: session.view(), events: [] }));
  const latest = useRef({ hold, onShow });
  useEffect(() => {
    latest.current = { hold, onShow };
  });

  useEffect(() => {
    let queue: Frame<View, Event>[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (f: Frame<View, Event>) => {
      setFrame(f);
      latest.current.onShow(f.events, f.view);
      timer = setTimeout(step, latest.current.hold(f.events));
    };
    const step = () => {
      timer = undefined;
      const f = queue.shift();
      if (f) show(f);
    };
    // Back from the background: straight to now.
    const catchUp = () => {
      if (!queue.length) return;
      clearTimeout(timer);
      const last = queue.at(-1)!;
      queue = [];
      show(last);
    };
    const stop = session.subscribe((events, view) => {
      queue.push({ view, events });
      if (document.hidden) catchUp();
      else if (timer === undefined) step();
    });
    // (Anything that came between the first drawing and this.)
    timer = setTimeout(() => {
      const now = session.view();
      if (!queue.length) setFrame((f) => (f.view === now ? f : { view: now, events: [] }));
      step();
    });
    document.addEventListener("visibilitychange", catchUp);
    return () => {
      stop();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", catchUp);
    };
  }, [session]);

  return { ...frame, live: frame.view === session.view() };
}
