// Uploads a signed bundle to the Google Play internal testing track.
// Usage: PLAY_SERVICE_ACCOUNT='<json>' node scripts/play-upload.mjs app.aab
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PKG = 'com.aprovan.lahilo';
const TRACK = 'internal';
const file = process.argv[2];
if (!file || !process.env.PLAY_SERVICE_ACCOUNT) {
  console.error('Needs a bundle path and the PLAY_SERVICE_ACCOUNT secret.');
  process.exit(1);
}
const sa = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT);
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const claim = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
  iss: sa.client_email,
  scope: 'https://www.googleapis.com/auth/androidpublisher',
  aud: 'https://oauth2.googleapis.com/token',
  iat: now,
  exp: now + 600,
})}`;
const jwt = `${claim}.${createSign('RSA-SHA256').update(claim).sign(sa.private_key, 'base64url')}`;

async function call(url, init) {
  const r = await fetch(url, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status}: ${body.error?.message ?? body.error_description ?? r.statusText}`);
  return body;
}

const { access_token } = await call('https://oauth2.googleapis.com/token', {
  method: 'POST',
  body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
});
const auth = { authorization: `Bearer ${access_token}` };
const base = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}/edits`;
const json = (method, body) => ({
  method,
  headers: { ...auth, 'content-type': 'application/json' },
  body: JSON.stringify(body ?? {}),
});

const { id } = await call(base, json('POST'));
const { versionCode } = await call(
  `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}/edits/${id}/bundles?uploadType=media`,
  { method: 'POST', headers: { ...auth, 'content-type': 'application/octet-stream' }, body: readFileSync(file) },
);
const release = (status) =>
  call(
    `${base}/${id}/tracks/${TRACK}`,
    json('PUT', { track: TRACK, releases: [{ versionCodes: [String(versionCode)], status }] }),
  );
const publish = async (status) => {
  await release(status);
  await call(`${base}/${id}:commit`, { method: 'POST', headers: auth });
};
try {
  await publish('completed');
} catch (e) {
  // Apps that were never published only accept draft releases.
  if (!/draft/i.test(e.message)) throw e;
  await publish('draft');
}
console.log(`Uploaded version code ${versionCode} to the ${TRACK} track.`);
