[![QuizRush — Live classroom quizzes](docs/quizrush.svg)](https://quizrush-wajeeh.astute-elm-2237.chatgpt.site)

<p align="center">
  <a href="https://quizrush-wajeeh.astute-elm-2237.chatgpt.site"><strong>Join a quiz</strong></a> &nbsp; · &nbsp;
  <a href="https://quizrush-wajeeh.astute-elm-2237.chatgpt.site/signup"><strong>Create a teacher account</strong></a> &nbsp; · &nbsp;
  <a href="https://quizrush-wajeeh.astute-elm-2237.chatgpt.site/teacher"><strong>Teacher login</strong></a>
</p>

## A round of QuizRush

The teacher shares one link, QR code or six-digit code for the whole quiz. Students enter a nickname and keep the same tab open. Once everyone joins, the teacher starts the timer.

<p align="center">
  <img src="docs/question.png" width="48%" alt="Student view with a timed question about styling a web page">
  &nbsp;
  <img src="docs/distribution.png" width="48%" alt="Example results with ten votes for CSS, two for SQL and none for HTML or Python">
</p>

In this sample round, **10 of 12 students chose CSS**. Two chose SQL. The teacher can pause to explain the difference, show the leaderboard or replay the question. A replay replaces that question’s previous answers and points.

### How scoring works

A correct answer earns **700 points plus up to 300 for speed**. The server uses the time it receives the answer. Wrong answers and timeouts earn zero.

| Time taken on a 20-second question | Base | Speed bonus | Score |
|---|---:|---:|---:|
| 5 seconds | 700 | 225 | **925** |
| 10 seconds | 700 | 150 | **850** |
| 15 seconds | 700 | 75 | **775** |

## What happens after a click?

```mermaid
sequenceDiagram
    participant S as Student browser
    participant W as Cloudflare Worker
    participant D as Cloudflare D1
    participant T as Teacher dashboard
    S->>W: Submit option and round ID
    W->>D: Read quiz and revision
    D-->>W: Current round and answers
    W->>W: Check deadline and calculate points
    W->>D: Save answer if revision still matches
    W-->>S: Confirm submission
    T->>W: Request the answer chart
    W-->>T: Return counts for A, B, C and D
```

The browser polls the server every second. In manual mode, the teacher decides when students see the correct answer, chart or rankings. Automatic mode cycles through the chart and rankings before advancing.

| Layer | Implementation |
|---|---|
| Interface | [HTML, CSS and original illustrations](index.html) with [browser JavaScript](client.js) |
| Backend | [JavaScript Worker](server.mjs) handling sessions, quiz controls and scoring through `POST /api` |
| Storage | [Cloudflare D1 schema](schema.ts) with a SQLite table for JSON records and revision numbers |
| Hosting | [ChatGPT Sites](https://quizrush-wajeeh.astute-elm-2237.chatgpt.site) |

If two answers arrive together, the Worker checks the record’s revision before saving. When another request has already changed it, the Worker reloads the quiz and retries.

## Build and deploy

With Node.js 22 or later installed, run these commands from the project root.

```sh
npm ci
node build.cjs
```

1. Create a Cloudflare D1 database and apply the [SQL migration](drizzle/0000_absurd_gargoyle.sql).
2. Bind the database to the Worker as `DB`.
3. Deploy `dist/server/index.js` as an ES module Worker over HTTPS. For ChatGPT Sites, configure your own project in `.openai/hosting.json` before building.
4. Create a teacher account, save a quiz and open its join link in a second browser tab to test a round. Download the final results as a CSV from the teacher dashboard.

### Classroom limits

The app allows up to 100 questions and 100 participants per room. These are software limits. The live test used two student sessions. Use nicknames for classroom demos. Teacher accounts do not currently support email verification or password recovery.

QR codes use [QRCode.js](https://github.com/davidshimjs/qrcodejs) under the MIT license.
