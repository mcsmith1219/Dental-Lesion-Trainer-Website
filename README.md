# IDentiFind

A prototype web application built for ECU's Dental School to help dental students practice identifying lesions in dental x-rays. Students are shown real-world x-ray images and work through a two-part exercise: first locating the lesion on the image, then identifying what type of lesion it is.

## Current status

This is an early-stage prototype with a working front end (HTML/CSS/JS) and an Express backend. Accounts, progress and skill mastery are stored in CSV files in `data/`, and a Bayesian Knowledge Tracing model estimates each student's mastery of each lesion type over time. Optional scripts can also load the CSV data into PostgreSQL, but the running app does not need a database.

## Project structure

```
Dental-Lesion-Trainer-Website/
├── server/
│   ├── server.js                 # Entry point: middleware, mounts the routers, starts listening
│   ├── config.js                 # Port, data file paths, unit -> lesion category map, AI model settings
│   ├── routes/                   # One Express router per API area (auth, users, cases, practice,
│   │                             #   tests, progress, skills, slideshow, chat)
│   ├── services/
│   │   ├── bkt.js                # Bayesian Knowledge Tracing model
│   │   ├── mastery.js            # Applies a BKT update to a student's stored mastery
│   │   ├── units.js              # Unit test status and the unit unlock rule
│   │   ├── case-selection.js     # Mastery-driven case pick for practice and tests
│   │   ├── case-sessions.js      # Case sessions: tries, server-side grading, event log, results
│   │   ├── grading.js            # Box overlap and answer grading
│   │   ├── tutor-policy.js       # What the AI tutor may see at each stage of a case
│   │   ├── tutor-context.js      # Builds the tutor's case, attempt and learner context
│   │   ├── image-overlay.js      # Draws the student's box and answer region onto the x-ray
│   │   ├── case-results.js       # Records a finished case (interaction row, mastery, unit test)
│   │   └── chat.js               # AI tutor replies from the local Ollama model
│   ├── store/                    # All reading/writing of the CSV files in data/ (csv.js = shared parser)
│   └── db/                       # Optional PostgreSQL scripts (not used by the running app)
│       ├── database.sql          # Table definitions
│       ├── init-db.js            # Creates the database and runs database.sql
│       ├── import-csv.js         # Loads the CSV files in data/ into the database
│       └── view-tables.js        # Prints the database tables to the console
├── public/
│   ├── index.html                # Home page (served at /)
│   ├── dashboard.html            # Cases, unit practice and unit tests, browsable by unit
│   ├── case.html                 # Training exercise (opened from the dashboard with ?caseId=...)
│   ├── tutorial.html             # Tutorial lessons
│   ├── resources.html            # Reference resources
│   ├── login.html                # Login page
│   ├── signup.html               # Sign-up page
│   ├── password-reset.html       # Password reset page
│   ├── css/                      # Each page loads base.css, then components.css if needed, then its own file
│   │   ├── base.css              # Reset, colours, top bar and nav, cards, buttons, page shells
│   │   ├── components.css        # X-ray marking boxes and the result pop-up
│   │   ├── auth.css              # login.html, signup.html, password-reset.html
│   │   ├── case.css              # case.html
│   │   ├── dashboard.css         # dashboard.html
│   │   ├── home.css              # index.html
│   │   ├── resources.css         # resources.html
│   │   └── tutorial.css          # tutorial.html
│   ├── js/
│   │   ├── shared/
│   │   │   ├── auth.js           # Login/sign-up/logout and top-bar login state
│   │   │   ├── progress.js       # Reads progress, skills and stats (results are saved by the server)
│   │   │   ├── result-popup.js   # Shared "You got it right / wrong" pop-up
│   │   │   └── tooltip.js        # "?" info tooltips on the login and sign-up forms
│   │   ├── case/                 # case.html, as plain scripts sharing globals; load order is set in case.html
│   │   │   ├── case-data.js      # Loads cases and questions from the API (no answers)
│   │   │   ├── case-session.js   # Starts a case session and sends boxes/answers to the server to grade
│   │   │   ├── case-state.js     # Shared page state and element lookups
│   │   │   ├── xray-tools.js     # Selection box and ruler
│   │   │   ├── markup.js         # Markup column: drawing tool, line color and ruler buttons
│   │   │   ├── zoom.js           # Enlarge/shrink the x-ray
│   │   │   ├── case-flow.js      # Part 1/Part 2, next case, practice and tests
│   │   │   ├── chat.js           # AI assistant chat panel (talks to /api/chat)
│   │   │   └── main.js           # Startup; must load last
│   │   ├── dashboard.js          # Dashboard case list, badges, practice, tests and mastery
│   │   ├── slideshow.js          # Home page slideshow
│   │   ├── tutorial-lesson.js    # Tutorial lessons and questions
│   │   ├── login.js              # Login form
│   │   ├── signup.js             # Sign-up form and password checks
│   │   └── password-reset.js     # Password reset form
│   └── images/
│       ├── train_0.png           # Old sample x-ray (no longer used)
│       ├── cases/                # The three teaching radiographs used by the units
│       ├── icons/                # UI icons (viewer tools, result pop-up, badges)
│       └── slide-show-images/    # Images for the home page slideshow
├── data/                         # CSV files the server reads and writes (see "Data files" below)
├── tools/
│   └── tiff-metadata/            # Python helpers for the TIFF x-rays in images/ (need `pip install tifffile`)
│       ├── read_tiff_metadata.py           # Prints the metadata tags of a chosen image
│       └── scan-for-stored-resolution.py   # Reports image sizes and any stored resolution
├── package.json
├── start-server.bat              # Starts the server on Windows
├── .env.example                  # Template for .env
├── .env                          # Local settings (not committed — see .gitignore)
└── .gitignore
```

