// API tests against the real Express app, with a temporary data folder and a
// fake Ollama server, so they run without the model.
const {useTempData, GOOD_BOX} = require('./helpers');
useTempData();

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

let base;
let server;
let fakeOllama;
const ollamaRequests = [];

test.before(async () => {
  fakeOllama = http.createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const request = JSON.parse(body || '{}');
      ollamaRequests.push(request);
      if (request.stream) {
        res.setHeader('Content-Type', 'application/x-ndjson');
        res.write(JSON.stringify({message: {content: 'Look at '}}) + '\n');
        res.end(JSON.stringify({message: {content: 'the root tip.'}, done: true}) + '\n');
      } else {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({message: {content: 'Look at the root tip.'}}));
      }
    });
  });
  await new Promise(resolve => fakeOllama.listen(0, resolve));
  process.env.OLLAMA_URL = `http://127.0.0.1:${fakeOllama.address().port}`;

  const app = require('../server/server');
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  fakeOllama.close();
});

const post = (path, body) => fetch(base + path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
const FORBIDDEN = ['localization', 'diagnosis', 'features', 'treatment', 'correct_answer', 'hint_type'];

async function finishedSession(extra = {}) {
  const {sessionId} = await (await post('/api/case-sessions', {caseId: 'xray_00001', ...extra})).json();
  await post(`/api/case-sessions/${sessionId}/region`, {selection: GOOD_BOX});
  await post(`/api/case-sessions/${sessionId}/answer`, {answer: 'Periapical Lesion'});
  return sessionId;
}

test('case and question APIs never include answers', async () => {
  const cases = await (await fetch(`${base}/api/cases`)).json();
  assert.equal(cases.length, 30);
  const one = await (await fetch(`${base}/api/cases/xray_00001`)).json();
  const questions = await (await fetch(`${base}/api/questions/xray_00001`)).json();
  for (const row of [...cases, one, ...questions]) {
    for (const field of FORBIDDEN) {
      assert.ok(!(field in row), `${field} was sent`);
    }
  }
});

test('case session API grades a full case', async () => {
  assert.equal((await post('/api/case-sessions', {})).status, 400);
  const {sessionId} = await (await post('/api/case-sessions', {caseId: 'xray_00001'})).json();
  const region = await (await post(`/api/case-sessions/${sessionId}/region`, {selection: GOOD_BOX})).json();
  assert.equal(region.correct, true);
  const answer = await (await post(`/api/case-sessions/${sessionId}/answer`, {answer: 'Periapical Lesion'})).json();
  assert.equal(answer.correctAnswer, 'Periapical Lesion');
  const state = await (await fetch(`${base}/api/case-sessions/${sessionId}`)).json();
  assert.equal(state.partTwo.complete, true);
  assert.equal((await fetch(`${base}/api/case-sessions/nope`)).status, 404);
});

test('chat API error codes', async () => {
  assert.equal((await post('/api/chat', {message: 'hi'})).status, 400);
  assert.equal((await post('/api/chat', {sessionId: 'nope', message: 'hi'})).status, 404);
  assert.equal((await post('/api/chat', {sessionId: 'x', message: 'a'.repeat(1001)})).status, 400);
  const {sessionId} = await (await post('/api/case-sessions', {caseId: 'xray_00001', testUnit: 2})).json();
  assert.equal((await post('/api/chat', {sessionId, message: 'hi', stream: true})).status, 403);
  const open = await (await post('/api/case-sessions', {caseId: 'xray_00001'})).json();
  assert.equal((await post('/api/chat/feedback', {sessionId: open.sessionId})).status, 409);
});

test('chat replies, with the diagnosis kept out before the case is finished', async () => {
  const {sessionId} = await (await post('/api/case-sessions', {caseId: 'xray_00001'})).json();
  const res = await post('/api/chat', {sessionId, message: 'What should I look for?'});
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data, {reply: 'Look at the root tip.', stage: 'locate'});
  const system = ollamaRequests.at(-1).messages[0].content;
  assert.ok(!system.includes('Diagnosis:'));
  assert.ok(system.includes('must not guess or name a lesion type'));
});

test('feedback streams as newline-delimited JSON', async () => {
  const sessionId = await finishedSession();
  const res = await post('/api/chat/feedback', {sessionId, stream: true});
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /ndjson/);
  const lines = (await res.text()).trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(lines.slice(0, 2), [{delta: 'Look at '}, {delta: 'the root tip.'}]);
  assert.deepEqual(lines.at(-1), {done: true, reply: 'Look at the root tip.', stage: 'complete'});
  assert.ok(ollamaRequests.at(-1).messages[0].content.includes('Diagnosis: Periapical Lesion'));
});

test('a stopped model only gives the chat an error', async () => {
  const saved = fakeOllama.listeners('request');
  fakeOllama.removeAllListeners('request');
  fakeOllama.on('request', (req, res) => { res.statusCode = 500; res.end('{"error":"boom"}'); });
  const sessionId = await finishedSession();
  const res = await post('/api/chat/feedback', {sessionId});
  assert.equal(res.status, 502);
  fakeOllama.removeAllListeners('request');
  saved.forEach(listener => fakeOllama.on('request', listener));
  // The rest of the app still works.
  assert.equal((await fetch(`${base}/api/cases`)).status, 200);
});
