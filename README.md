# NotebookCW

A workspace for studying PDFs in your browser. Upload sources, ask questions in chat, generate a briefing, or create a multiple-choice quiz. The image generator is also available from the sidebar.

## Run locally

Use Node.js with npm and a Groq API key. Install dependencies and start the API from the repository root.

```sh
cd backend
npm ci
```

Create `backend/.env` with `GROQ_API_KEY=your_key_here`, then run `npm start` in that directory. The API listens on port 5000.

In a second terminal, start the React app from the repository root.

```sh
cd frontend
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). The development server proxies API requests to port 5000. For a production build, serve the API on the same origin or set `REACT_APP_API_URL` to your API origin before running `npm run build`.

The first PDF upload creates a private notebook ID. Reloading the tab restores the source list while the server session is active. Chat messages, briefings, and quizzes live in the current page. Use a text-based PDF up to 10 MB, with up to eight sources in a notebook. Requests use at most 20,000 characters of source context.

The server holds sources in memory for one hour of inactivity and clears them on restart. Use a single server instance for this setup. For a multi-instance public deployment, use a shared session store and add access and usage controls. Submit only documents you can send to Groq. Image generation uses the Subnp API.

API clients receive a `notebookId` from `POST /upload`. Send it as `X-Notebook-ID` on subsequent uploads and on source listing, chat, briefing, and quiz requests. Keep the ID private because it grants access to that notebook.

## Deploy a private instance

Use a persistent Node.js 22 or 24 web service with HTTPS and a single instance. Set the build command to `npm run build` and the start command to `npm start` from the repository root. Express serves the React build and API on the same origin. Leave `REACT_APP_API_URL` unset. The health check path is `/health`.

Set `GROQ_API_KEY`, `NOTEBOOK_ORIGIN` (the exact HTTPS origin, such as `https://notebook.example.com`), and a strong unique `NOTEBOOK_ACCESS_PASSWORD` in the host's environment. The username is `notebook`. The host can set `PORT`. Direct API clients sending POST requests must include the configured origin in the `Origin` header. If you need localhost for a smoke test, use `http://127.0.0.1:5000` as the origin and a separate test password.

## Checks

Run `npm test` from `backend` to verify notebook isolation with synthetic PDFs. From `frontend`, run `npm test -- --watchAll=false` and `npm run build`.
