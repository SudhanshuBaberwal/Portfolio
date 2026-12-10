import React, { useState, useRef } from "react";
import { SITE } from "../../data/site.js";

export default function ContactForm() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
    company: "", // honeypot
  });

  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | success | error
  const [statusMsg, setStatusMsg] = useState("");
  const lastSubmitTime = useRef(0);
  const mountTime = useRef(Date.now());

  const isDev = import.meta.env.DEV;

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) {
      errs.name = "Please enter your name.";
    }

    if (!formData.email.trim()) {
      errs.email = "Please enter your email.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = "Please enter a valid email address.";
    }

    if (!formData.message.trim()) {
      errs.message = "Please write a message.";
    } else if (formData.message.trim().length < 10) {
      errs.message = "Message must be at least 10 characters.";
    }

    return errs;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Check throttle (30 seconds)
    const now = Date.now();
    if (now - lastSubmitTime.current < 30000) {
      const waitSec = Math.ceil((30000 - (now - lastSubmitTime.current)) / 1000);
      setStatus("error");
      setStatusMsg(`Please wait ${waitSec}s before sending another message.`);
      return;
    }

    // Validate fields
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      // Focus first error field for accessibility
      const firstKey = Object.keys(validationErrors)[0];
      const el = document.getElementById(`contact-${firstKey}`);
      if (el) el.focus();
      return;
    }

    // Honeypot check: silently pretend success if filled by a bot
    if (formData.company) {
      setStatus("success");
      setStatusMsg("Thanks. I'll reply soon.");
      setFormData({ name: "", email: "", message: "", company: "" });
      return;
    }

    setStatus("sending");
    setStatusMsg("");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const apiBase = import.meta.env.VITE_API_URL || "";
      const res = await fetch(`${apiBase}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim(),
          message: formData.message.trim(),
          company: formData.company,
          elapsedMs: Date.now() - mountTime.current,
        }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        setStatus("success");
        setStatusMsg("Thanks. I'll reply soon.");
        lastSubmitTime.current = Date.now();
        setFormData({ name: "", email: "", message: "", company: "" });
        return;
      }

      if (res.status === 400 && data.errors) {
        setErrors(data.errors);
        setStatus("idle");
        const firstKey = Object.keys(data.errors)[0];
        const el = document.getElementById(`contact-${firstKey}`);
        if (el) el.focus();
        return;
      }

      if (res.status === 429) {
        setStatus("error");
        setStatusMsg("Too many messages right now. Please try again later or email me directly.");
        return;
      }

      setStatus("error");
      setStatusMsg("send_failed");
    } catch (err) {
      setStatus("error");
      if (isDev && err.name !== "AbortError") {
        setStatusMsg("Couldn't reach the server. Is it running on port 3000?");
      } else {
        setStatusMsg("send_failed");
      }
    } finally {
      clearTimeout(timeoutId);
    }
  };

  return (
    <div className="contact__form-wrap">
      {status === "success" ? (
        <div
          className="contact__success-pane"
          role="status"
          aria-live="polite"
        >
          <div className="contact__success-icon" aria-hidden="true">
            ✓
          </div>
          <h3 className="contact__success-title">{statusMsg}</h3>
          <p className="contact__success-sub">
            Your message was sent successfully.
          </p>
          <button
            type="button"
            className="contact__reset-btn"
            onClick={() => setStatus("idle")}
          >
            Send another message
          </button>
        </div>
      ) : (
        <form
          className="contact__form"
          onSubmit={handleSubmit}
          noValidate
          aria-label="Send a message"
        >
          {/* Honeypot field (hidden from real users) */}
          <div
            style={{
              position: "absolute",
              opacity: 0,
              pointerEvents: "none",
              height: 0,
              width: 0,
              overflow: "hidden",
            }}
            aria-hidden="true"
          >
            <label htmlFor="contact-company">Company</label>
            <input
              type="text"
              id="contact-company"
              name="company"
              tabIndex={-1}
              autoComplete="off"
              value={formData.company}
              onChange={handleChange}
            />
          </div>

          {/* Name Field */}
          <div className="contact__field">
            <label htmlFor="contact-name" className="contact__label">
              Name
            </label>
            <input
              type="text"
              id="contact-name"
              name="name"
              className={`contact__input cursor-target ${errors.name ? "has-error" : ""}`}
              data-cursor-label="Type"
              placeholder="Your name"
              value={formData.name}
              onChange={handleChange}
              disabled={status === "sending"}
              aria-required="true"
              aria-invalid={errors.name ? "true" : "false"}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
            />
            {errors.name && (
              <span
                id="contact-name-error"
                className="contact__error-text"
                role="alert"
                aria-live="polite"
              >
                {errors.name}
              </span>
            )}
          </div>

          {/* Email Field */}
          <div className="contact__field">
            <label htmlFor="contact-email" className="contact__label">
              Email
            </label>
            <input
              type="email"
              id="contact-email"
              name="email"
              className={`contact__input cursor-target ${errors.email ? "has-error" : ""}`}
              data-cursor-label="Type"
              placeholder="you@domain.com"
              value={formData.email}
              onChange={handleChange}
              disabled={status === "sending"}
              aria-required="true"
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "contact-email-error" : undefined}
            />
            {errors.email && (
              <span
                id="contact-email-error"
                className="contact__error-text"
                role="alert"
                aria-live="polite"
              >
                {errors.email}
              </span>
            )}
          </div>

          {/* Message Field */}
          <div className="contact__field">
            <label htmlFor="contact-message" className="contact__label">
              Message
            </label>
            <textarea
              id="contact-message"
              name="message"
              rows={4}
              className={`contact__input contact__textarea cursor-target ${
                errors.message ? "has-error" : ""
              }`}
              data-cursor-label="Type"
              placeholder="Tell me about what you're building..."
              value={formData.message}
              onChange={handleChange}
              disabled={status === "sending"}
              aria-required="true"
              aria-invalid={errors.message ? "true" : "false"}
              aria-describedby={
                errors.message ? "contact-message-error" : undefined
              }
            />
            {errors.message && (
              <span
                id="contact-message-error"
                className="contact__error-text"
                role="alert"
                aria-live="polite"
              >
                {errors.message}
              </span>
            )}
          </div>

          {/* Error fallback state */}
          {status === "error" && (
            <div
              className="contact__form-error"
              role="alert"
              aria-live="polite"
            >
              {statusMsg.startsWith("Please wait") ? (
                <span>{statusMsg}</span>
              ) : (
                <span>
                  Couldn't send. Email me directly at{" "}
                  <a
                    href={`mailto:${SITE.email}`}
                    className="contact__error-mailto cursor-target"
                    data-cursor-label="Email"
                  >
                    {SITE.email}
                  </a>
                  .
                </span>
              )}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            className="contact__submit-btn cursor-target"
            data-cursor-label="Send"
            disabled={status === "sending"}
          >
            <span>{status === "sending" ? "Sending…" : "Send message"}</span>
            <span className="contact__submit-arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
