# NotebookCW

[![CI](https://github.com/walidchy/NotebookCW/actions/workflows/ci.yml/badge.svg)](https://github.com/walidchy/NotebookCW/actions/workflows/ci.yml)

Ask your PDFs, get a one-page briefing or take a quiz. Every statement names the page it comes from, and one click opens that page with the sentence marked.

![An answer about two PDFs. The page it cites is open beside it, with the supporting sentence highlighted](docs/screenshots/answer.webp)

[Live demo](https://walidchyboub.com/demos/notebookcw/) · [Run locally](#run-locally) · [How answers are checked](#how-answers-are-checked) · [Case study](https://walidchyboub.com/projects/notebookcw/)

## What it does

- **Questions.** Answers use only your PDFs. Hover over a page number to read the passage, or select it to open the page.
- **Briefing.** The main argument, the points to remember and the key terms on one page. Copy it, print it or download it as Markdown.
- **Quiz.** Five to twenty questions, marked out of 20. Each answer comes with its reason and its page.
- **Sources.** Up to eight PDFs, each with its own number and colour. Every citation repeats them.

| | |
| --- | --- |
| ![A briefing with key points and page numbers](docs/screenshots/briefing.webp) | ![A quiz result of 16 out of 20 beside the page that explains a wrong answer](docs/screenshots/result.webp) |
| ![A quiz question with four options](docs/screenshots/quiz.webp) | ![A comparison of two sources in the dark theme](docs/screenshots/compare.webp) |

![An answer, the reader, a briefing and a quiz on a phone](docs/screenshots/phone.webp)

The pictures show the sample notebook. Its two PDFs and its answers were written for this project.

## Try the sample notebook

The [live demo](https://walidchyboub.com/demos/notebookcw/) holds two PDFs with prepared answers. The same notebook is in the app, without an API key or a server: start the web app and select **Open the sample notebook**.

```sh
git clone https://github.com/walidchy/NotebookCW.git
cd NotebookCW/frontend
npm ci
npm start
```

Open <http://localhost:3000>. Node.js 22 or 24 is required.

## Run locally

To use your own PDFs, start the API in a second terminal.

```sh
cd NotebookCW/backend
npm ci
cp .env.example .env
npm start
```

Create a key at [console.groq.com](https://console.groq.com/keys), set `GROQ_API_KEY` in `backend/.env` and restart the API. Without a key, you can add and read PDFs but not ask about them. Check <http://127.0.0.1:5000/health> to see whether the key was found.

The default model is `openai/gpt-oss-20b`. Groq retires models from time to time: set `GROQ_MODEL` to change it. Other models answer in plain JSON mode, so their briefings and quizzes can need a second try.

A PDF can have up to 10 MB and must contain text. Scanned pages need text recognition first. Pictures come from the free [Subnp](https://subnp.com) service, which this project does not control.

## How answers are checked

1. The API reads each PDF page by page and numbers the pages.
2. For a question, it ranks the pages by the words they share with it and sends the best ones, up to 24,000 characters. A briefing and a quiz read an even selection from every source.
3. The model has to cite each fact as `[source:page]`. The API removes citations of pages that do not exist.
4. The app looks for the sentence on the cited page that comes closest to the statement and marks it. If no sentence is close, it says so.

This shows you where to look. It does not prove that an answer is right, so read the passage before you rely on it.

## Where study data lives

| What | Where | For how long |
| --- | --- | --- |
| PDF files | In your browser (IndexedDB) | Until you remove them or the notebook expires |
| Text of the PDFs | In the memory of the API | One hour without activity, or until it restarts |
| Questions, briefing, quiz | In the browser tab | Until the tab is closed |
| Pages chosen for a request | Sent to Groq | Not kept by default, with [some exceptions](https://console.groq.com/docs/your-data) |

The API gives each notebook a random ID, which the browser sends as `X-Notebook-ID`. Whoever has the ID can open the notebook, so keep it private. Only add documents that you may send to Groq.

## Deploy a private instance

Use a persistent Node.js service with HTTPS and a single instance, because notebooks live in memory. Run `npm run build` and then `npm start` from the repository root. Express serves the app and the API on one address. The health check path is `/health`.

Set these variables on the host:

- `GROQ_API_KEY`
- `NOTEBOOK_ORIGIN`, the exact HTTPS address, such as `https://notebook.example.com`
- `NOTEBOOK_ACCESS_PASSWORD`, a strong password. The user name is `notebook`.

Requests that change something must come from that address. For a public service, add accounts, usage limits and a shared session store first.

## Development

| Command | Folder | What it checks |
| --- | --- | --- |
| `npm test` | `backend` | Uploads, page ranking, citations, quiz checks and access, with a stand-in for Groq |
| `npm test` | `frontend` | The notebook, and every citation of the sample against its PDF |
| `npm run test:browser` | `frontend` | The whole app in Chromium on a desktop and a phone. Run `npx playwright install chromium` once. |
| `npm run lint` | `frontend` | Code style |
| `npm run build:demo` | `frontend` | Builds the public demo in `dist-demo`, with the sample notebook only |

`node tools/sample/print.mjs` prints the two sample PDFs again after a change to their pages in `tools/sample`.

The sample summarises published studies by Ebbinghaus, Roediger and Karpicke, Cepeda and others, which its pages list as references.

## Credits

[Mona Sans](https://github.com/github/mona-sans) and [Literata](https://github.com/googlefonts/literata) are used under the SIL Open Font License, icons come from [Lucide](https://lucide.dev), and pages are drawn with [PDF.js](https://mozilla.github.io/pdf.js/).
