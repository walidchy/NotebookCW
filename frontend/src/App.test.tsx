import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { rememberNotebook } from './api';
import App from './App';

vi.mock('./pdf/document', async (original) => ({ ...(await original<object>()), drawCover: async () => '' }));

const fetchMock = vi.fn<typeof fetch>();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const pdf = (name: string) => new File(['%PDF-1.4'], name, { type: 'application/pdf' });
const source = (fileName: string) => ({ id: fileName, fileName, pages: 3, opening: 'Opening line' });
const reading = { sources: [{ id: 'orbits.pdf', fileName: 'orbits.pdf' }], read: { pages: 3, of: 3 } };
const added = (...names: string[]) => ({ notebookId: 'n1', added: names.at(-1), sources: names.map(source) });

beforeEach(() => {
  sessionStorage.clear();
  rememberNotebook('');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(cleanup);

const choose = (...files: File[]) => fireEvent.change(screen.getByTestId('picker'), { target: { files } });

async function openWithSource() {
  fetchMock.mockResolvedValueOnce(reply(added('orbits.pdf')));
  render(<App />);
  choose(pdf('orbits.pdf'));
  await screen.findByRole('button', { name: 'Read orbits, 3 pages' });
}

test('the first screen offers own PDFs or the sample notebook', async () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Ask your PDFs. Check every answer.' })).toBeInTheDocument();
  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Open the sample notebook' }));
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Questions', 'Briefing', 'Quiz', 'Pictures']);
  expect(screen.getByText('Sample notebook. Its answers were written in advance.')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Question about your PDFs'), 'What is the weather?{enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('answers only the questions below');
  expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/chat'), expect.anything());
});

test('several PDFs upload one after another and a wrong file is named', async () => {
  fetchMock.mockResolvedValueOnce(reply(added('a.pdf'))).mockResolvedValueOnce(reply(added('a.pdf', 'b.pdf')));
  render(<App />);
  choose(pdf('a.pdf'), pdf('b.pdf'), pdf('notes.txt'));
  expect(await screen.findByRole('alert')).toHaveTextContent('notes.txt is not a PDF.');
  expect(screen.getByText('2 of 8')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect((fetchMock.mock.calls[1][1]!.headers as Headers).get('X-Notebook-ID')).toBe('n1');
});

test('an answer shows its pages, and a follow-up sends what was said before', async () => {
  await openWithSource();
  const field = screen.getByLabelText('Question about your PDFs');
  fetchMock.mockResolvedValueOnce(reply({ answer: 'A pass is **short** [1:2].', ...reading }));
  await userEvent.type(field, 'What is a pass?{enter}');
  const answer = await screen.findByRole('article');
  expect(within(answer).getAllByRole('button', { name: 'Open orbits, page 2' })).toHaveLength(2);
  expect(within(answer).getByText('Read all 3 pages')).toBeInTheDocument();
  expect(field).toHaveValue('');

  fetchMock.mockResolvedValueOnce(reply({ answer: 'No page.', ...reading }));
  await userEvent.type(field, 'And then?{enter}');
  expect(await screen.findByText('This answer names no page. Check it in your sources.')).toBeInTheDocument();
  expect(JSON.parse(fetchMock.mock.lastCall![1]!.body as string)).toEqual({
    message: 'And then?', history: [{ question: 'What is a pass?', answer: 'A pass is **short** [1:2].' }],
  });
});

test('a question that fails returns to the field', async () => {
  await openWithSource();
  const field = screen.getByLabelText('Question about your PDFs');
  fetchMock.mockResolvedValueOnce(reply({ error: 'AI is unavailable.' }, 503));
  await userEvent.type(field, 'What is a pass?{enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('AI is unavailable.');
  expect(field).toHaveValue('What is a pass?');
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
});

test('a quiz is marked out of 20 and explains the wrong answer', async () => {
  await openWithSource();
  await userEvent.click(screen.getByRole('tab', { name: 'Quiz' }));
  fetchMock.mockResolvedValueOnce(reply({ ...reading, quiz: [
    { question: 'One?', options: ['Yes', 'No'], correct: 0, why: '' },
    { question: 'Two?', options: ['Red', 'Blue'], correct: 1, why: 'Blue is named there.', source: 1, page: 3 },
  ] }));
  await userEvent.click(screen.getByRole('button', { name: 'Start the quiz' }));
  await userEvent.click(within(await screen.findByRole('group', { name: 'One?' })).getByRole('radio', { name: 'Yes' }));
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.keyboard('a');
  expect(within(screen.getByRole('group', { name: 'Two?' })).getByRole('radio', { name: 'Red' })).toBeChecked();
  await userEvent.click(screen.getByRole('button', { name: 'Hand in' }));

  expect(screen.getByLabelText('Your result: 10 out of 20')).toHaveTextContent('1 right out of 2.');
  const wrong = screen.getByRole('heading', { name: 'Two?' }).closest('li')!;
  expect(wrong).toHaveTextContent('Your answerRedRight answerBlueBlue is named there.');
  expect(within(wrong).getByRole('button', { name: 'Open orbits, page 3' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
});

test('a briefing says when its sources have changed', async () => {
  await openWithSource();
  await userEvent.click(screen.getByRole('tab', { name: 'Briefing' }));
  const briefing = { title: 'Orbits in short', summary: 'They are fast [1:1].', points: [{ title: 'Speed', text: 'Very high [1:1].' }], terms: [] };
  fetchMock.mockResolvedValueOnce(reply({ briefing, ...reading }));
  await userEvent.click(screen.getByRole('button', { name: 'Write the briefing' }));
  expect(await screen.findByRole('heading', { name: 'Orbits in short' })).toBeInTheDocument();
  fetchMock.mockResolvedValueOnce(reply(added('orbits.pdf', 'b.pdf')));
  choose(pdf('b.pdf'));
  expect(await screen.findByText('Your sources changed after this briefing was written.')).toBeInTheDocument();
});

test('an expired notebook lets its sources and answers go', async () => {
  await openWithSource();
  await userEvent.click(screen.getByRole('tab', { name: 'Briefing' }));
  fetchMock.mockResolvedValueOnce(reply({ error: 'This notebook has expired. Add a PDF to start again.' }, 410));
  await userEvent.click(screen.getByRole('button', { name: 'Write the briefing' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('expired');
  await waitFor(() => expect(screen.getByRole('button', { name: /Add PDFs/ })).toBeInTheDocument());
  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  expect(sessionStorage.getItem('notebookcw.activeNotebook')).toBeNull();
});
