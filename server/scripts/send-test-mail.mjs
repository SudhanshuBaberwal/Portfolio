import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createGmailTransporter,
  getMailConfigError,
  sendContactMail,
} from "../lib/contactMail.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const configError = getMailConfigError(process.env);
if (configError) {
  console.error("Configuration error:", configError.error);
  process.exit(1);
}

const provider = (process.env.MAIL_PROVIDER || "gmail").toLowerCase();

try {
  if (provider === "gmail") {
    const transporter = createGmailTransporter(process.env);
    await transporter.verify();
  }

  await sendContactMail(
    {
      name: "Test Script",
      email: process.env.CONTACT_TO || process.env.GMAIL_USER || "test@example.com",
      message: "Hello from server/scripts/send-test-mail.mjs",
    },
    process.env
  );

  console.log("OK");
} catch (err) {
  console.error("Failed:", {
    code: err?.code,
    responseCode: err?.responseCode,
  });
  process.exit(1);
}
