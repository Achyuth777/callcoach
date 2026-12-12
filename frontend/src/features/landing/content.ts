/** One of the four interview types. The rubric lists the criteria of the backend's rubric, in its order. */
export interface Track {
  name: string
  summary: string
  question: string
  interviewer: string
  rubric: string[]
}

/** The questions are examples: the real ones depend on the role, the level and the answers. */
export const TRACKS: Track[] = [
  {
    name: 'Technical',
    summary: 'Concepts and problem-solving for your role, talked through out loud.',
    question: 'A query that was fast last month now takes four seconds. Where do you look first?',
    interviewer: 'Priya',
    rubric: ['Technical accuracy', 'Depth of understanding', 'Problem-solving approach', 'Communication of reasoning', 'Trade-off awareness'],
  },
  {
    name: 'System design',
    summary: 'One design problem, from unclear requirements to what happens when it fails.',
    question: 'Design a service that sends ten million reminders a day. What do you want to know first?',
    interviewer: 'Priya',
    rubric: ['Requirements clarification', 'High-level design', 'Data modelling', 'Scalability and reliability', 'Trade-off reasoning', 'Communication'],
  },
  {
    name: 'Behavioural',
    summary: 'Stories about ownership, conflict and failure, with the questions that test them.',
    question: 'Tell me about a decision you got wrong. How did you find out?',
    interviewer: 'Alex',
    rubric: ['Structure (STAR)', 'Specificity and ownership', 'Impact and results', 'Reflection and learning', 'Relevance to the question'],
  },
  {
    name: 'HR',
    summary: 'Motivation, your career so far, and the questions you ask back.',
    question: 'You’ve been in your current job for two years. Why move now, and why to us?',
    interviewer: 'Alex',
    rubric: ['Motivation and fit', 'Clarity and conciseness', 'Professionalism', 'Self-awareness', 'Quality of the candidate’s questions'],
  },
]

/** Overall scores of a made-up series of practice interviews, for the progress chart. */
export const TREND = [2.8, 3.2, 3.0, 3.6, 3.8, 4.2]

/** Must agree with the consent text (features/auth/consentText.ts). */
export const QUESTIONS = [
  {
    question: 'Which browsers can I use?',
    answer: 'Chrome or Edge on a computer, if you want to answer by voice. In Firefox and Safari you type your answers instead. Phones aren’t supported yet.',
  },
  {
    question: 'What happens to my audio?',
    answer: 'CallCoach never receives or stores it. Your browser turns your speech into text, and only the text reaches us. To do that, Chrome and Edge may send audio to Google’s or Microsoft’s speech service.',
  },
  {
    question: 'Where do my answers go?',
    answer: 'As text, to Google’s Gemini free tier, which runs the interview. Google may use that text to improve its products, so leave out anything confidential. You can delete an interview, or your whole account, at any time.',
  },
  {
    question: 'How are the quotes in my report checked?',
    answer: 'Each quote is compared word for word with what you said in that interview. A quote that isn’t in your transcript is removed before you see the report. The rest link to the answer they came from.',
  },
  {
    question: 'Which interviews can I practise?',
    answer: 'Technical, system design, behavioural and HR interviews for software roles, from junior to staff level. They last 10, 20, 30 or 45 minutes. English only for now.',
  },
  {
    question: 'Is it really free?',
    answer: 'Yes. There’s no paid plan and no card. CallCoach runs on free tiers, so there’s a limit on how many interviews you can do each day.',
  },
]
