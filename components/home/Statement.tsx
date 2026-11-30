"use client";

import { useRef } from "react";
import { useScrollProgress } from "@/lib/useScrollProgress";

const TEXT = "We blend in, catch the glances, and keep the moments you would otherwise miss. Then we hand them back, beautifully.";

/** One large sentence whose words brighten from grey to black, one after another, as you scroll through it. */
export default function Statement() {
  const box = useRef<HTMLParagraphElement>(null);
  const words = TEXT.split(" ");
  useScrollProgress(box, (q) => box.current?.style.setProperty("--p", (q * (words.length + 4)).toFixed(3)), 0.6, 0.9);

  return (
    <section className="section statement" aria-label="Our approach">
      <p ref={box} className="statement__text wrap-narrow">
        <span className="sr-only">{TEXT}</span>
        {words.map((w, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
            {w}{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
