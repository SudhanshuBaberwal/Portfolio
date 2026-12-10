import express from "express";
import {
  checkContactRateLimit,
  getClientIp,
  getMailConfigError,
  isBotSubmission,
  sendContactMail,
  validateContact,
} from "../lib/contactMail.js";

const contactRouter = express.Router();

contactRouter.post(
  "/contact",
  express.json({ limit: "10kb" }),
  async (req, res) => {
    if (!req.is("application/json")) {
      return res.status(415).json({ ok: false, error: "invalid_content_type" });
    }

    if (isBotSubmission(req.body)) {
      return res.status(200).json({ ok: true });
    }

    const ip = getClientIp(req);
    if (!checkContactRateLimit(ip)) {
      return res.status(429).json({ ok: false, error: "rate_limited" });
    }

    const validation = validateContact(req.body);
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
);

export default contactRouter;
