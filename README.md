# Wise Ear

A voice helper for elders in India who get suspicious phone calls. The person speaks what the caller said (Gujarati, Hindi or English). Wise Ear shows and speaks a clear warning: **HIGH RISK**, **BE CAREFUL** or **NO WARNING SIGNS**, and tells them to hang up and call **1930** (national cybercrime helpline).

Built for the Scaler x Wispr "India Runs on Voice" hackathon, track "Everyday access". Solo project.

## Run it

Needs Docker only.

```
docker compose up
```

Open http://localhost:8080 in **Chrome** and allow the microphone.

No build step, no npm install, no API keys, no extra setup.

## Environment variables and keys

None. Nothing needs to be set. (The page uses the browser's built-in speech recognition and speech synthesis.)

## How it works

1. Person presses the big button and says what the caller is telling them.
2. Browser speech recognition turns it into text (tries gu-IN, then hi-IN, then en-IN).
3. Wise Ear repeats back what it heard and asks "Is this right?"
4. A rule engine (`app/data/rules.json`) checks for scam signs: OTP/PIN requests, fake police or CBI threats, prizes, KYC or account-block links, remote apps, money transfers, a "family member" asking for money.
5. Result is shown as words and colour and also spoken. Unclear or medium results get two yes/no questions. A "no" to both never gives green.
6. If the caller says a family member is hurt or kidnapped, it says to stay calm, call the family member on their usual number, and shows a **Call 112** button.

Wise Ear says "looks like a scam", never "definitely a scam".

## When things go wrong

| Situation | What happens |
|---|---|
| 6 seconds of silence | Asks again, twice, then shows tap buttons (OTP / Money / Link) |
| Noisy or low-confidence speech | Shows tap buttons |
| Misheard words | Repeats back and asks for confirmation |
| Language not recognised | Tries Gujarati, then Hindi, then English |
| Mixed language ("KYC અપડેટ કરો") | Keywords work in all three scripts |
| Cannot tell | "I am not sure. Hang up and call 1930." |
| Microphone blocked, no internet, browser not supported | Plain text instructions with a Call 1930 button |

## Tests

```
node tests/test.js
```

Covers 11 scenarios: OTP request, fake police threat, prize message, suspicious KYC link, noisy speech, 6 seconds of silence, Hindi-only user, Gujarati-English mix, unclear situation, family member asking for money, and caller saying a family member is in danger. No packages needed (Node 18+).

## Files

- `app/index.html`, `app/css/styles.css`: single-screen UI (big mic button, large text, high contrast)
- `app/js/engine.js`: rule engine and error-handling logic (tested)
- `app/js/app.js`: screen logic, speech recognition and speech
- `app/js/strings.js`: all words in Gujarati, Hindi, English
- `app/data/rules.json`: scam keywords and rules
- `docker-compose.yml`: serves `app/` with nginx
- `tests/test.js`

## Honest limits

- Browser speech recognition for Gujarati may be weak, especially with strong accents. This is the biggest risk and has **not** been tested with real elderly users.
- Needs internet and Chrome (speech recognition runs in the browser's cloud service). Needs a smartphone or computer.
- Rule-based, not a trained model. It will miss new scam wording and can raise false alarms.
- Gujarati and Hindi texts should be checked by native speakers.
- No audio or text is stored by Wise Ear. (Chrome sends audio to its speech service to recognise it.)
- Wise Ear does not listen to the caller. Best used after hanging up, or on a second phone. Not tested during an active phone call (the microphone may be busy).
- Not a replacement for calling 1930 or the bank.

## Live demo (optional)

The same `app/` folder is deployed with GitHub Pages (see `.github/workflows/pages.yml`). The link is in the repo "About" box.
A GitHub Action (`.github/workflows/test.yml`) runs the tests and `docker compose up` on every push.
