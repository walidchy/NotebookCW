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

The backend stores the active sources and chat history in memory in a shared session. Restarting it clears the session. Use a local instance with documents you can send to Groq. Image generation uses the Subnp API.

## Checks

From `frontend`, run `npm test -- --watchAll=false` and `npm run build`.
