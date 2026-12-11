// PatchLogic Labs — shared scripts

const CONTACT_EMAIL = "service@patchlogiclabs.com"; // routed to the business Gmail via Cloudflare Email Routing

// ---------- Footer year ----------
document.querySelectorAll("[data-year]").forEach((el) => {
  el.textContent = new Date().getFullYear();
});

// ---------- Contact form ----------
// No server yet: the form opens the visitor's email app with the message filled in.
// Later this can post to a form service (e.g. Formspree) instead.
const form = document.getElementById("contact-form");
if (form) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const subject = `Project enquiry: ${d.get("service") || "General"} (${d.get("name")})`;
    const body = [
      `Name: ${d.get("name")}`,
      `Email: ${d.get("email")}`,
      `Company: ${d.get("company") || "-"}`,
      `Service: ${d.get("service") || "-"}`,
      `Budget: ${d.get("budget") || "-"}`,
      "",
      d.get("message"),
    ].join("\n");

    window.location.href =
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    document.getElementById("form-status").textContent =
      "Your email app should open with your message ready to send.";
  });
}
