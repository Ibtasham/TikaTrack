/**
 * Shared bilingual (English / বাংলা) email template builder, header sanitizer,
 * email validator, RFC 5322 `.eml` draft exporter, and `mailto:` builder.
 *
 * Pure and dependency-free so it runs identically in the browser (preview,
 * offline `.eml` download, `mailto:` fallback) and on the Express server
 * (SMTP / Resend delivery).
 */

export type EmailLanguage = 'en' | 'bn';
export type EmailKind = 'digest' | 'member_summary' | 'test';

export interface EmailDoseRow {
  profileName: string;
  vaccineName: string;
  doseLabel: string;
  scheduledDate: string; // YYYY-MM-DD
  status: 'overdue' | 'due-today' | 'upcoming' | 'completed';
  centre?: string;
}

export interface EmailMemberSummaryData {
  name: string;
  ageText: string;
  completedCount: number;
  overdueCount: number;
  upcomingCount: number;
  completedLabels: string[];
  overdueLabels: string[];
  nextDue?: {
    label: string;
    dateText: string;
  };
}

export interface EmailComposeInput {
  kind: EmailKind;
  language: EmailLanguage;
  appUrl?: string;
  customNote?: string;
  doses?: EmailDoseRow[];
  memberSummary?: EmailMemberSummaryData;
  generatedDate?: string; // YYYY-MM-DD
}

export interface RenderedEmailContent {
  subject: string;
  text: string;
  html: string;
}

const EMAIL_RE = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

/** Strictly validate an email address (length, format, no header control chars). */
export function isValidEmailAddress(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  if (/[\r\n\0]/.test(trimmed)) return false;
  return EMAIL_RE.test(trimmed);
}

