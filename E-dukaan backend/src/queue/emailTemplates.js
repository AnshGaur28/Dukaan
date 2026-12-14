const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const layout = ({ subject, name, lines, button, url }) => ({
  subject,
  text: [`Hi ${name},`, ...lines, url && `${button}: ${url}`, 'E-dukaan'].filter(Boolean).join('\n\n'),
  html: `<!doctype html><html><body style="margin:0;background:#faf6f0;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#2a1f1a">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:32px">
<p style="margin:0 0 24px;font-size:20px;font-weight:700;color:#8f2d20">E-dukaan</p>
<p>Hi ${escapeHtml(name)},</p>
${lines.map((line) => `<p style="line-height:1.6">${escapeHtml(line)}</p>`).join('\n')}
${url ? `<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="background:#8f2d20;color:#fff;text-decoration:none;padding:12px 24px;border-radius:8px;display:inline-block">${escapeHtml(button)}</a></p>` : ''}
</div></body></html>`,
});

module.exports = {
  verifyEmail: ({ name, url }) =>
    layout({
      subject: 'Confirm your email address',
      name,
      lines: ['Welcome to E-dukaan! Please confirm that this is your email address.', 'The link works for 24 hours.'],
      button: 'Confirm email',
      url,
    }),
  resetPassword: ({ name, url }) =>
    layout({
      subject: 'Reset your password',
      name,
      lines: ['Use the button below to choose a new password. The link works for 30 minutes.', 'If you did not ask for this, you can ignore this email.'],
      button: 'Choose a new password',
      url,
    }),
  orderUpdate: ({ name, title, body, url }) => layout({ subject: title, name, lines: [body], button: 'View order', url }),
};
