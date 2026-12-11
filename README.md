# User Profile Card Generator

A form-based web app where user input (Name, Bio, Skills, Social Links) is
processed on a Node.js/Express server, which generates a dynamic HTML
profile card (with an auto-generated initials avatar) and stores every
submission in a JSON "database".

## Features
- **HTML form** for Name, Bio, Skills (comma-separated), and 4 social links
  (GitHub, LinkedIn, Twitter/X, Portfolio).
- **Server-side processing**: input validation, skill-list parsing,
  URL normalization, HTML-escaping (XSS-safe).
- **Dynamic avatar**: an SVG initials avatar is generated server-side with a
  deterministic gradient color per name — no external image service needed.
- **Dynamic HTML card rendering**: the server builds and returns the card
  markup, which the frontend injects live — no page reload.
- **Storage**: every profile is saved to `data/profiles.json` with a unique
  id and timestamp, and listed in a gallery on the homepage.
- **Shareable permalink**: `/card/:id` renders a standalone server-rendered
  page for a single profile card.

## Project structure
```
profile-card-generator/
├── server.js          # Express server: routes, validation, avatar + card rendering
├── package.json
├── data/
│   └── profiles.json  # JSON "database" of saved profiles
└── public/
    ├── index.html      # form + live preview + gallery
    └── style.css
```

## API
| Method | Route              | Description                              |
|--------|--------------------|-------------------------------------------|
| POST   | /api/profiles      | Create a profile from form data           |
| GET    | /api/profiles      | List all saved profiles                   |
| GET    | /api/profiles/:id  | Get one profile (JSON + rendered HTML)    |
| DELETE | /api/profiles/:id  | Delete a profile                          |
| GET    | /card/:id          | Standalone rendered card page             |

## Run locally
```bash
npm install
npm start
# open http://localhost:3000
```

## Deploy (Render / Vercel / Railway example: Render)
1. Push this folder to a GitHub repo.
2. On Render: New → Web Service → connect the repo.
3. Build command: `npm install`
4. Start command: `npm start`
5. Once deployed, submit the GitHub repo link + the live Render URL.

> Note: on most free hosts the filesystem is ephemeral, so `profiles.json`
> resets on redeploy/restart — fine for a demo/assignment. For persistence
> across restarts, swap `readProfiles`/`writeProfiles` in `server.js` for a
> real database (e.g. MongoDB Atlas free tier).