## Features

- **Units** — three units, one per teaching radiograph: Unit 1 Carious Lesion (bitewing, `images/cases/bw-caries.png`), Unit 2 Periapical Lesion (`pa-periapical-caries.png`) and Unit 3 Periodontal Lesion (`pa-perio-caries.png`). Each unit has 10 cases that all use its radiograph, and every diagnosis question offers the three lesion types as answers. Until expert-annotated regions are available, every case uses the same placeholder answer region: a medium box in the middle of the image (`localization` in `data/cases.csv`)
- **Case-based training** — each case presents an x-ray image with a known lesion, difficulty level, and diagnosis
- **Region selection** — drag to draw a bounding box around the suspected lesion location, then check it against the correct region
- **Markup column** — beside the x-ray: Free Hand, Box and Circle, Ruler, Undo/Redo and six line colors (Red, Green, Blue, Cyan, Magenta, Yellow). Free Hand draws a freehand shape whose end joins back to its start, Box a rectangle and Circle an ellipse (dragged corner to corner, like the box), each in the selected line color and placed in percentages of the x-ray so it stays put at any zoom and in the enlarged view. Every mark stays on the x-ray, one per color: once a color has a mark its button is greyed out and the next free color is picked, and when all six are used no more marks can be drawn. Check grades the most recently drawn mark, using the box around it (for Free Hand and Circle, the smallest rectangle that fits the shape), and the result pop-up shows all the marks as drawn. Clear All removes every mark, frees all the colors and clears the ruler measurement, and the next case does the same. Undo and Redo (also Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z) step back and forward through every drawn mark, ruler point and Clear All, including which colors are used and which mark is the latest; a new action after an undo drops the redo steps. Grading can't be undone: once Part 1 is finished its marks are final and the history starts over (ruler use after that can still be undone), and each new case starts with an empty history
- **Diagnosis step** — after locating the lesion, choose the correct diagnosis from multiple-choice options
- **Ruler tool** — measure distances/sizes directly on the x-ray in millimetres, using each case's `mm_per_pixel` in `data/cases.csv` (readings match at any zoom; cases without a value fall back to pixels). The scale comes from the Aycan export's measurements (39.903 mm across the sensor), matched to each radiograph by the size of its sensor outline, so readings are close estimates rather than exact. With the ruler on, the first click after a finished measurement clears it (Undo brings it back) and the click after that starts a new one. Turning the ruler off keeps the measurement on screen so a box can be drawn next to it; Clear All or the next case removes it
- **Zoom** — the enlarge button in the x-ray's top-right corner opens it larger over a blurred page, with Check, Clear and Ruler buttons under the shrink button and the markup column beside it
- **Server-side grading** — opening a case starts a case session (`/api/case-sessions`). The server grades each box and answer, allows 3 tries per part, and only returns the answer region or correct answer once that part is finished; the browser never receives answers in advance. Every attempt is logged to `data/case-events.csv`, and when a signed-in student finishes a case the server records the result, updates mastery and saves any unit test result itself. Sessions are kept in memory, so a server restart means reloading the case
- **Result pop-up** — every graded answer (region, diagnosis, tutorial questions) is reported through a "You got it right! / You got it wrong" pop-up that shows the answer and a Continue button
- **Dashboard** — browse cases by unit; each case shows a check or cross for the student's most recent answer, and each unit shows the student's mastery
- **Unit practice** — picks a case from the unit at a difficulty matched to the student's current mastery, preferring cases they haven't done yet
- **Unit tests** — one question per unit; passing a unit's test unlocks the next unit for Practice All. Passed tests and mastered units get a crown badge
- **Practice All** — picks cases from every unlocked unit, favouring the lesion types the student is weakest at (requires login)
- **Bayesian Knowledge Tracing (BKT)** — after each diagnosis answer, the server updates a running mastery estimate (0–1) per student per lesion type. See [Bayesian Knowledge Tracing](#bayesian-knowledge-tracing) below
- **Tutorial** — five short lessons (Introduction, Tools, Practice, AI Assistance, Summary), each with a video and a question
- **Home slideshow** — cycles through every image in `public/images/slide-show-images/` in filename order (use `01-`, `02-`… prefixes to set the order); currently the three teaching radiographs, and falls back to `images/cases/bw-caries.png` if the folder is empty
- **AI tutor chat** — the tutor card stays hidden until the student finishes a case, then opens with feedback on their attempt (what they did well, where their box or answers went wrong, and a tip; `POST /api/chat/feedback`), and students can ask follow-up questions about the x-ray. Replies come from a local model (set to `qwen3.5:4b` through Ollama) that sees the x-ray and the case's hints. The chat works from the student's case session, and the server decides what the model may see from its own record of the case (`server/services/tutor-policy.js`): while locating, it won't say where the lesion is; while identifying, it can explain why answers already tried are wrong but never receives the diagnosis; once the case is finished it gets the diagnosis, features and treatment. The tutor is turned off during unit tests, and the chat resets for each new case
- **Tutor context** — each tutor request is built on the server from the case session (`server/services/tutor-context.js`): the lesion types to choose between, this attempt's boxes (with overlap and, once Part 1 is finished, where each box sat compared with the lesion) and answers, and the student's mastery and recurring mix-ups from earlier cases. The x-ray is sent with the student's latest box drawn in yellow and, once Part 1 is finished, the lesion's location in red. No names or emails are sent
- **Streaming replies** — tutor replies and feedback stream into the chat as the model writes them (newline-delimited JSON when the request sets `stream: true`), so text starts appearing in about a second. The server loads the model when it starts and keeps it loaded for 30 minutes after each request, and long conversations are condensed: the last 10 messages are sent as they are and older questions are summarized in one note. Set `OLLAMA_MODEL` to try a larger vision model if the hardware allows
- **Teaching notes** — the tutor grounds its explanations in `data/teaching-notes.json`, editable notes for each lesion type. While a case is in progress it gets the same short notes for every answer choice, so they don't point to the right one; once the case is finished it gets the diagnosis's full features, pitfalls and related Resources lecture. Edits take effect without restarting the server. The notes are a draft for faculty review
- **Tutor log** — every tutor reply and feedback message is logged to `data/tutor-log.jsonl` with the exact context the model was given (`server/store/tutor-log.js`, which also has a reader filtered by session, user or case). It supports research analysis, checking the tutor's advice, and a future instructor view. It stores pseudonymous user IDs only; research use needs an approved protocol and de-identified exports
- **Resources page** — supplementary reference material
- **Accounts** — sign up (with an instructor access code), log in and log out. The top-right nav shows "Login | Sign Up" when signed out, and the username and a "Sign Out" link when signed in

## WIP

- **Instructor dashboard** — for reviewing student progress, resetting attempts, and adding new lectures/cases
- **Tutorial videos** — lessons still use placeholder video IDs (`VIDEO_ID_...` in `public/js/tutorial-lesson.js`)
- **Password reset** — the form exists, but sending a reset email is not implemented
- **Security** — passwords are stored in plain text in `data/users.csv` and the sign-up access code is hard-coded in `public/js/signup.js`; both need replacing before real use

## Setup

### Prerequisites

- Node.js and npm — <https://nodejs.org/en/download/>
- Ollama, for the AI tutor chat — <https://ollama.com/download> (the rest of the site works without it)

### 1. Clone the repository

```bash
git clone https://github.com/mcsmith1219/Dental-Lesion-Trainer-Website.git
cd Dental-Lesion-Trainer-Website
```

### 2. Install dependencies

```bash
npm install
```

### 3. Download the AI model

```bash
ollama pull qwen3.5:4b
```

Ollama must be running while you use the chat (it starts automatically after installing on Windows). The model needs about 3.5 GB of disk space and runs best on a GPU with 6 GB or more of memory. The first reply after starting takes longer (around 20 seconds) while the model loads; later replies take a few seconds.

### 4. Start the server

```bash
npm start
```

On Windows you can also double-click `start-server.bat`. You should see:

```
Server running on http://localhost:3000
```

Then open <http://localhost:3000> in your browser. To use a different port, set `PORT` in `.env` (see below).

## Demo data

The CSV files in `data/` ship with demo data so the app works straight away:

| Username | Password | Role |
|---|---|---|
| `demo0` | `password` | admin |
| `demo1` | `password` | teacher |
| `demo2`–`demo5` | `password` | student |

- New accounts need the sign-up access code `accesscodedemo`
- `data/user_interactions.csv` contains 19 sample case submissions for `demo1`

These are demo values only. Replace them before any real use.

## Data files

| File | Contents | Written by the app? |
|---|---|---|
| `data/cases.csv` | Every case: lesion category, image, correct region, diagnosis, severity | No |
| `data/questions.csv` | Questions, answer choices and hints for each case | No |
| `data/users.csv` | User accounts | Yes, on sign-up |
| `data/user_interactions.csv` | One row per completed case submission | Yes |
| `data/bkt-mastery.csv` | Current mastery estimate per (student, lesion type) | Yes |
| `data/unit-tests.csv` | One row per unit test attempt | Yes |
| `data/teaching-notes.json` | Course notes per lesion type that the AI tutor bases its explanations on (summary, features, how to tell it apart, pitfalls, related lecture). Draft: faculty should review | No |
| `data/tutor-log.jsonl` | One JSON line per AI tutor exchange: session, pseudonymous user ID, case, stage, model, message, reply (or error), timing, and the exact context the model was given | Yes |
| `data/case-events.csv` | Every graded attempt in a case session: boxes (with overlap), answers, reveals and completed parts | Yes |

## Optional: PostgreSQL

The scripts in `server/db/` can copy the CSV data into a PostgreSQL database for analysis. The running app does not use them. You will need PostgreSQL running and reachable.

1. Copy the template and fill in your database credentials (`.env` is git-ignored — never commit real credentials):

   ```bash
   cp .env.example .env
   ```

   ```
   PGUSER=postgres
   PGPASSWORD=your_password_here
   PGHOST=localhost
   PGPORT=5432
   PGDATABASE=mydb
   ```

2. Create the database and tables from `server/db/database.sql`:

   ```bash
   npm run init-db
   ```

3. Load the CSV files into the tables:

   ```bash
   npm run import-data
   ```

4. Print the tables to check them:

   ```bash
   npm run view-tables
   ```
