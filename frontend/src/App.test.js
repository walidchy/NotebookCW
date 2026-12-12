import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('react-markdown', () => ({ __esModule: true, default: ({ children }) => children }));

test('shows the empty notebook and asks for a PDF before enabling chat', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'NotebookCW' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add PDF' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Send question' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Image generator' })).toBeEnabled();
});
