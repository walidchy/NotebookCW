# NotebookCW

A study notebook for your PDFs, drawn as a French-ruled school exercise book. Add your lessons, write questions about them, get a one-page briefing or take a quiz that is corrected in red and marked out of 20. A fourth section makes illustrations for your notes.

## Inside the notebook

Name the notebook on its label, then add PDFs with the button or drop them on the page. Each source shows its page count and opening words and can be removed. Your questions are written in ink and the answers are printed below them.

![A handwritten question with a printed answer](docs/screenshots/question.webp)

Hand in a quiz to see the red marks. Answers are matched to an option by text or letter. A question whose answer matches no option is left out of the grade.

![A corrected quiz with a grade of 16 out of 20](docs/screenshots/quiz.webp)

The answer and quiz in these pictures are sample text. Generating your own needs the configured service.

## Run locally

Use Git, Node.js 22 or 24 and npm. You can upload PDFs and check notebook isolation without an API key.

From a new terminal:

```sh
git clone https://github.com/walidchy/NotebookCW.git
cd NotebookCW/backend
npm ci
npm start
```

Check [API health](http://127.0.0.1:5000/health). To enable chat, briefings and quizzes, copy [the template](backend/.env.example) to `backend/.env`, set `GROQ_API_KEY` and restart the API. Keep this key on the server.

In a second terminal, start the React app from the repository root.

```sh
cd frontend
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). The development server proxies API requests to port 5000. For a production build, serve the API on the same origin using the private deployment instructions below.

The first PDF upload creates a private notebook ID. Reloading the tab restores the source list and the notebook's name while the server session is active. Questions, briefings, quizzes and pictures live in the current page. Use a text-based PDF up to 10 MB, with up to eight sources in a notebook. Requests use at most 20,000 characters of source context.

The server holds sources in memory for one hour of inactivity and clears them on restart. Use a single server instance for this setup. For a multi-instance public deployment, use a shared session store and add access and usage controls. Submit only documents you can send to Groq. Image generation uses the Subnp API.

API clients receive a `notebookId` from `POST /upload`. Send it as `X-Notebook-ID` on subsequent uploads and on source listing, removal (`DELETE /sources/:id`), chat, briefing, and quiz requests. Keep the ID private because it grants access to that notebook.

## Where study data lives

The browser keeps a notebook identifier in session storage. The API stores the current sources in memory and expires idle notebooks after an hour. Restarting the process clears that memory. Keep your original PDFs. Only use documents you can share with the configured inference provider when requesting generated content.

[Question composer](https://walidchyboub.com/projects/notebookcw/#screen/2)

## Deploy a private instance

Use a persistent Node.js 22 or 24 web service with HTTPS and a single instance. Set the build command to `npm run build` and the start command to `npm start` from the repository root. Express serves the React build and API on the same origin. Leave `REACT_APP_API_URL` unset. The health check path is `/health`.

Set `GROQ_API_KEY`, `NOTEBOOK_ORIGIN` (the exact HTTPS origin, such as `https://notebook.example.com`), and a strong unique `NOTEBOOK_ACCESS_PASSWORD` in the host's environment. The username is `notebook`. The host can set `PORT`. Direct API clients sending POST requests must include the configured origin in the `Origin` header. If you need localhost for a smoke test, use `http://127.0.0.1:5000` as the origin and a separate test password.

## Checks

Run `npm test` from `backend` to verify notebook isolation, accented file names and source removal with synthetic PDFs. From `frontend`, run `npm test -- --watchAll=false` and `npm run build`.

## Typefaces

[Playwrite France Moderne](https://github.com/TypeTogether/Playwrite) and [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) are served with the app under the SIL Open Font License.
