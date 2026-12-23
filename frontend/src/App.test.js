import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { rememberNotebook } from './api';
import { correctOption, gradeQuiz, readQuiz } from './quiz';

jest.mock('react-markdown', () => ({ __esModule: true, default: ({ children }) => children }));

const reply = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: async () => body });
const pdf = (name) => new File(['%PDF-1.4'], name, { type: 'application/pdf' });
const source = (fileName) => ({ id: fileName, fileName, pages: 3, opening: 'Opening line' });

beforeEach(() => {
  sessionStorage.clear();
  rememberNotebook('');
  global.fetch = jest.fn();
});

async function openWithSource() {
  global.fetch.mockReturnValueOnce(reply({ notebookId: 'n1', sources: [source('orbits.pdf')] }));
  render(<App />);
  fireEvent.change(screen.getByTestId('picker'), { target: { files: [pdf('orbits.pdf')] } });
  await screen.findByText('orbits');
  await screen.findByRole('button', { name: 'Add PDFs' });
}

test('an empty notebook asks for a PDF before a question can be written', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'NotebookCW' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add PDFs' })).toBeEnabled();
  expect(screen.getByLabelText('Question about your PDFs')).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Send question' })).toBeDisabled();
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Questions', 'Briefing', 'Quiz', 'Pictures']);
});

test('several PDFs upload one after another and a wrong file is named', async () => {
  global.fetch
    .mockReturnValueOnce(reply({ notebookId: 'n1', sources: [source('a.pdf')] }))
    .mockReturnValueOnce(reply({ notebookId: 'n1', sources: [source('a.pdf'), source('b.pdf')] }));
  render(<App />);
  fireEvent.change(screen.getByTestId('picker'), { target: { files: [pdf('a.pdf'), pdf('b.pdf'), pdf('notes.txt')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('notes.txt is not a PDF.');
  expect(screen.getByText('2 of 8')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(global.fetch.mock.calls[1][1].headers.get('X-Notebook-ID')).toBe('n1');
});

test('a question that fails returns to the writing line', async () => {
  await openWithSource();
  const field = screen.getByLabelText('Question about your PDFs');
  global.fetch.mockReturnValueOnce(reply({ error: 'AI is unavailable.' }, 503));
  await userEvent.type(field, 'What is a pass?{enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('AI is unavailable.');
  expect(field).toHaveValue('What is a pass?');

  global.fetch.mockReturnValueOnce(reply({ answer: 'The time above the horizon.' }));
  await userEvent.click(screen.getByRole('button', { name: 'Send question' }));
  expect(await screen.findByText('The time above the horizon.')).toBeInTheDocument();
  expect(field).toHaveValue('');
});

test('a quiz is marked out of 20 when it is handed in', async () => {
  await openWithSource();
  await userEvent.click(screen.getByRole('tab', { name: 'Quiz' }));
  global.fetch.mockReturnValueOnce(reply({ quiz: [
    { question: 'One?', options: ['Yes', 'No'], answer: 'Yes' },
    { question: 'Two?', options: ['Red', 'Blue'], answer: 'B' },
  ] }));
  await userEvent.click(screen.getByRole('button', { name: 'Make the quiz' }));
  const first = await screen.findByRole('group', { name: /One\?/ });
  await userEvent.click(within(first).getByRole('radio', { name: 'Yes' }));
  await userEvent.click(within(screen.getByRole('group', { name: /Two\?/ })).getByRole('radio', { name: 'Red' }));
  await userEvent.click(screen.getByRole('button', { name: 'Hand in' }));
  expect(screen.getByText('10/20')).toBeInTheDocument();
  expect(screen.getByRole('group', { name: /Two\?.*Wrong/ })).toBeDisabled();

  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.queryByText('10/20')).not.toBeInTheDocument();
  expect(screen.getByText('0 of 2 answered')).toBeInTheDocument();
});

test('an expired notebook lets its sources go', async () => {
  await openWithSource();
  await userEvent.click(screen.getByRole('tab', { name: 'Briefing' }));
  global.fetch.mockReturnValueOnce(reply({ error: 'This notebook has expired. Add a PDF to start again.' }, 410));
  await userEvent.click(screen.getByRole('button', { name: 'Write the briefing' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('expired');
  expect(screen.getByText('0 of 8')).toBeInTheDocument();
  expect(sessionStorage.getItem('notebookcw.activeNotebook')).toBeNull();
});

test('quiz answers are matched by text, letter or both, and never guessed', () => {
  const options = ['Paris', 'Rabat', 'Madrid'];
  expect(correctOption({ options, answer: ' rabat. ' })).toBe(1);
  expect(correctOption({ options, answer: 'C' })).toBe(2);
  expect(correctOption({ options, answer: 'B) Rabat' })).toBe(1);
  expect(correctOption({ options, answer: 'Tangier' })).toBe(-1);
  expect(correctOption({ options, answer: undefined })).toBe(-1);

  const questions = readQuiz([
    { question: 'Capital?', options: { A: 'Rabat', B: 'Fes' }, answer: 'A' },
    { question: 'Unknown?', options: ['x', 'y'], answer: 'z' },
    { question: 'No choice', options: [] },
    null,
  ]);
  expect(questions).toHaveLength(2);
  expect(gradeQuiz(questions, { 0: 0, 1: 0 })).toEqual({ right: 1, total: 1, unmarked: 1, grade: 20 });
});
