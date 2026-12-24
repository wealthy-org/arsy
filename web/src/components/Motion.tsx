"use client";
import { useEffect } from "react";

const path = (d: string) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", d);
  return el;
};

/** Draws the guilloche and wires the scroll animations of the landing page. */
export function Motion() {
  useEffect(() => {
    const rose = document.querySelector<SVGSVGElement>(".guilloche")!;
    rose.replaceChildren();
    rose.setAttribute("viewBox", "-300 -300 600 600");
    for (let k = 0; k < 9; k++) {
      let d = "";
      for (let i = 0; i <= 900; i++) {
        const t = i / 900 * 2 * Math.PI, r = 150 + k * 13 + 26 * Math.sin(24 * t + k * .7);
        d += `${i ? "L" : "M"}${(r * Math.cos(t)).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`;
      }
      rose.append(path(d));
    }


    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const bar = document.body.appendChild(Object.assign(document.createElement("div"), { className: "progress" }));
    root.classList.add("motion");
      const fee = document.querySelector(".big")!;
      const countFee = () => {
        const t0 = performance.now();
        const step = (t: number) => {
          const k = Math.min((t - t0) / 1200, 1);
          fee.textContent = `${Math.round(10 * (1 - (1 - k) ** 3))}%`;
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };

      const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        if ((e.target as HTMLElement).id === "terms") countFee();
        io.unobserve(e.target);
      }), {rootMargin: "0px 0px -18% 0px"});
      document.querySelectorAll("main > section:not(.hero), .foot").forEach(s => io.observe(s));

      const band = document.querySelector<HTMLElement>(".band")!, hero = document.querySelector<HTMLElement>(".hero")!;
      const list = document.querySelector<HTMLElement>(".how ol")!, steps = [...list.children];
      const onScroll = () => {
        const b = band.getBoundingClientRect();
        band.style.setProperty("--t", String(Math.max(0, Math.min(1, (innerHeight - b.top) / (innerHeight + b.height)))));
        hero.style.setProperty("--y", `${Math.min(scrollY, innerHeight)}px`);
        const mark = innerHeight * .65, r = list.getBoundingClientRect();
        list.style.setProperty("--s", String(Math.max(0, Math.min(1, (mark - r.top) / r.height))));
        steps.forEach(li => li.classList.toggle("on", li.getBoundingClientRect().top < mark));
        bar.style.setProperty("--p", String(scrollY / (root.scrollHeight - innerHeight)));
      };
      addEventListener("scroll", onScroll, {passive: true});
      addEventListener("resize", onScroll);
      onScroll();

      const dialCard = document.querySelector<HTMLElement>(".dial")!;
      dialCard.addEventListener("pointermove", e => {
        if (e.pointerType !== "mouse") return;
        const r = dialCard.getBoundingClientRect();
        dialCard.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - .5) * 8}deg`);
        dialCard.style.setProperty("--rx", `${(.5 - (e.clientY - r.top) / r.height) * 8}deg`);
      });
      dialCard.addEventListener("pointerleave", () => { dialCard.style.removeProperty("--rx"); dialCard.style.removeProperty("--ry"); });

    return () => {
      io.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      bar.remove();
      root.classList.remove("motion");
      document.querySelectorAll("main > section.in").forEach((s) => s.classList.remove("in"));
    };

  }, []);
  return null;
}
