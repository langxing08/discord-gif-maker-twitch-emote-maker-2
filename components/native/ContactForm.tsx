"use client";

import { useRef, useState } from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

/** The working message form: posts to the site's own Worker, which stores
 * the message in its D1 table and answers; the status line says whether it
 * stored. Nothing leaves for any other service. */
export default function ContactForm({ ui }: { ui: UiStrings }) {
  const [status, setStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 300) {
      setStatus({ text: ui.errEmailNeeded, ok: false });
      emailRef.current?.focus();
      return;
    }
    if (!message) {
      setStatus({ text: ui.errMessageNeeded, ok: false });
      messageRef.current?.focus();
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message, path: window.location.pathname }),
      });
      if (response.ok) {
        setStatus({ text: formatMessage(ui.sentOk, { email }), ok: true });
        form.reset();
      } else {
        setStatus({ text: ui.sentFail, ok: false });
      }
    } catch {
      setStatus({ text: ui.sentFail, ok: false });
    }
    setBusy(false);
  }

  return (
    <form data-shipsite-contact onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="contact-name">{ui.fieldName} <span className="em-optional">{ui.fieldOptional}</span></label>
        <input id="contact-name" name="name" type="text" autoComplete="name" />
      </div>
      <div>
        <label htmlFor="contact-email">{ui.fieldEmail}</label>
        <input ref={emailRef} id="contact-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label htmlFor="contact-message">{ui.fieldMessage}</label>
        <textarea ref={messageRef} id="contact-message" name="message" required placeholder={ui.messagePlaceholder} />
      </div>
      <button type="submit" className="ss-primary" disabled={busy} aria-busy={busy || undefined}>
        {busy ? ui.sending : ui.send}
      </button>
      <p className="em-status" data-shipsite-status role="status" aria-live="polite"
        data-ok={status ? (status.ok ? "true" : "false") : undefined}>
        {status?.text ?? ""}
      </p>
    </form>
  );
}
