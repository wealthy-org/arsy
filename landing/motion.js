if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const root = document.documentElement;
  const bar = document.body.appendChild(Object.assign(document.createElement("div"), {className: "progress"}));

  const h1 = document.querySelector("h1");
  h1.setAttribute("aria-label", h1.textContent);
  h1.innerHTML = h1.textContent.split(" ").map((w, i) =>
    `<span class="w" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`).join(" ");

  document.querySelectorAll(".terms dt, .terms dd").forEach((el, n) => el.style.setProperty("--i", Math.floor(n / 2)));
  document.querySelectorAll(".road li").forEach((el, n) => el.style.setProperty("--i", n));
  root.classList.add("motion");

  // Marker sweeps one full turn before settling on the leading pool.
  const m = document.querySelector("#marker"), end = m.style.transform || "rotate(0deg)";
  m.animate([{transform: "rotate(-360deg)"}, {transform: end}], {duration: 2200, delay: 500, easing: "cubic-bezier(.6,0,.2,1)", fill: "backwards"});

  const fee = document.querySelector(".big");
  const countFee = () => {
    const t0 = performance.now();
    const step = t => {
      const k = Math.min((t - t0) / 1200, 1);
      fee.textContent = `${Math.round(10 * (1 - (1 - k) ** 3))}%`;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    if (e.target.id === "terms") countFee();
    io.unobserve(e.target);
  }), {rootMargin: "0px 0px -18% 0px"});
  document.querySelectorAll("main > section:not(.hero)").forEach(s => io.observe(s));

  const list = document.querySelector(".how ol"), steps = [...list.children];
  const onScroll = () => {
    const mark = innerHeight * .65, r = list.getBoundingClientRect();
    list.style.setProperty("--s", Math.max(0, Math.min(1, (mark - r.top) / r.height)));
    steps.forEach(li => li.classList.toggle("on", li.getBoundingClientRect().top < mark));
    bar.style.setProperty("--p", scrollY / (root.scrollHeight - innerHeight));
  };
  addEventListener("scroll", onScroll, {passive: true});
  addEventListener("resize", onScroll);
  onScroll();

  const dialCard = document.querySelector(".dial");
  dialCard.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const r = dialCard.getBoundingClientRect();
    dialCard.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - .5) * 8}deg`);
    dialCard.style.setProperty("--rx", `${(.5 - (e.clientY - r.top) / r.height) * 8}deg`);
  });
  dialCard.addEventListener("pointerleave", () => { dialCard.style.removeProperty("--rx"); dialCard.style.removeProperty("--ry"); });
}
