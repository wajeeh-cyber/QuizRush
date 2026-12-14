# QuizRush

[Live app](https://quizrush-wajeeh.astute-elm-2237.chatgpt.site) · [Teacher signup](https://quizrush-wajeeh.astute-elm-2237.chatgpt.site/signup)

Students join by name and a six-digit code. Teachers control timed rounds, answer reveals, distribution charts, rankings and replay. Replaying a question replaces its points.

## Build
Use Node 22+, run `npm ci` and `node build.cjs`. Deploy dist/server/index.js as a Worker with a D1 binding named DB. Apply the SQL in drizzle before use. Configure .openai/hosting.json for your own Sites project or use your Worker deployment tooling. Serve over HTTPS.

## Classroom use
Up to 100 questions and 100 participants per room. Updates poll once per second. Correct answers earn 700–1000 points based on server receipt time. Student access stays in the current tab. Use nicknames. This is a classroom project, without email verification or password recovery. QR images use qrcodejs (MIT).
 No newline at end of file
