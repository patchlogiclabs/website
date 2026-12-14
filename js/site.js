// PatchLogic Labs — shared scripts

const CONTACT_EMAIL = "service@patchlogiclabs.com"; // routed to the business Gmail via Cloudflare Email Routing

// ---------- Footer year ----------
document.querySelectorAll("[data-year]").forEach((el) => {
  el.textContent = new Date().getFullYear();
});

// ---------- Theme: Auto (follows the device) → Light → Dark → Lab ----------
const MODES = ["auto", "light", "dark", "lab"];
const lightQuery = matchMedia("(prefers-color-scheme: light)");
function applyMode(mode) {
  const light = mode === "light" || (mode === "auto" && lightQuery.matches);
  document.documentElement.dataset.theme = mode === "lab" ? "lab" : light ? "light" : "dark";
  document.documentElement.dataset.mode = mode;
  const label = `Theme: ${mode[0].toUpperCase()}${mode.slice(1)}`;
  document.querySelectorAll(".theme-toggle").forEach((b) => { b.title = label; b.setAttribute("aria-label", label); });
}
let mode = localStorage.getItem("pl-mode") || "auto";
applyMode(mode);
lightQuery.addEventListener("change", () => mode === "auto" && applyMode(mode));
document.querySelectorAll(".theme-toggle").forEach((b) =>
  b.addEventListener("click", () => {
    mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    localStorage.setItem("pl-mode", mode);
    applyMode(mode);
  })
);

// ---------- Copy-to-clipboard buttons ----------
document.querySelectorAll(".copy-btn").forEach((btn) => {
  const label = btn.querySelector("span");
  btn.addEventListener("click", async () => {
    const text = btn.dataset.copy;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = Object.assign(document.createElement("textarea"), { value: text });
      document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    btn.classList.add("copied");
    label.textContent = "Copied!";
    setTimeout(() => { btn.classList.remove("copied"); label.textContent = "Copy"; }, 2000);
  });
});

// ---------- Contact form ----------
// Messages are delivered by FormSubmit (formsubmit.co) straight to CONTACT_EMAIL,
// so visitors don't need an email app. The first message ever sent triggers a one-time
// activation email from FormSubmit to CONTACT_EMAIL: click "Activate Form" in it.
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${CONTACT_EMAIL}`;
const form = document.getElementById("contact-form");
if (form) {
  // Pre-fill from links like contact.html?product=Name
  const product = new URLSearchParams(location.search).get("product");
  if (product) {
    form.elements.service.value = "Buy a ready-made product";
    form.elements.message.value = `I'm interested in: ${product}\n\n`;
  }

  const status = document.getElementById("form-status");
  const button = form.querySelector('button[type="submit"]');

  // Spam protection (client side):
  //  - hidden honeypot field (also checked by FormSubmit on its servers)
  //  - reject forms submitted within 4 seconds of the page opening (bots fill instantly)
  //  - at most 3 messages per hour from the same browser, and 60 seconds between messages
  const pageOpened = Date.now();

  // Human check: a small random sum the visitor must answer
  const qa = 2 + Math.floor(Math.random() * 8), qb = 1 + Math.floor(Math.random() * 9);
  const humanQ = document.getElementById("human-q");
  if (humanQ) humanQ.textContent = `${qa} + ${qb}`;
  const LIMIT = 3, WINDOW = 60 * 60 * 1000, GAP = 60 * 1000;
  const sentTimes = () => JSON.parse(localStorage.getItem("pl-sent") || "[]").filter((t) => Date.now() - t < WINDOW);
  const blockedReason = () => {
    const times = sentTimes();
    if (times.length >= LIMIT) return "You've already sent a few messages. Please wait a while before sending another, or email us directly.";
    if (times.length && Date.now() - times[times.length - 1] < GAP) return "Thanks, we've got your message. Please wait a minute before sending another.";
    return "";
  };

  document.getElementById("send-another")?.addEventListener("click", () => {
    document.getElementById("form-success").hidden = true;
    form.hidden = false;
    status.className = "form-status";
    status.textContent = "";
    form.elements.name.focus();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = new FormData(form);
    if (d.get("_honey")) return; // spam bot filled the hidden field
    if (Date.now() - pageOpened < 4000) return; // submitted too fast to be a person
    if (humanQ && parseInt(d.get("human"), 10) !== qa + qb) {
      status.className = "form-status error";
      status.textContent = "Please check your answer to the quick question.";
      form.elements.human.focus();
      return;
    }
    const reason = blockedReason();
    if (reason) {
      status.className = "form-status error";
      status.textContent = reason;
      return;
    }

    const payload = {
      name: d.get("name"),
      email: d.get("email"),
      company: d.get("company") || "-",
      service: d.get("service") || "-",
      budget: d.get("budget") || "-",
      message: d.get("message"),
      _subject: `New enquiry: ${d.get("service") || "General"} (${d.get("name")})`,
      _replyto: d.get("email"),
      _template: "table",
      _captcha: "false",
      _honey: d.get("_honey") || "",
    };

    button.disabled = true;
    button.textContent = "Sending…";
    status.className = "form-status";
    status.textContent = "";

    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || String(data.success) === "false") throw new Error(data.message || res.statusText);
      localStorage.setItem("pl-sent", JSON.stringify([...sentTimes(), Date.now()]));
      form.reset();
      const success = document.getElementById("form-success");
      form.hidden = true;
      success.hidden = false;
      success.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      status.className = "form-status error";
      status.innerHTML = `Sorry, your message couldn't be sent. Please email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`;
    } finally {
      button.disabled = false;
      button.textContent = "Send message";
    }
  });
}

