(() => {
  document.querySelectorAll("[data-open-dialog]").forEach(trigger => {
    trigger.addEventListener("click", () => {
      const dialog = document.getElementById(trigger.dataset.openDialog);
      if (!dialog || dialog.open) return;
      dialog.showModal();
      document.documentElement.classList.add("dialog-open");
      // Notify embedded maps after their container becomes visible.
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    });
  });
  document.querySelectorAll(".site-dialog").forEach(dialog => {
    dialog.addEventListener("close", () => {
      if (!document.querySelector(".site-dialog[open]")) document.documentElement.classList.remove("dialog-open");
    });
    dialog.querySelector("[data-close-dialog]")?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      const bounds = dialog.getBoundingClientRect();
      const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
      if (outside) dialog.close();
    });
  });

  const form = document.getElementById("contact-form");
  const result = document.getElementById("message-result");
  if (!form || !result) return;

  const submit = form.querySelector('button[type="submit"]');
  form.addEventListener("reset", () => {
    result.textContent = "";
    result.classList.remove("is-error");
    if (window.hcaptcha) window.hcaptcha.reset();
  });
  const copy = {
    en: {
      sending: "Sending…",
      success: "Message sent. Thank you.",
      error: "The message could not be sent. Please try again."
    },
    es: {
      sending: "Enviando…",
      success: "Mensaje enviado. Gracias.",
      error: "No se pudo enviar el mensaje. Inténtalo de nuevo."
    }
  };

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const language = document.documentElement.lang === "es" ? "es" : "en";
    const originalLabel = submit.textContent;
    submit.disabled = true;
    submit.textContent = copy[language].sending;
    result.classList.remove("is-error");
    result.textContent = copy[language].sending;

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Submission failed");
      form.reset();
      result.textContent = copy[language].success;
    } catch (error) {
      result.classList.add("is-error");
      result.textContent = copy[language].error;
    } finally {
      submit.disabled = false;
      submit.textContent = originalLabel;
    }
  });
})();
