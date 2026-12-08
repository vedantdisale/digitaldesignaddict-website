const menuToggle = document.getElementById("menuToggle");
const nav = document.getElementById("nav");
menuToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}));
document.getElementById("year").textContent = new Date().getFullYear();

const form = document.getElementById("contactForm");
const status = document.getElementById("formStatus");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Sending...";
  status.textContent = "";
  const payload = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Could not send enquiry.");
    status.textContent = result.message;
    status.style.color = "#b9f2cf";
    form.reset();
  } catch (error) {
    status.textContent = error.message || "Something went wrong. Please try again.";
    status.style.color = "#ffb7c2";
  } finally {
    button.disabled = false;
    button.innerHTML = 'Send enquiry <span>↗</span>';
  }
});

const whatsappButton = document.getElementById("whatsappFloat");
if (whatsappButton) {
  const config = window.DDA_CONFIG || {};
  const number = String(config.whatsappNumber || "").replace(/\D/g, "");
  const message = encodeURIComponent(config.whatsappMessage || "Hey! 👋 Welcome to DigitalDesignAddict! We're excited to hear about your ideas. Tell us what you're looking for, and let's create something amazing together!✨." );
  if (number && !number.includes("XXXXXXXXXX")) {
    whatsappButton.href = "https://wa.me/" + number + "?text=" + message;
  } else {
    whatsappButton.href = "https://wa.me/";
    whatsappButton.addEventListener("click", (event) => {
      event.preventDefault();
      alert("Please add your WhatsApp number in public/config.js before publishing.");
      });
   }
}

// Portfolio category filters
const portfolioFilters = document.querySelectorAll(".portfolio-filter");
const portfolioCards = document.querySelectorAll(".portfolio-card");

portfolioFilters.forEach(filter => {
  filter.addEventListener("click", () => {
    const selectedCategory = filter.dataset.filter;

    portfolioFilters.forEach(button => {
      button.classList.remove("is-active");
    });

    filter.classList.add("is-active");

    portfolioCards.forEach(card => {
      const category = card.dataset.category;

      card.style.display =
        selectedCategory === "all" || category === selectedCategory
          ? ""
          : "none";
    });
  });
});