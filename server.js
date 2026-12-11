const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const nodemailer = require("nodemailer");
const fs = require("fs");
const path = require("path");

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const ADMIN_USER = process.env.ADMIN_USER;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(LEADS_FILE)) fs.writeFileSync(LEADS_FILE, "[]", "utf8");

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      upgradeInsecureRequests: null
    }
  }
}));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { ok: false, message: "Too many enquiries. Please try again later." }
});

const pageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many requests. Please try again later."
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: "Too many login attempts. Please try again later."
});

const clean = (value, max = 500) => String(value || "").trim().replace(/[<>]/g, "").slice(0, max);
const readLeads = () => {
  try { return JSON.parse(fs.readFileSync(LEADS_FILE, "utf8")); }
  catch { return []; }
};
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function supabaseRequest(endpoint, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error("Supabase environment variables are missing");
  }

  const response = await fetch(
    `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${endpoint}`,
    {
      ...options,
      headers: {
        apikey: SUPABASE_KEY,
       "Content-Type": "application/json",
        ...options.headers
      }
    }
  );

  if (!response.ok) {
    throw new Error(await response.text());
  }

  const responseText = await response.text();
return responseText ? JSON.parse(responseText) : null;
}

async function saveLeadToDatabase(lead) {
  return supabaseRequest("leads", {
    method: "POST",
    headers: {
      Prefer: "return=minimal"
    },
    body: JSON.stringify({
      name: lead.name,
      whatsapp: lead.phone,
      email: lead.email,
      service: lead.service,
      message: lead.message
    })
  });
}

async function getLeadsFromDatabase() {
  const rows = await supabaseRequest(
    "leads?select=*&order=created_at.desc"
  );

  return rows.map(row => ({
    id: String(row.id),
    name: row.name,
    email: row.email,
    phone: row.whatsapp,
    service: row.service,
    message: row.message,
    createdAt: row.created_at
  }));
}


app.get("/admin", adminLimiter, requireAdmin, (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/admin.html", adminLimiter, requireAdmin, (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/api/admin/leads", adminLimiter, requireAdmin, async (_req, res) => {
  try {
    const leads = await getLeadsFromDatabase();
    res.json({ ok: true, leads });
  } catch (err) {
    console.error("Supabase fetch failed:", err.message);
    res.status(500).json({ ok: false, message: "Unable to load enquiries." });
  }
});


function requireAdmin(req, res, next) {
  // HTTP Basic Auth. Set a strong ADMIN_PASSWORD in the hosting environment.
  const header = req.headers.authorization || "";
  if (!ADMIN_USER || !ADMIN_PASSWORD) {
    return res.status(503).send("Admin is not configured. Set ADMIN_USER and ADMIN_PASSWORD in your hosting environment.");
  }
  if (!header.startsWith("Basic ")) {
    res.set("WWW-Authenticate", 'Basic realm="DigitalDesignAddict Admin"');
    return res.status(401).send("Authentication required");
  }
  let decoded = "";
  try { decoded = Buffer.from(header.slice(6), "base64").toString("utf8"); } catch {}
  const splitAt = decoded.indexOf(":");
  const username = splitAt >= 0 ? decoded.slice(0, splitAt) : "";
  const password = splitAt >= 0 ? decoded.slice(splitAt + 1) : "";
  if (username !== ADMIN_USER || password !== ADMIN_PASSWORD) {
    res.set("WWW-Authenticate", 'Basic realm="DigitalDesignAddict Admin"');
    return res.status(401).send("Invalid credentials");
  }
  next();
}


function createMailer() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;

  return {
    sendMail: async ({ to, replyTo, subject, text }) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: "DigitalDesignAddict <onboarding@resend.dev>",
          to: [to],
          reply_to: replyTo,
          subject,
          text
        })
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json();
    }
  };
}


app.post("/api/contact", contactLimiter, async (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 120);
  const phone = clean(req.body.phone, 30);
  const service = clean(req.body.service, 80);
  const message = clean(req.body.message, 1500);
  const website = clean(req.body.website, 200);

  if (website) return res.json({ ok: true, message: "Thanks! Your enquiry has been received." });
  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, message: "Please complete your name, email and message." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ ok: false, message: "Please enter a valid email address." });
  }

  const lead = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name, email, phone, service, message,
    createdAt: new Date().toISOString()
  };
  
try {
  await saveLeadToDatabase(lead);
} catch (err) {
  console.error("Supabase save failed:", err.message);
  return res.status(500).json({
    ok: false,
    message: "Unable to save your enquiry. Please try again."
  });
}

  let emailSent = false;
  const transporter = createMailer();
  const notifyTo = process.env.NOTIFY_TO;
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  if (transporter && notifyTo) {
    try {
      await transporter.sendMail({
        from,
        to: notifyTo,
        replyTo: email,
        subject: `New website enquiry: ${name}`,
        text: `New enquiry received on DigitalDesignAddict website\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || "Not provided"}\nService: ${service || "Not selected"}\n\nMessage:\n${message}\n\nReceived: ${lead.createdAt}`
      });
      emailSent = true;
    } catch (err) {
      console.error("Email notification failed:", err.message);
    }
  }
  res.status(201).json({
    ok: true,
    message: "Thanks! Your enquiry has been received. We'll get back to you soon.",
    emailNotification: emailSent ? "sent" : "not_configured"
  });
});

app.get("/admin", adminLimiter, requireAdmin, (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/admin.html", adminLimiter, requireAdmin, (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/api/admin/leads", adminLimiter, requireAdmin, async (_req, res) => {
  try {
    const leads = await getLeadsFromDatabase();
    res.json({ ok: true, leads });
  } catch (err) {
    console.error("Supabase fetch failed:", err.message);
    res.status(500).json({ ok: false, message: "Unable to load enquiries." });
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "DigitalDesignAddict website" }));

app.use(express.static(path.join(__dirname, "public")));
app.get("*", pageLimiter, (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => console.log(`DigitalDesignAddict running at http://localhost:${PORT}`));
