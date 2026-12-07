import { createHmac } from 'node:crypto';
import { JWT_SECRET } from '@/lib/jwt';

export { normalizeStudentEmail } from '@/lib/email-validation';

const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GMAIL_SEND_ENDPOINT = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

export function hashStudentEmailOtp(email: string, rollNo: string, code: string): string {
  return createHmac('sha256', JWT_SECRET)
    .update(`${email}\0${rollNo}\0${code}`)
    .digest('hex');
}

export function isGmailApiConfigured(): boolean {
  return Boolean(
    process.env.GMAIL_USER &&
      process.env.GMAIL_OAUTH_CLIENT_ID &&
      process.env.GMAIL_OAUTH_CLIENT_SECRET &&
      process.env.GMAIL_OAUTH_REFRESH_TOKEN
  );
}

async function getGmailAccessToken(): Promise<string> {
  const user = process.env.GMAIL_USER;
  const clientId = process.env.GMAIL_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_OAUTH_REFRESH_TOKEN;
  if (!user || !clientId || !clientSecret || !refreshToken) {
    throw new Error('Gmail API OAuth is not configured.');
  }

  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Google OAuth token request failed with status ${response.status}.`);
  }

  const result: unknown = await response.json();
  if (
    typeof result !== 'object' ||
    result === null ||
    !('access_token' in result) ||
    typeof result.access_token !== 'string'
  ) {
    throw new Error('Google OAuth token response did not include an access token.');
  }
  return result.access_token;
}

function encodeBase64Url(value: string): string {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function sendStudentEmailOtp(recipient: string, code: string): Promise<void> {
  const sender = process.env.GMAIL_USER;
  if (!sender || !isGmailApiConfigured()) {
    throw new Error('Gmail API OAuth is not configured.');
  }

  const accessToken = await getGmailAccessToken();
  const rawMessage = [
    `From: SVSU Campus Control Center <${sender}>`,
    `To: ${recipient}`,
    'Subject: Your SVSU registration verification code',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    '',
    `Your SVSU email verification code is ${code}. It expires in 10 minutes. If you did not request this, ignore this email.`,
  ].join('\r\n');

  const response = await fetch(GMAIL_SEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodeBase64Url(rawMessage) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Gmail API send request failed with status ${response.status}.`);
  }
}
