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

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = new FormData(form);
    if (d.get("_honey")) return; // spam bot filled the hidden field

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
      form.reset();
      status.textContent = "Thanks! Your message has been sent. We'll be in touch soon.";
    } catch (err) {
      status.className = "form-status error";
      status.innerHTML = `Sorry, your message couldn't be sent. Please email us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.`;
    } finally {
      button.disabled = false;
      button.textContent = "Send message";
    }
  });
}
