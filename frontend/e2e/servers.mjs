// Starts the API with a stand-in for Groq, so that the browser tests need no key and no network.
import { spawn } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const briefing = {
  title: 'Recall and spacing', summary: 'Recall beats rereading after a week [1:2].',
  points: [{ title: 'After one week', text: 'The study-only group kept 40 percent [1:2].' }],
  terms: [{ term: 'Fluency', meaning: 'The ease of reading a familiar page [1:4].' }],
};
const questions = ['How much did the study-only group keep?', 'How much did the group with three tests keep?', 'How many students took part?'].map((question, index) => ({
  question, options: ['40 percent', '61 percent', '180', '250'], answer: ['40 percent', '61 percent', '180'][index], why: 'It is given with the results.', source: 1, page: 2,
}));

const groq = http.createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const { messages, response_format: format } = JSON.parse(body);
  const wanted = format?.json_schema?.name;
  const question = messages.at(-1).content.split('Question: ').at(-1);
  const content = wanted === 'briefing' ? JSON.stringify(briefing)
    : wanted === 'quiz' ? JSON.stringify({ questions })
      : /moon/i.test(question) ? 'The moon has forty craters of cheese [1:1].'
        : 'One week later, the study-only group kept 40 percent of the ideas [1:2] [9:9].';
  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ choices: [{ message: { content } }] }));
});

groq.listen(5011, '127.0.0.1', () => {
  const api = spawn(process.execPath, ['server.js'], {
    cwd: fileURLToPath(new URL('../../backend', import.meta.url)),
    env: { ...process.env, PORT: '5010', GROQ_API_KEY: 'test', GROQ_MODEL: '', GROQ_BASE_URL: 'http://127.0.0.1:5011' },
    stdio: 'inherit',
  });
  const stop = () => { api.kill(); groq.close(); process.exit(); };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  api.on('exit', stop);
});
