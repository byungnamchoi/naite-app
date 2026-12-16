#!/usr/bin/env node
// Serves the Firebase stand-in (src/services/sync/fixtures/fake-firebase.ts) on this machine, so
// the sync screen can be tried without a Firebase project. Nothing leaves the machine and nothing
// is kept: stop it and every account is gone. It is a test double, not the Firebase emulator.
//
//   npm run fake-firebase -- [--auth 9099] [--firestore 8080]
//   EXPO_PUBLIC_NAITE_SYNC=firebase EXPO_PUBLIC_NAITE_FIREBASE_API_KEY=fake-api-key-0123456789 \
//   EXPO_PUBLIC_NAITE_FIREBASE_PROJECT_ID=naite-fake EXPO_PUBLIC_NAITE_FIREBASE_LOCATION=asia-northeast3 \
//   EXPO_PUBLIC_NAITE_FIREBASE_AUTH_EMULATOR=127.0.0.1:9099 EXPO_PUBLIC_NAITE_FIREBASE_FIRESTORE_EMULATOR=127.0.0.1:8080 \
//   npx expo start --port <a free port>
import { createServer } from 'node:http';
import { register } from 'node:module';
import { parseArgs } from 'node:util';

register('./lib/ts-alias.mjs', import.meta.url);

const { FakeFirebase } = await import('../src/services/sync/fixtures/fake-firebase.ts');

const { values } = parseArgs({ options: { auth: { type: 'string', default: '9099' }, firestore: { type: 'string', default: '8080' } } });
const hosts = { auth: `127.0.0.1:${values.auth}`, firestore: `127.0.0.1:${values.firestore}` };
const fake = new FakeFirebase();
const send = fake.transport(hosts.auth, hosts.firestore);

// The web app calls from another origin (the dev server's).
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept',
};

function serve(host) {
  const [hostname, port] = host.split(':');
  createServer((req, res) => {
    if (req.method === 'OPTIONS') return res.writeHead(204, CORS).end();
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      try {
        const answer = await send({
          url: `http://${host}${req.url}`,
          method: req.method === 'POST' ? 'POST' : 'GET',
          headers: { Authorization: req.headers.authorization ?? '', 'Content-Type': req.headers['content-type'] ?? '' },
          body: Buffer.concat(parts).toString('utf8'),
          maxChars: Infinity,
          timeoutMs: 60_000,
        });
        res.writeHead(answer.status, { ...CORS, 'Content-Type': 'application/json' }).end(JSON.stringify(answer.json));
      } catch {
        res.writeHead(500, CORS).end();
      }
    });
  }).listen(Number(port), hostname, () => console.log(`fake Firebase at http://${host}`));
}

serve(hosts.auth);
serve(hosts.firestore);
console.log(`api key ${fake.apiKey}, project ${fake.projectId}`);
