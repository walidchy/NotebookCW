import { demo } from '../demo';
import { FileText, Image, ListChecks, MessageCircleQuestionMark } from 'lucide-react';

const all = [
  { id: 'questions', label: 'Questions', Icon: MessageCircleQuestionMark },
  { id: 'briefing', label: 'Briefing', Icon: FileText },
  { id: 'quiz', label: 'Quiz', Icon: ListChecks },
  { id: 'pictures', label: 'Pictures', Icon: Image },
] as const;

export type SectionId = (typeof all)[number]['id'];

// Pictures need the API, which the demo does not have.
export const sections = all.filter(({ id }) => !demo || id !== 'pictures');
