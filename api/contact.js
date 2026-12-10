import {
  checkContactRateLimit,
  getClientIp,
  getMailConfigError,
  isBotSubmission,
  sendContactMail,
  validateContact,
} from "../server/lib/contactMail.js";

const MAX_BODY_BYTES = 10 * 1024;

function isOriginAllowed(origin, env = process.env) {
  if (!origin) return true;
  const allowedOrigin = env.ALLOWED_ORIGIN;
  const isDev = env.NODE_ENV !== "production";

  if (allowedOrigin && origin === allowedOrigin) {
    return true;
  }
  if (
    isDev &&
    (/^http:\/\/localhost:\d+$/.test(origin) ||
      /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ||
      origin === "http://localhost:5173")
  ) {
    return true;
  }
  return false;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > MAX_BODY_BYTES) {
      const err = new Error("Payload too large");
      err.statusCode = 413;
      throw err;
    }
    return JSON.parse(req.body);
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const err = new Error("Payload too large");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error("Invalid JSON");
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin, process.env)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const contentType = req.headers["content-type"] || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return res.status(415).json({ ok: false, error: "invalid_content_type" });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const status = err.statusCode || 400;
    return res.status(status).json({ ok: false, error: "invalid_body" });
  }

  if (isBotSubmission(body)) {
    return res.status(200).json({ ok: true });
  }

  const ip = getClientIp(req);
  if (!checkContactRateLimit(ip)) {
    return res.status(429).json({ ok: false, error: "rate_limited" });
  }

  const validation = validateContact(body);
  if (!validation.valid) {
    return res.status(400).json({ ok: false, errors: validation.errors });
  }

  const configError = getMailConfigError(process.env);
  if (configError) {
    return res.status(503).json(configError);
  }

  try {
    await sendContactMail(validation.data, process.env);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ ok: false, error: "send_failed" });
  }
}
