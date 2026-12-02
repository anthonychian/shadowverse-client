import { useEffect, useState } from "react";

// The game is authored against a fixed 2400x1200 design stage. Everything inside
// is laid out in design pixels; this single factor scales the whole stage to the
// window (cover), so cards and UI grow/shrink together and the 2:1 aspect ratio
// is always preserved.
export const DESIGN_WIDTH = 2400;
export const DESIGN_HEIGHT = 1200;

const computeStageScale = () =>
  Math.max(
    window.innerWidth / DESIGN_WIDTH,
    window.innerHeight / DESIGN_HEIGHT,
  );

export function useStageScale() {
  const [scale, setScale] = useState(computeStageScale);

  useEffect(() => {
    const update = () => setScale(computeStageScale());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return scale;
}
