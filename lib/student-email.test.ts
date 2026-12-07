import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.JWT_SECRET ??= 'student-email-test-jwt-secret-at-least-32-characters';
});

import { isGmailApiConfigured, sendStudentEmailOtp } from './student-email';

describe('Gmail API email delivery', () => {
  const originalEnvironment = {
    user: process.env.GMAIL_USER,
    clientId: process.env.GMAIL_OAUTH_CLIENT_ID,
    clientSecret: process.env.GMAIL_OAUTH_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_OAUTH_REFRESH_TOKEN,
  };

  beforeEach(() => {
    process.env.GMAIL_USER = 'campus.sender@gmail.com';
    process.env.GMAIL_OAUTH_CLIENT_ID = 'oauth-client-id';
    process.env.GMAIL_OAUTH_CLIENT_SECRET = 'oauth-client-secret';
    process.env.GMAIL_OAUTH_REFRESH_TOKEN = 'oauth-refresh-token';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const [key, value] of Object.entries({
      GMAIL_USER: originalEnvironment.user,
      GMAIL_OAUTH_CLIENT_ID: originalEnvironment.clientId,
      GMAIL_OAUTH_CLIENT_SECRET: originalEnvironment.clientSecret,
      GMAIL_OAUTH_REFRESH_TOKEN: originalEnvironment.refreshToken,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('requires all sender OAuth credentials', () => {
    delete process.env.GMAIL_OAUTH_REFRESH_TOKEN;
    expect(isGmailApiConfigured()).toBe(false);
  });

  it('refreshes an access token and sends a base64url Gmail message', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'short-lived-token' })))
      .mockResolvedValueOnce(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);

    await sendStudentEmailOtp('student@example.com', '004201');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('https://oauth2.googleapis.com/token');
    expect(fetchMock.mock.calls[0][1].body.toString()).toContain(
      'refresh_token=oauth-refresh-token'
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
    );
    const sendOptions = fetchMock.mock.calls[1][1];
    expect(sendOptions.headers.Authorization).toBe('Bearer short-lived-token');
    const encodedMessage = JSON.parse(sendOptions.body).raw;
    const rawMessage = Buffer.from(
      encodedMessage.replace(/-/g, '+').replace(/_/g, '/') +
        '='.repeat((4 - (encodedMessage.length % 4)) % 4),
      'base64'
    ).toString('utf8');
    expect(rawMessage).toContain('To: student@example.com');
    expect(rawMessage).toContain('Your SVSU email verification code is 004201.');
  });

  it('does not send if the OAuth token request fails', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendStudentEmailOtp('student@example.com', '004201'))
      .rejects.toThrow('Google OAuth token request failed with status 401.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
