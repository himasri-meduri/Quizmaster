// Sends email through Brevo's HTTPS API (works on Render's free plan, where SMTP ports are blocked).
// If BREVO_API_KEY is not set, the email is printed in the server terminal instead (handy for development).
async function sendMail({ to, subject, html, text }) {
  const key = process.env.BREVO_API_KEY;
  if (!key) {
    console.log(`\n[DEV] No BREVO_API_KEY set, so no email was sent. Message for ${to}:\n${text}\n`);
    return;
  }
  const senderEmail = process.env.MAIL_FROM_EMAIL;
  if (!senderEmail) throw new Error('MAIL_FROM_EMAIL is not set (use the sender address you verified in Brevo)');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: process.env.MAIL_FROM_NAME || 'QuizMaster', email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });
  if (!res.ok) throw new Error(`Brevo error ${res.status}: ${await res.text()}`);
}

module.exports = { sendMail };
