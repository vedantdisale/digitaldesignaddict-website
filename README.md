# DigitalDesignAddict website

Responsive dark-premium agency website with an Express backend, lead capture, email notifications, WhatsApp click-to-chat and a password-protected admin dashboard.

## Run locally
1. Install Node.js 18 or newer.
2. Open a terminal in this project folder.
3. Run `npm install`
4. Copy `.env.example` to `.env` and fill in your own values.
5. Run `npm start`
6. Visit `http://localhost:3000`

## WhatsApp integration
Edit `public/config.js` and replace `91XXXXXXXXXX` with your full international phone number, digits only. Example format: `919876543210`. No plus sign, spaces or hyphens. Change the prefilled greeting if desired. The floating WhatsApp button opens WhatsApp chat; it does not send messages automatically.

## Email notifications
Configure these environment variables in `.env` locally and in your hosting provider's environment settings:
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
- `MAIL_FROM`
- `NOTIFY_TO`

For Gmail, enable 2-Step Verification and create a Google App Password. Use that App Password as `SMTP_PASS`, not your normal Gmail password. If you use another provider, use its SMTP host, port and credentials. Never commit `.env` or publish SMTP credentials. Email notification failure does not prevent the lead being stored.

## Admin dashboard
- Visit `/admin` on your deployed website.
- Browser prompts for HTTP Basic Auth credentials.
- Configure `ADMIN_USER` and a long, unique `ADMIN_PASSWORD` in the hosting environment.
- Leads are available in the dashboard and loaded from the server-side JSON store.
- There is no public API to list leads. Keep the admin password private and use HTTPS.

## Lead storage
Contact enquiries are saved in `data/leads.json`. This starter implementation uses a local JSON file. Some hosting providers use ephemeral filesystems, which can erase stored leads on redeploy/restart. For production, attach a persistent disk or move lead storage to a managed database. Back up lead data and limit access.

## Deployment
On Render or Railway, deploy this folder/repository as a Node web service:
- Build command: `npm install`
- Start command: `npm start`
Then add the environment variables above in the hosting dashboard. Set a strong admin password. Add a persistent disk/database for enquiries if your host has an ephemeral filesystem. Add your custom domain in the host settings and configure DNS records at your domain registrar as instructed by the host. Enable HTTPS.

## Security notes
- Do not use the example admin password in production.
- Do not commit `.env`.
- Do not share admin credentials.
- Use HTTPS for the live site.
- Basic Auth is protected by HTTPS in production; do not run the admin dashboard over public plain HTTP.
- The dashboard is a starter admin tool, not a full CRM. It currently supports viewing, searching and refreshing enquiries.