/** Remove CR, LF, and NUL characters to prevent email header injection. */
export function stripHeaderCRLF(value: string, maxLength = 200): string {
  return String(value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/** Escape HTML special characters for all untrusted values placed in email HTML. */
export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only allow safe `http:` or `https:` URLs in email CTA links. */
function safeHttpUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function statusBadgeLabel(status: EmailDoseRow['status'], language: EmailLanguage): string {
  if (language === 'bn') {
    if (status === 'overdue') return 'বকেয়া';
    if (status === 'due-today') return 'আজ প্রাপ্য';
    if (status === 'completed') return 'সম্পন্ন';
    return 'আসন্ন';
  }
  if (status === 'overdue') return 'Overdue';
  if (status === 'due-today') return 'Due today';
  if (status === 'completed') return 'Completed';
  return 'Upcoming';
}

function statusBadgeColors(status: EmailDoseRow['status']): { bg: string; fg: string; border: string } {
  switch (status) {
    case 'overdue':
      return { bg: '#fef2f2', fg: '#991b1b', border: '#fecaca' };
    case 'due-today':
      return { bg: '#fffbeb', fg: '#92400e', border: '#fde68a' };
    case 'completed':
      return { bg: '#ecfdf5', fg: '#065f46', border: '#a7f3d0' };
    default:
      return { bg: '#f0f9ff', fg: '#075985', border: '#bae6fd' };
  }
}

function wrapHtmlDocument(params: {
  title: string;
  subtitle: string;
  bodyHtml: string;
  ctaUrl: string | null;
  ctaLabel: string;
  footerText: string;
  language: EmailLanguage;
}): string {
  const safeTitle = escapeHtml(params.title);
  const safeSubtitle = escapeHtml(params.subtitle);
  const safeFooter = escapeHtml(params.footerText);
  const safeCtaLabel = escapeHtml(params.ctaLabel);
  const ctaBlock = params.ctaUrl
    ? `<div style="margin-top:24px;">
        <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 20px;border-radius:8px;">
          ${safeCtaLabel}
        </a>
      </div>`
    : '';

  return `<!doctype html>
<html lang="${params.language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Bengali',Arial,sans-serif;color:#18181b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f4f5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:#065f46;padding:20px 24px;color:#ffffff;">
              <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;font-weight:600;">TikaTrack · Bangladesh EPI</div>
              <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;font-weight:700;">${safeTitle}</h1>
              <p style="margin:6px 0 0;font-size:13px;line-height:1.45;opacity:0.9;">${safeSubtitle}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              ${params.bodyHtml}
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background:#fafafa;border-top:1px solid #e4e4e7;font-size:12px;line-height:1.5;color:#52525b;">
              ${safeFooter}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Build a bilingual HTML + plain-text email for digests, member summaries, or test emails. */
export function buildVaccinationEmail(input: EmailComposeInput): RenderedEmailContent {
  const lang: EmailLanguage = input.language === 'bn' ? 'bn' : 'en';
  const note = typeof input.customNote === 'string' ? input.customNote.trim().slice(0, 1000) : '';
  const ctaUrl = safeHttpUrl(input.appUrl);
  const generated = input.generatedDate ? stripHeaderCRLF(input.generatedDate, 32) : '';

  const footerText =
    lang === 'bn'
      ? 'টিকাট্র্যাক প্রকাশ্য বাংলাদেশ ইপিআই ও WHO নির্দেশিকার সারসংক্ষেপ দেয় — এটি চিকিৎসা পরামর্শ নয়। জরুরি প্রয়োজনে স্বাস্থ্য বাতায়ন ১৬২৬৩ নম্বরে কল করুন।'
      : 'TikaTrack summarizes published Bangladesh EPI and WHO guidance and is not medical advice. For urgent concerns, consult a health worker or call DGHS hotline 16263.';

  const noteHtml = note
    ? `<div style="margin:0 0 18px;padding:12px 14px;background:#f4f4f5;border-radius:8px;font-size:13px;line-height:1.5;color:#27272a;">
        <strong style="display:block;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#52525b;margin-bottom:4px;">${lang === 'bn' ? 'নোট' : 'Note'}</strong>
        ${escapeHtml(note).replace(/\n/g, '<br>')}
      </div>`
    : '';

  if (input.kind === 'test') {
    const subject = stripHeaderCRLF(
      lang === 'bn'
        ? 'টিকাট্র্যাক — পরীক্ষামূলক ইমেইল সফল হয়েছে'
        : 'TikaTrack — Test Email Delivered',
    );
    const title =
      lang === 'bn' ? 'ইমেইল সিস্টেম সঠিকভাবে কাজ করছে' : 'Your email system is connected';
    const subtitle =
      lang === 'bn'
        ? 'টিকাট্র্যাক থেকে পরীক্ষামূলক বার্তা'
        : 'Verification message from TikaTrack';
    const bodyText =
      lang === 'bn'
        ? 'এই পরীক্ষামূলক ইমেইলটি নিশ্চিত করছে যে টিকাট্র্যাক আপনার পরিবারের টিকাদান রিমাইন্ডার ও সারসংক্ষেপ পাঠাতে প্রস্তুত।'
        : 'This verification message confirms that TikaTrack can deliver vaccination reminder digests and family schedule summaries to this address.';

    const bodyHtml = `${noteHtml}<p style="margin:0;font-size:14px;line-height:1.6;color:#27272a;">${escapeHtml(bodyText)}</p>${
      generated
        ? `<p style="margin:14px 0 0;font-size:12px;color:#71717a;">${lang === 'bn' ? 'পাঠানোর তারিখ' : 'Generated'}: ${escapeHtml(generated)}</p>`
        : ''
    }`;

    const text = [
      title,
      '',
      ...(note ? [`${lang === 'bn' ? 'নোট' : 'Note'}: ${note}`, ''] : []),
      bodyText,
      ...(generated ? ['', `${lang === 'bn' ? 'তারিখ' : 'Date'}: ${generated}`] : []),
      ...(ctaUrl ? ['', `${lang === 'bn' ? 'অ্যাপ খুলুন' : 'Open TikaTrack'}: ${ctaUrl}`] : []),
      '',
      footerText,
    ].join('\n');

    return {
      subject,
      text,
      html: wrapHtmlDocument({
        title,
        subtitle,
        bodyHtml,
        ctaUrl,
        ctaLabel: lang === 'bn' ? 'টিকাট্র্যাক খুলুন' : 'Open TikaTrack',
        footerText,
        language: lang,
      }),
    };
  }

  if (input.kind === 'member_summary' && input.memberSummary) {
    const m = input.memberSummary;
    const safeMemberName = stripHeaderCRLF(m.name || (lang === 'bn' ? 'সদস্য' : 'Family member'), 100);
    const subject = stripHeaderCRLF(
      lang === 'bn'
        ? `${safeMemberName} — টিকাদান সারসংক্ষেপ (টিকাট্র্যাক)`
        : `${safeMemberName} — Vaccination Summary (TikaTrack)`,
    );
    const title = safeMemberName;
    const subtitle =
      lang === 'bn'
        ? `বয়স: ${m.ageText} · টিকাদান রেকর্ড সারসংক্ষেপ`
        : `Age: ${m.ageText} · Immunization record summary`;

    const statsHtml = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 18px;border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="padding:12px;text-align:center;border-right:1px solid #e4e4e7;background:#ecfdf5;">
          <div style="font-size:22px;font-weight:700;color:#065f46;">${escapeHtml(String(m.completedCount))}</div>
          <div style="font-size:11px;color:#047857;margin-top:2px;">${lang === 'bn' ? 'সম্পন্ন' : 'Completed'}</div>
        </td>
        <td style="padding:12px;text-align:center;border-right:1px solid #e4e4e7;background:#fef2f2;">
          <div style="font-size:22px;font-weight:700;color:#991b1b;">${escapeHtml(String(m.overdueCount))}</div>
          <div style="font-size:11px;color:#b91c1c;margin-top:2px;">${lang === 'bn' ? 'বকেয়া' : 'Overdue'}</div>
        </td>
        <td style="padding:12px;text-align:center;background:#f0f9ff;">
          <div style="font-size:22px;font-weight:700;color:#075985;">${escapeHtml(String(m.upcomingCount))}</div>
          <div style="font-size:11px;color:#0369a1;margin-top:2px;">${lang === 'bn' ? 'আসন্ন' : 'Upcoming'}</div>
        </td>
      </tr>
    </table>`;

    const nextDueHtml = m.nextDue
      ? `<div style="margin:0 0 16px;padding:12px 14px;border:1px solid #bae6fd;background:#f0f9ff;border-radius:8px;">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;color:#0369a1;">${lang === 'bn' ? 'পরবর্তী নির্ধারিত ডোজ' : 'Next scheduled dose'}</div>
          <div style="margin-top:4px;font-size:15px;font-weight:700;color:#0c4a6e;">${escapeHtml(m.nextDue.label)}</div>
          <div style="margin-top:2px;font-size:13px;color:#075985;">${escapeHtml(m.nextDue.dateText)}</div>
        </div>`
      : '';

    const overdueHtml =
      m.overdueLabels.length > 0
        ? `<div style="margin:0 0 16px;">
            <div style="font-size:12px;font-weight:700;color:#991b1b;margin-bottom:6px;">${lang === 'bn' ? 'বকেয়া ডোজসমূহ' : 'Overdue doses'}</div>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#27272a;">${escapeHtml(m.overdueLabels.join(', '))}</p>
          </div>`
        : '';

    const completedHtml =
      m.completedLabels.length > 0
        ? `<div style="margin:0;">
            <div style="font-size:12px;font-weight:700;color:#065f46;margin-bottom:6px;">${lang === 'bn' ? 'সম্পন্ন ডোজসমূহ' : 'Completed doses'}</div>
            <p style="margin:0;font-size:13px;line-height:1.6;color:#27272a;">${escapeHtml(m.completedLabels.join(', '))}</p>
          </div>`
        : `<p style="margin:0;font-size:13px;color:#52525b;">${lang === 'bn' ? 'এখনো কোনো ডোজ রেকর্ড করা হয়নি।' : 'No completed doses recorded yet.'}</p>`;

    const text = [
      `${safeMemberName} (${lang === 'bn' ? 'বয়স' : 'Age'}: ${m.ageText})`,
      '',
      ...(note ? [`${lang === 'bn' ? 'নোট' : 'Note'}: ${note}`, ''] : []),
      `${lang === 'bn' ? 'সম্পন্ন' : 'Completed'}: ${m.completedCount} | ${lang === 'bn' ? 'বকেয়া' : 'Overdue'}: ${m.overdueCount} | ${lang === 'bn' ? 'আসন্ন' : 'Upcoming'}: ${m.upcomingCount}`,
      ...(m.nextDue
        ? [
            '',
            `${lang === 'bn' ? 'পরবর্তী ডোজ' : 'Next dose'}: ${m.nextDue.label} (${m.nextDue.dateText})`,
          ]
        : []),
      ...(m.overdueLabels.length > 0
        ? [`${lang === 'bn' ? 'বকেয়া' : 'Overdue'}: ${m.overdueLabels.join(', ')}`]
        : []),
      ...(m.completedLabels.length > 0
        ? [`${lang === 'bn' ? 'সম্পন্ন তালিকা' : 'Recorded'}: ${m.completedLabels.join(', ')}`]
        : []),
      ...(ctaUrl ? ['', `${lang === 'bn' ? 'ট্র্যাকার খুলুন' : 'Open tracker'}: ${ctaUrl}`] : []),
      '',
      footerText,
    ].join('\n');

    return {
      subject,
      text,
      html: wrapHtmlDocument({
        title,
        subtitle,
        bodyHtml: `${noteHtml}${statsHtml}${nextDueHtml}${overdueHtml}${completedHtml}`,
        ctaUrl,
        ctaLabel: lang === 'bn' ? 'ট্র্যাকারে দেখুন' : 'Open Family Tracker',
        footerText,
        language: lang,
      }),
    };
  }

  // Default: family reminder digest
  const rows = (input.doses ?? []).slice(0, 60);
  const overdueCount = rows.filter((r) => r.status === 'overdue').length;
  const dueTodayCount = rows.filter((r) => r.status === 'due-today').length;

  const subject = stripHeaderCRLF(
    lang === 'bn'
      ? `টিকাট্র্যাক রিমাইন্ডার — ${rows.length}টি ডোজের তালিকা`
      : `TikaTrack Vaccination Reminders (${rows.length} dose${rows.length === 1 ? '' : 's'})`,
  );
  const title =
    lang === 'bn' ? 'পরিবারের টিকাদান রিমাইন্ডার' : 'Family Vaccination Reminders';
  const subtitle =
    lang === 'bn'
      ? `বকেয়া: ${overdueCount} · আজ প্রাপ্য: ${dueTodayCount} · মোট তালিকাভুক্ত: ${rows.length}`
      : `Overdue: ${overdueCount} · Due today: ${dueTodayCount} · Listed: ${rows.length}`;

  const tableRowsHtml =
    rows.length === 0
      ? `<tr><td colspan="3" style="padding:16px;text-align:center;font-size:13px;color:#52525b;">${
          lang === 'bn'
            ? 'এই মুহূর্তে কোনো আসন্ন বা বকেয়া ডোজ নেই।'
            : 'No upcoming or overdue doses in this window.'
        }</td></tr>`
      : rows
          .map((dose) => {
            const colors = statusBadgeColors(dose.status);
            return `<tr>
              <td style="padding:10px 12px;border-bottom:1px solid #f4f4f5;font-size:13px;">
                <strong style="color:#18181b;">${escapeHtml(dose.profileName)}</strong><br>
                <span style="color:#52525b;">${escapeHtml(dose.doseLabel)}</span>
                ${dose.centre ? `<br><span style="font-size:11px;color:#71717a;">${escapeHtml(dose.centre)}</span>` : ''}
              </td>
              <td style="padding:10px 12px;border-bottom:1px solid #f4f4f5;font-size:13px;color:#27272a;white-space:nowrap;">${escapeHtml(dose.scheduledDate)}</td>
              <td style="padding:10px 12px;border-bottom:1px solid #f4f4f5;text-align:right;white-space:nowrap;">
                <span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:600;background:${colors.bg};color:${colors.fg};border:1px solid ${colors.border};">
                  ${escapeHtml(statusBadgeLabel(dose.status, lang))}
                </span>
              </td>
            </tr>`;
          })
          .join('');

  const bodyHtml = `${noteHtml}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;">
      <thead>
        <tr style="background:#fafafa;">
          <th align="left" style="padding:9px 12px;border-bottom:1px solid #e4e4e7;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#52525b;">${lang === 'bn' ? 'সদস্য ও টিকা' : 'Member & dose'}</th>
          <th align="left" style="padding:9px 12px;border-bottom:1px solid #e4e4e7;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#52525b;">${lang === 'bn' ? 'তারিখ' : 'Date'}</th>
          <th align="right" style="padding:9px 12px;border-bottom:1px solid #e4e4e7;font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:#52525b;">${lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
        </tr>
      </thead>
      <tbody>${tableRowsHtml}</tbody>
    </table>`;

  const textLines = [
    title,
    subtitle,
    '',
    ...(note ? [`${lang === 'bn' ? 'নোট' : 'Note'}: ${note}`, ''] : []),
    ...(rows.length === 0
      ? [
          lang === 'bn'
            ? 'এই মুহূর্তে কোনো আসন্ন বা বকেয়া ডোজ নেই।'
            : 'No upcoming or overdue doses in this window.',
        ]
      : rows.map(
          (d) =>
            `- [${statusBadgeLabel(d.status, lang)}] ${d.profileName}: ${d.doseLabel} (${d.scheduledDate})`,
        )),
    ...(ctaUrl ? ['', `${lang === 'bn' ? 'রিমাইন্ডার দেখুন' : 'View reminders'}: ${ctaUrl}`] : []),
    '',
    footerText,
  ];

  return {
    subject,
    text: textLines.join('\n'),
    html: wrapHtmlDocument({
      title,
      subtitle,
      bodyHtml,
      ctaUrl,
      ctaLabel: lang === 'bn' ? 'রিমাইন্ডার পেজ খুলুন' : 'Open Reminders',
      footerText,
      language: lang,
    }),
  };
}

function encodeBase64Utf8(value: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(value, 'utf-8').toString('base64');
  }
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function wrapBase64(b64: string): string {
  return b64.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

/**
 * Generate an RFC 5322 `.eml` multipart draft (plain-text + HTML) that opens in
 * any desktop or mobile mail app with zero server or Gmail configuration.
 */
export function buildEmlDraft(params: {
  to?: string;
  from?: string;
  email: RenderedEmailContent;
}): string {
  const boundary = `----=_TikaTrack_${Date.now().toString(36)}`;
  const safeTo = params.to && isValidEmailAddress(params.to) ? stripHeaderCRLF(params.to, 254) : '';
  const safeFrom =
    params.from && isValidEmailAddress(params.from)
      ? stripHeaderCRLF(params.from, 254)
      : 'reminders@tikatrack.app';
  const encodedSubject = `=?UTF-8?B?${encodeBase64Utf8(stripHeaderCRLF(params.email.subject, 200))}?=`;

  const headers = [
    ...(safeTo ? [`To: ${safeTo}`] : []),
    `From: TikaTrack <${safeFrom}>`,
    `Subject: ${encodedSubject}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'X-Unsent: 1',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  return [
    ...headers,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(encodeBase64Utf8(params.email.text)),
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64(encodeBase64Utf8(params.email.html)),
    '',
    `--${boundary}--`,
    '',
  ].join('\r\n');
}

/** Build a safe, length-bounded `mailto:` URL for instant handoff to the user's mail app. */
export function buildMailtoUrl(params: { to?: string; subject: string; body: string }): string {
  const safeTo = params.to && isValidEmailAddress(params.to) ? encodeURIComponent(params.to.trim()) : '';
  const safeSubject = encodeURIComponent(stripHeaderCRLF(params.subject, 160));
  const safeBody = encodeURIComponent(params.body.slice(0, 1800));
  return `mailto:${safeTo}?subject=${safeSubject}&body=${safeBody}`;
}