// ---------- Light animations: fade sections and cards up as they scroll into view ----------
if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  document.querySelectorAll("section:not(.hero) .section-label, section:not(.hero) h2, .section-intro, .trend-box, .cta-box").forEach((el) => {
    el.classList.add("reveal"); io.observe(el);
  });
  // section labels type themselves out (monospace, so 1ch = 1 character)
  document.querySelectorAll("section:not(.hero) .section-label").forEach((el) => {
    const text = el.textContent; el.textContent = "";
    const span = document.createElement("span"); span.className = "typed"; span.textContent = text;
    span.style.setProperty("--n", text.length); el.appendChild(span); el.setAttribute("aria-label", text);
  });
  // card icons draw themselves
  document.documentElement.classList.add("draw-icons");
  document.querySelectorAll(".card .icon svg *, .trend-list .icon svg *").forEach((el) => el.setAttribute("pathLength", "100"));
  // process timeline
  document.querySelectorAll(".steps").forEach((el) => io.observe(el));
  document.querySelectorAll("section:not(.hero) .grid").forEach((grid) => {
    [...grid.querySelectorAll(":scope > .card")].forEach((el, i) => { el.classList.add("reveal"); el.style.setProperty("--d", `${i * 0.08}s`); io.observe(el); });
  });
  document.querySelectorAll(".trend-list li").forEach((el, i) => {
    el.classList.add("reveal"); el.style.setProperty("--d", `${0.15 + i * 0.08}s`); io.observe(el);
  });
}

