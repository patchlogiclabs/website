// PatchLogic Labs — shared scripts

const CONTACT_EMAIL = "service@patchlogiclabs.com"; // routed to the business Gmail via Cloudflare Email Routing

// ---------- Footer year ----------
document.querySelectorAll("[data-year]").forEach((el) => {
  el.textContent = new Date().getFullYear();
});

// ---------- Theme: Auto (follows the device) → Light → Dark ----------
const MODES = ["auto", "light", "dark"];
const lightQuery = matchMedia("(prefers-color-scheme: light)");
function applyMode(mode) {
  const light = mode === "light" || (mode === "auto" && lightQuery.matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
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
  document.querySelectorAll("section:not(.hero) .grid").forEach((grid) => {
    [...grid.children].forEach((el, i) => { el.classList.add("reveal"); el.style.setProperty("--d", `${i * 0.08}s`); io.observe(el); });
  });
  document.querySelectorAll(".trend-list li").forEach((el, i) => {
    el.classList.add("reveal"); el.style.setProperty("--d", `${0.15 + i * 0.08}s`); io.observe(el);
  });
}
