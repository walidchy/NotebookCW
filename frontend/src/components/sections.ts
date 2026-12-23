import { FileText, Image, ListChecks, MessageCircleQuestionMark } from 'lucide-react';

export const sections = [
  { id: 'questions', label: 'Questions', Icon: MessageCircleQuestionMark },
  { id: 'briefing', label: 'Briefing', Icon: FileText },
  { id: 'quiz', label: 'Quiz', Icon: ListChecks },
  { id: 'pictures', label: 'Pictures', Icon: Image },
] as const;

export type SectionId = (typeof sections)[number]['id'];
