# Mars saga — daily videos for X / Telegram (instructions for any Claude account)

## Idea
Every day a short AI video (5–10 s, Kling AI) shows the ship's log entry of that day from the site
(`assets/journal.js`, window.QOGE_LOG, `ru`/`en` arrays, index = day − 1, day 1 = 2026-10-04, day 365 = liftoff).
Video and log tell one story: people who see the clip on X read the same scene on qoge.fun.
Tone = the site: "Breaking News", funny, self-ironic; Mars red, yellow and black, bold captions.

## Characters (keep identical in every clip)
- **QOGE** — the shiba inu doge (reference image: the "cool doge" photo the owner uses; also assets/logo.jpg).
  Always in a slightly too big white retro spacesuit with a glass helmet.
- **The Soviet robot → NAVI.** An old 1970s Soviet rover robot found inside an abandoned Soviet ship on Mars:
  boxy rusty body, six wheels like Lunokhod, one round lamp eye, small screen with green letters, bent antenna,
  "CCCP" and "7" painted on the side. In the log its brain becomes the navigation computer that names itself NAVI
  (day 78) and stays the dog's friend until liftoff. Once a good frame of the robot exists, upload it with the dog
  via "+" (Omni reference) in every clip.

## Canon tie-ins from the log (RU text in journal.js)
- 56 (2026-11-28): first night inside the hull → **published clip: dog finds the Soviet ship, opens the hatch**.
- 61: month 3 — navigation computer. 63: "Подключил старый мозг марсохода… сказал, что марсоход теперь я".
- 65: computer beeps, dog barks — learning languages. 67: taught it the word «дом».
- 78: the computer names itself NAVI. 80: NAVI memory patched with rover radio parts.
- 92: four rover struts become the landing legs ("Четыре ноги. Как у меня"). 113: legs named «Сидеть», «Лежать»…
- Later: 100, 124 (NAVI on re-entry heat), 129 (storm), 350 ("NAVI спросил, страшно ли мне"), 365 liftoff.
Date of day N = 2026-10-04 + (N − 1) days.

## Daily routine
1. Read the log entry of the day (RU + EN). Turn it into ONE scene with one joke.
2. Write the Kling prompt in English (Kling understands English best). Template:
   `Funny breaking-news style short film. The shiba inu dog from the reference image, wearing a slightly too big white
   astronaut spacesuit with a glass helmet, ... [scene] ... Comedic timing, vivid red Mars colors, handheld
   news-camera feel. Keep the dog's face exactly as in the reference image.`
   Optional for big events: `A bold yellow and black TV news banner slides in at the bottom: "BREAKING: ..."`.
   Use Latin "CCCP" (renders cleaner than Cyrillic). Settings: Video Generation · Kling 4.x · Omni reference ·
   720p · 5s (10s when the action needs it) · 16:9.
3. Post texts: EN for X and RU for Telegram (ALWAYS both). Do not write "episode/series". End with `$QOGE #Quai`
   (adding `$QUAI` makes X show a QUAI price card). Engagement trick that works: "What's inside? Wrong answers only 👇".
4. When the owner sends the clip, check frames (ffmpeg); if Kling misspelled captions, cover them:
   `drawbox` yellow 0xF2E600 over the banner rows + `drawtext` Inter Black (fontsize ~41 for 1280 px width) dark text;
   end card = black box + yellow "TO BE CONTINUED..." (fontsize ~96). Keep the Kling watermark. Re-encoding drops
   Kling's AI metadata, so X will not auto-label it; the post may add "🎬 AI-generated".

## Costs
5 s clip ≈ 50 Kling credits; free daily credits (if available) ≈ one clip a day with no retries. Options: cheapest
Kling plan, or alternate video days with image memes (Imgflip/Canva), or batch 2–3 clips on good days.
Google Flow (Veo, 50 free credits/day) works only where the Google account's country is supported (Türkiye yes,
Russia no; VPN does not help — change the account country via policies.google.com/country-association-form if the
owner really lives there).

## Offer pending
Weekly pack: prompts + EN/RU posts for the next 7 log days (starting day 57 = 2026-11-29; day 63 = robot wakes up).