// ---------- Home hero: faint code rain ----------
const rain = document.querySelector(".hero-rain");
if (rain && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const chars = "01{}<>/=;()[]#$";
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("span");
    s.textContent = Array.from({ length: 18 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    s.style.left = 48 + i * 3.6 + "%";
    s.style.setProperty("--t", 9 + Math.random() * 8 + "s");
    s.style.setProperty("--d", -Math.random() * 16 + "s");
    rain.appendChild(s);
  }
}

// ---------- Home hero: ripple starts behind the first headline word ----------
const ripple = document.querySelector(".hero-ripple");
const heroH1 = document.querySelector(".hero h1");
if (ripple && heroH1) {
  const centre = () => {
    // centre on the first word ("Smarter")
    const range = document.createRange();
    const first = heroH1.firstChild;
    const word = first.textContent.match(/\S+/);
    range.setStart(first, word.index);
    range.setEnd(first, word.index + word[0].length);
    const t = range.getBoundingClientRect();
    const box = ripple.getBoundingClientRect();
    ripple.style.setProperty("--cx", t.left + t.width / 2 - box.left + "px");
    ripple.style.setProperty("--cy", t.top + t.height / 2 - box.top + "px");
  };
  centre();
  addEventListener("resize", centre);
  document.fonts && document.fonts.ready.then(centre);
}

// ---------- Product slider: product tabs, arrows and dots once there are 2+ products ----------
// The tabs rotate by themselves while the slider is on screen (paused on hover) until the visitor picks one.
document.querySelectorAll("[data-slider]").forEach((slider) => {
  const track = slider.querySelector(".ps-track");
  const slides = [...track.children];
  const controls = slider.querySelector(".ps-controls");
  const tabBar = slider.querySelector(".ps-tabs");
  if (slides.length < 2) { controls.hidden = true; if (tabBar) tabBar.hidden = true; return; }
  const dots = slides.map((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Product ${i + 1}`);
    b.addEventListener("click", () => go(i));
    controls.querySelector(".ps-dots").appendChild(b);
    return b;
  });
  const tabs = tabBar ? slides.map((slide, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ps-tab";
    b.setAttribute("role", "tab");
    const logo = slide.querySelector(".lp-logo").cloneNode(true);
    b.appendChild(logo);
    if (slide.dataset.for) { const s = document.createElement("small"); s.textContent = slide.dataset.for; b.appendChild(s); }
    b.addEventListener("click", () => go(i));
    b.addEventListener("animationend", () => { if (slider.classList.contains("auto")) go(i + 1); });
    tabBar.appendChild(b);
    return b;
  }) : [];
  const current = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = (i) => track.scrollTo({ left: ((i + slides.length) % slides.length) * track.clientWidth });
  const mark = () => {
    const c = current();
    dots.forEach((d, i) => d.classList.toggle("on", i === c));
    tabs.forEach((t, i) => { t.classList.toggle("on", i === c); t.setAttribute("aria-selected", i === c ? "true" : "false"); });
  };
  controls.querySelectorAll(".ps-btn").forEach((b) => b.addEventListener("click", () => go(current() + Number(b.dataset.dir))));
  track.addEventListener("scroll", () => requestAnimationFrame(mark));
  mark();

  // Any choice by the visitor stops the rotation for good.
  const stop = (e) => { if (e.isTrusted) slider.classList.remove("auto"); };
  slider.addEventListener("click", (e) => { if (e.target.closest(".ps-tab, .ps-btn, .ps-dots button")) stop(e); });
  ["wheel", "touchstart", "keydown"].forEach((t) => track.addEventListener(t, stop, { passive: true }));
  if (tabs.length && !matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    let started = false;
    new IntersectionObserver(([e], io) => {
      if (e.isIntersecting && !started) { started = true; slider.classList.add("auto"); io.disconnect(); }
    }, { threshold: 0.35 }).observe(slider);
  }
});

// ---------- Product page: screen tour tabs ----------
// Plays through the screens by itself until the visitor takes over: a pointer glides to the next tab
// and "clicks" it while a bar fills on the active tab. Clicking a tab or the screenshot stops it.
// Pauses while hovered; off with Reduce Motion.
document.querySelectorAll("[data-tour]").forEach((tour) => {
  const tabs = [...tour.querySelectorAll(".tour-tab")];
  const panes = tour.querySelectorAll(".tour-pane");
  const tabRow = tour.querySelector(".tour-tabs");
  const autoPlay = tour.dataset.tour === "auto"; // tours marked "auto" play by themselves
  const pointer = document.createElement("span");
  pointer.className = "tour-pointer";
  pointer.setAttribute("aria-hidden", "true");
  pointer.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 3l14 7.5-6.2 1.6L10 18.5z"/></svg>';
  if (autoPlay) tabRow.appendChild(pointer);
  let timer;

  const show = (i) => {
    tabs.forEach((x, n) => { x.classList.toggle("on", n === i); x.setAttribute("aria-selected", n === i); });
    panes.forEach((p) => p.classList.toggle("on", Number(p.dataset.i) === i));
  };
  const active = () => tabs.findIndex((t) => t.classList.contains("on"));
  const aim = (i) => {
    const t = tabs[i];
    pointer.style.transform = `translate(${t.offsetLeft + t.offsetWidth * 0.62}px, ${t.offsetTop + t.offsetHeight * 0.5}px)`;
  };
  const press = () => { pointer.classList.remove("press"); void pointer.offsetWidth; pointer.classList.add("press"); };
  const stopAuto = () => { tour.classList.remove("auto"); clearTimeout(timer); };

  tabs.forEach((t, i) => t.addEventListener("click", (e) => { if (e.isTrusted) stopAuto(); show(i); }));
  panes.forEach((p) => p.querySelector(".frame")?.addEventListener("click", () => { stopAuto(); show((active() + 1) % tabs.length); }));
  tour.addEventListener("animationend", (e) => {
    if (e.animationName !== "tour-fill" || !tour.classList.contains("auto")) return;
    const next = (active() + 1) % tabs.length;
    aim(next);                                   // glide to the next tab...
    timer = setTimeout(() => { press(); show(next); }, 480);  // ...then click it
  });
  addEventListener("resize", () => tour.classList.contains("auto") && aim(active()));

  if (autoPlay && !matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      aim(active());
      tour.classList.add("auto");
      press();
    }, { threshold: 0.4 });
    io.observe(tour);
  }
});

// ---------- Contact form: preselect the product when coming from a product page ----------
const interest = new URLSearchParams(location.search).get("interest");
const serviceSelect = document.getElementById("service");
const interestOptions = { linchpin360: "LinchPin 360 (ready-made product)", onsite: "LinchPin Onsite (desktop app for one person)" };
if (interestOptions[interest] && serviceSelect) serviceSelect.value = interestOptions[interest];

// ---------- Phone menu: a ☰ button that drops down every top-bar link ----------
(() => {
  const header = document.querySelector("header");
  const links = header && header.querySelector(".nav-links");
  if (!links) return;
  const panel = document.createElement("div");
  panel.className = "mobile-menu";
  panel.id = "mobile-menu";
  panel.hidden = true;
  [...links.children].forEach((el) => {
    if (el.matches("a:not(.btn)")) panel.appendChild(el.cloneNode(true));
    else if (el.matches(".nav-dd")) {
      const top = el.querySelector(":scope > a").cloneNode(true);
      top.querySelector("svg")?.remove();
      panel.appendChild(top);
      el.querySelectorAll(".nav-dd-menu a").forEach((a) => {
        const sub = document.createElement("a");
        sub.href = a.getAttribute("href");
        sub.className = "sub";
        sub.textContent = a.querySelector("strong").textContent;
        panel.appendChild(sub);
      });
    } else if (el.matches("a.btn")) {
      const c = el.cloneNode(true);
      c.classList.add("mm-cta");
      panel.appendChild(c);
    }
  });
  document.body.appendChild(panel);
  // Keep the page behind still while the menu is open (no overflow lock: that breaks the sticky top bar on iPhone).
  panel.addEventListener("touchmove", (e) => { if (panel.scrollHeight <= panel.clientHeight) e.preventDefault(); }, { passive: false });

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "menu-toggle";
  btn.setAttribute("aria-label", "Menu");
  btn.setAttribute("aria-controls", "mobile-menu");
  btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="l1" d="M4 7h16"/><path class="l2" d="M4 12h16"/><path class="l3" d="M4 17h16"/></svg>';
  links.appendChild(btn);

  const set = (open) => {
    panel.hidden = !open;
    header.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", String(open));
  };
  btn.addEventListener("click", () => set(panel.hidden));
  panel.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  document.addEventListener("click", (e) => { if (!header.contains(e.target) && !panel.contains(e.target)) set(false); });
  matchMedia("(min-width: 641px)").addEventListener("change", (e) => { if (e.matches) set(false); });
})();
