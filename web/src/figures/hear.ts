/**
 * The listening pairs: each button plays its clip, and only on a press. Nothing is fetched before then: a button's
 * audio element is made on its first press. One clip plays at a time; pressing the playing one stops it. The buttons
 * change only their icon and colour, so nothing moves.
 */
export default function hear(el: HTMLElement) {
  const buttons = [...el.querySelectorAll<HTMLButtonElement>(".hr-play")];
  const audio = new Map<HTMLButtonElement, HTMLAudioElement>();
  let playing: HTMLButtonElement | null = null;
  const mark = (b: HTMLButtonElement, on: boolean) => {
    b.setAttribute("aria-pressed", String(on));
    b.closest(".hr-side")?.classList.toggle("on", on);
  };
  const stop = () => {
    if (!playing) return;
    const a = audio.get(playing);
    a?.pause();
    if (a) a.currentTime = 0;
    mark(playing, false);
    playing = null;
  };
  for (const b of buttons) {
    b.addEventListener("click", () => {
      if (playing === b) return stop();
      stop();
      let a = audio.get(b);
      if (!a) {
        a = new Audio();
        a.preload = "auto";
        a.src = b.dataset.src!;
        // The button stops showing play when the clip ends, or when it fails part way (a dropped connection).
        const over = () => {
          if (playing === b) {
            mark(b, false);
            playing = null;
          }
        };
        a.addEventListener("ended", over);
        a.addEventListener("error", over);
        audio.set(b, a);
      }
      playing = b;
      mark(b, true);
      a.play().catch(() => {
        mark(b, false);
        if (playing === b) playing = null;
      });
    });
  }
  // A clip stops when the tab is hidden.
  document.addEventListener("visibilitychange", () => document.hidden && stop());
}
