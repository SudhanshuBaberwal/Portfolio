import nodemailer from "nodemailer";

let cachedTransporter = null;
let cachedAuthKey = "";

// Best-effort in-memory rate limiting (serverless instances do not share memory).
const ipHourly = new Map();
const ipDaily = new Map();
let globalDaily = { count: 0, resetAt: 0 };

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function stripControlChars(str) {
  return str.replace(/[\r\n\x00-\x1F\x7F]/g, " ").trim();
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getClientIp(req) {
  const xff = req.headers?.["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

export function checkContactRateLimit(ip) {
  const now = Date.now();

  if (now > globalDaily.resetAt) {
    globalDaily = { count: 0, resetAt: now + DAY_MS };
  }
  if (globalDaily.count >= 100) {
    return false;
  }

  const hEntry = ipHourly.get(ip);
  const hourCount = hEntry && now <= hEntry.resetAt ? hEntry.count : 0;
  if (hourCount >= 5) {
    return false;
  }

  const dEntry = ipDaily.get(ip);
  const dayCount = dEntry && now <= dEntry.resetAt ? dEntry.count : 0;
  if (dayCount >= 20) {
    return false;
  }

  globalDaily.count += 1;
  ipHourly.set(ip, {
    count: hourCount + 1,
    resetAt: hEntry && now <= hEntry.resetAt ? hEntry.resetAt : now + HOUR_MS,
  });
  ipDaily.set(ip, {
    count: dayCount + 1,
    resetAt: dEntry && now <= dEntry.resetAt ? dEntry.resetAt : now + DAY_MS,
  });

  return true;
}

export function isBotSubmission(body) {
  if (!body || typeof body !== "object") return false;
  if (typeof body.company === "string" && body.company.trim().length > 0) {
    return true;
  }
  if (typeof body.elapsedMs === "number" && body.elapsedMs < 1500) {
    return true;
  }
  return false;
}

export function validateContact(body) {
  const errors = {};
  if (!body || typeof body !== "object") {
    return { valid: false, errors: { form: "Invalid request body." } };
  }

  const rawName = body.name;
  const rawEmail = body.email;
  const rawMessage = body.message;

  const name = typeof rawName === "string" ? stripControlChars(rawName) : "";
  const email = typeof rawEmail === "string" ? stripControlChars(rawEmail) : "";
  const message = typeof rawMessage === "string" ? rawMessage.trim() : "";

  if (typeof rawName !== "string" || name.length < 2 || name.length > 100) {
    errors.name = "Name must be between 2 and 100 characters.";
  }

  if (
    typeof rawEmail !== "string" ||
    email.length === 0 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email = "Please enter a valid email address.";
  }

  if (typeof rawMessage !== "string" || message.length < 10 || message.length > 2000) {
    errors.message = "Message must be between 10 and 2000 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: { name, email, message },
  };
}

export function getMailConfigError(env = process.env) {
  const provider = (env.MAIL_PROVIDER || "gmail").toLowerCase();
  const missing = [];

  if (provider === "resend") {
    if (!env.RESEND_API_KEY) missing.push("RESEND_API_KEY");
    if (!env.CONTACT_TO) missing.push("CONTACT_TO");
  } else {
    if (!env.GMAIL_USER) missing.push("GMAIL_USER");
    if (!env.GMAIL_APP_PASSWORD) missing.push("GMAIL_APP_PASSWORD");
  }

  if (missing.length > 0) {
    console.error("[contactMail] Missing required env vars:", missing.join(", "));
    return { ok: false, error: "mail_not_configured" };
  }

  return null;
}

export function createGmailTransporter(env = process.env) {
  const user = env.GMAIL_USER || "";
  const pass = (env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");
  const authKey = `${user}:${pass.length}`;

  if (cachedTransporter && cachedAuthKey === authKey) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  cachedAuthKey = authKey;
  return cachedTransporter;
}

export async function sendContactMail(data, env = process.env) {
  const provider = (env.MAIL_PROVIDER || "gmail").toLowerCase();
  const timestamp = new Date().toISOString();
  const subject = `Portfolio message from ${data.name}`;

  const text = [
    `Name: ${data.name}`,
    `Email: ${data.email}`,
    `Timestamp: ${timestamp}`,
    "",
    data.message,
    "",
    "---",
    "Sent from the portfolio contact form",
  ].join("\n");

  const html = [
    `<div style="font-family: sans-serif; line-height: 1.5; color: #111;">`,
    `<p><strong>Name:</strong> ${escapeHtml(data.name)}</p>`,
    `<p><strong>Email:</strong> ${escapeHtml(data.email)}</p>`,
    `<p><strong>Timestamp:</strong> ${escapeHtml(timestamp)}</p>`,
    `<hr style="border: none; border-top: 1px solid #ddd; margin: 16px 0;" />`,
    `<div style="white-space: pre-wrap;">${escapeHtml(data.message)}</div>`,
    `<hr style="border: none; border-top: 1px solid #ddd; margin: 16px 0;" />`,
    `<p style="font-size: 12px; color: #666;">Sent from the portfolio contact form</p>`,
    `</div>`,
  ].join("");

  if (provider === "resend") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Portfolio contact <onboarding@resend.dev>",
          to: [env.CONTACT_TO],
          reply_to: data.email,
          subject,
          text,
          html,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        console.error("[contactMail] Resend failed with status:", res.status);
        const err = new Error("send_failed");
        err.code = "send_failed";
        throw err;
      }
    } catch (err) {
      if (err.code !== "send_failed") {
        console.error("[contactMail] Resend error:", err.name || "request_failed");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
    return;
  }

  // Default: gmail
  const transporter = createGmailTransporter(env);
  const toAddress = env.CONTACT_TO || env.GMAIL_USER;

  try {
    await transporter.sendMail({
      from: `"Portfolio contact" <${env.GMAIL_USER}>`,
      to: toAddress,
      replyTo: `"${data.name}" <${data.email}>`,
      subject,
      text,
      html,
    });
  } catch (err) {
    console.error("[contactMail] Nodemailer error:", {
      code: err?.code,
      responseCode: err?.responseCode,
    });
    throw err;
  }
}
