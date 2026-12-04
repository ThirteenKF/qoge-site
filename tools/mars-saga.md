# Mars saga — daily videos for X / Telegram (instructions for any Claude account)

## Idea
Every day a short AI video (5–10 s, Kling AI) shows the ship's log entry of that day from the site
(`assets/journal.js`, window.QOGE_LOG, `ru`/`en` arrays, index = day − 1, day 1 = 2026-10-04, day 365 = liftoff).
Video and log tell one story: people who see the clip on X read the same scene on qoge.fun.
Tone = the site: "Breaking News", funny, self-ironic; Mars red, yellow and black, bold captions.

## Characters (keep identical in every clip) — reference images in tools/saga/
Upload the matching reference image(s) via "+" (Omni reference) in every clip where the character is visible
(not in POV shots of the dog). Paste the matching description below into the prompt as well.

- **QOGE the dog** — `tools/saga/ref-dog.png`. A small shiba inu with cream-and-tan fur, white muzzle and chest,
  fluffy curled tail sticking out of the suit; a slightly too big white puffy retro spacesuit with a silver neck ring,
  a small grey rectangular patch on the side, a small chest control box with red and black buttons, white boots,
  and a round clear glass bubble helmet.
- **The robot Elektron-1 (Электрон-1)** — `tools/saga/ref-robot.png` (full body) and `tools/saga/ref-robot-head.png` (head).
  Purely mechanical humanoid, NO human facial features: a smooth elongated weathered-steel dome head with two round
  camera-like glass lenses on the front (only one of them lights up red) and a small round disc on the side;
  open skeletal chest frame with two rusty shoulder plates and a tangle of colorful old wires inside, a visible
  segmented metal spine, a curved pelvis plate, cylindrical segmented steel arms and legs with round joints,
  five-fingered mechanical hands; worn silver-grey steel with rust on the edges. Small riveted nameplate on the upper
  arm (engraved "CCCP" + serial number). Never a big "CCCP"/star on the chest, never big numbers.

## Workflow that keeps the characters identical: sheet → keyframe image → video (USE THIS)
**Clean master sheets (2026-11-30, use these first):** `tools/saga/robot-clean.png` (front / side / back + head,
grey studio background) and `tools/saga/dog-clean.png` (front + side, helmet on in both, grey background). Made in
Kling Image from the old frame sheets; the grey background stops Kling from copying the Mars desert or the dark ship
into every scene. The robot sheet has a bit less rust than part 2 — add "more brown rust on the edges" in scene prompts.
Old frame sheets (robot-sheet.png, dog-sheet.png) stay as a backup.
Text alone never gives the same robot twice: Kling redraws the characters on every generation. Since 2026-11-29:
1. **Character sheets (done once):** `tools/saga/robot-sheet.png` (robot from part 2: full body, torso, head) and
   `tools/saga/dog-sheet.png` (dog from part 1: side, front, close-up). They are real frames from the published
   videos, cut and put side by side (not generated) — they are the master references.
2. **Every clip, step A — keyframe image:** Kling → Image generation, attach BOTH sheets (dog first, robot second),
   paste the scene prompt with the DOG/ROBOT blocks below, 16:9, 4 variants. The owner picks the variant where both
   characters match the sheets (Claude can compare details). Images are cheap: iterate here, not on video.
3. **Step B — animate:** Kling → Image to Video, the approved keyframe as the FIRST frame + a short motion prompt.
   Kling then moves the characters that are already in the picture instead of redrawing them.
Part 3 (dog drags the robot on a steel sheet across Mars, 2026-11-29) was made this way and the owner approved it:
"Теперь хорошо". Small drift left there: the robot head was rounder and the lit lens sat mid-head.

Part 3 keyframe prompt (for reference): "The dog from the first reference image and the robot from the second
reference image, both exactly as in the references. Wide cinematic shot on the red sand of Mars, rocky horizon, dusty
orange sky, low sun. The small shiba inu dog in the white puffy retro spacesuit with the round transparent glass
bubble helmet walks forward toward the camera, leaning into the pull. The dog wears a simple sled-dog chest harness
over the suit, around its chest and front legs, not around the neck. From the back of the harness a thick old rope
runs to the front edge of a flat, rusty, bent sheet of steel lying on the sand behind the dog. On the steel sheet the
broken robot lies on its back: [ROBOT short]. One lens of the robot glows faint red, the other is dark. Drag marks in
the sand behind the sheet, footprints of the dog. Realistic, cinematic, highly detailed, no text."

Published so far: part 1 (dog finds the Soviet ship, opens the hatch), part 2 (POV inside the ship: broken robot in a
chair, one lens lights up red), part 3 (dog drags the robot on a steel sheet). Next by plan: the dog brings the robot
to a "lab" and starts repairing it (→ log days 61–80, Elektron-1).

## Paste-in character blocks (copy word for word into EVERY prompt where the character appears)
Part 3 (2026-11-29) showed the drift when the description is short: the robot became bulky, dark and armored with a
closed chest and two red eyes, and the rope went to the dog's back instead of a chest harness. Use these blocks:

DOG: "QOGE, the small shiba inu dog from the first reference image, exactly as in the reference: cream-and-tan fur,
white muzzle and white chest, small pointed ears, dark eyes, a fluffy curled tail sticking out of the back of the suit;
a slightly too big white puffy retro spacesuit, a silver metal neck ring, a large round fully transparent glass bubble
helmet sitting on the neck ring, a small grey rectangular patch on the side of the suit, a small chest control box with
two rows of small red and black buttons, white boots on all four paws; no backpack, no antenna, no visor tint."

ROBOT: "the broken robot from the second reference image, exactly as in the reference: a thin, light, skeletal
humanoid robot, not bulky and not armored; worn light silver-grey steel with brown rust on the edges, not dark, not
black; a smooth elongated egg-shaped dome head with no face, no mouth, no antenna on top; two small round camera-like
glass lenses side by side on the lower front of the head and one flat round disc on the side of the head; a thin neck
of two metal rods; an OPEN skeletal chest: two curved rusty shoulder plates and a thin collar bar with a dense tangle of
thin red, blue, white and yellow wires visible inside, no chest armor; a visible segmented metal spine; a small curved
pelvis plate; thin cylindrical segmented arms and legs with round ball joints; five-fingered mechanical hands; a small
riveted nameplate on the upper arm. Only ONE lens glows red, the other lens stays dark."

Also add at the end of every prompt: "Keep both characters exactly as in the reference images in every frame."
Upload in this order: 1) tools/saga/ref-dog.png 2) tools/saga/ref-robot.png 3) tools/saga/ref-robot-head.png.
If Kling offers saved characters (Elements / Subject library), create "QOGE" and "Elektron-1" there from these images once
and pick them every time — most stable option.

## Canon tie-ins from the log (RU text in journal.js)
- 56 (2026-11-28): first night inside the hull → **published clip: dog finds the Soviet ship, opens the hatch**.
- 61: month 3 — navigation computer. 63: "Подключил старый мозг марсохода… сказал, что марсоход теперь я".
- 65: computer beeps, dog barks — learning languages. 67: taught it the word «дом».
- 78: the computer names itself Elektron-1. 80: Elektron-1 memory patched with rover radio parts.
- 92: four rover struts become the landing legs ("Четыре ноги. Как у меня"). 113: legs named «Сидеть», «Лежать»…
- Later: 100, 124 (Elektron-1 on re-entry heat), 129 (storm), 350 ("Elektron-1 спросил, страшно ли мне"), 365 liftoff.
Date of day N = 2026-10-04 + (N − 1) days.

## Locations (canon) — describe EVERY location in full detail, never just "a workshop"
Owner's rule (2026-11-30): "сразу продумывай такие детали". A one-word place gives a generic Earth room (a plain
"workshop" came out as an ordinary Earth garage). Always paste the full location block.
- **The dog's home = an abandoned human colony on Mars** (the owner's canon: an American-style colony, think the big
  space agency + the rocket company, left in a hurry when something went wrong; the reason is a future mystery).
  NEVER write real brand names (NASA, SpaceX) in prompts: generators refuse or draw broken logos; write "abandoned
  human colony on Mars, no logos".
- COLONY WORKSHOP block: "inside a closed cylindrical habitat module of an abandoned human colony on Mars, like the
  inside of a space station: curved walls and ceiling with metal ribs, white padded quilted insulation panels, rivets,
  bundles of colored cables and silver life-support pipes along the curve, a round hatch with a hand wheel, one small
  round porthole glowing with dim red-orange Mars light, empty colonist spacesuits hanging on the wall, oxygen tanks
  strapped to the wall, dark monitors, a folded robotic arm, a dusty 3D printer, tool racks, LED strips half dead and
  one flickering, a red emergency light; thin red Mars dust everywhere; abandoned, quiet, high-tech but dusty; no
  logos, no flags, no readable text." Negative: "garage, wooden shelves, plain flat ceiling tiles, earth workshop,
  brick, outdoors, desert, sky, horizon".
- SOVIET SHIP (where the robot was found): see the Soviet realism line below.
- MARS SURFACE: red sand, rocky horizon, dusty orange sky, low sun.
- Indoors scenes: start the prompt with "INDOORS" and add "Take ONLY the dog from the reference image, NOT the
  background" — dog-sheet.png is three frames on Mars sand, so Kling copies the desert unless told not to
  (part 4, 2026-11-30: a video run without an approved start frame ended up outdoors).

## Prompt checklist (owner: «учитывай все мелочи»)
- Before writing a prompt list: place (full location block), light, camera angle, each character's pose and props,
  what must NOT appear (negative prompt), timeline. The owner wants it right with ONE try — credits are limited
  (660 per month ≈ 4 videos of 10 s in 1080p; 720p is cheaper; daily free credits expire at night).
- Always: image first (cheap) → owner sends it → Claude checks details → only then the video in START FRAME mode
  (not Omni reference, which redraws the scene).
- Dog's chest box: two rows of small red and black buttons (as on dog-clean.png). Do not ask for an exact count:
  Kling always draws two rows, and the published clips have a row of red/black squares too.
- Soviet realism: cabins like real Soyuz/Vostok — dark green floor, pale yellow walls, green fabric seats, simple panels
  with many round indicators and few toggle switches, small ENGRAVED light Cyrillic labels, the "Globus" navigation
  instrument; symbols small (plaques, pennants, sleeve patches), never giant logos.
- The dog BREATHES LIKE A DOG: write "soft rapid dog panting" / "quiet nervous dog whimper", never just "heavy
  breathing" (Kling makes it human). If the audio is wrong, replace it (part 2 got a synthesized track: panting
  bursts, low cabin drone, electric hum + click when the eye lights).
- POV shots: no reference image upload (it puts the dog in frame); helmet lamp instead of a paw holding a flashlight.
- Robot: "no human facial features, no face, no mouth"; add "no large logos, no big letters, no numbers on the body".
- No text in the prompt unless needed; captions are added afterwards with ffmpeg.
- NEVER add a "To be continued" end card or text (owner's rule, 2026-11-29) — not in prompts, not in edits.
- One clear action per few seconds; give the timeline explicitly; end on the hook frame.
- Settings with the paid plan: 1080p, 10s, 1 variant (150 credits) — or 720p to save credits.

## Episode log
- Part 1 (published): dog finds the Soviet ship, opens the hatch.
- Part 2 (published 29 Nov): POV inside the ship, broken robot, one lens lights up red.
- Part 3 (published 30 Nov): dog drags the robot on a steel sheet across Mars (made with the sheet → keyframe flow).
- Part 4 (in work, 30 Nov): one 10-s clip in the colony workshop, robot POV: the dog plugs in the last cable →
  spark → vision upside down (flip done in post) → dog tilts head → taps the lens, image flips upright → licks its
  helmet glass. In post: red tint, glitches, Soviet-style HUD captions ЗАГРУЗКА… / СИСТЕМА АКТИВНА / ОБЪЕКТ: СОБАКА /
  УГРОЗА: 0% / МИЛОТА: 100% (EN version for X), synthesized sounds.
- Ideas for later scenes in the workshop: mixer-whisk hand, manual read upside down + wrench knock, sausage after
  scanning, legs doing the splits, shower then oil drop, robot scared of its reflection, workout copycat,
  antenna catching a Soviet march; storm; "ДОМ?"; the robot names itself Elektron-1 (log day 78).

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
   Keep the Kling watermark. No "To be continued" cards. Re-encoding drops
   Kling's AI metadata, so X will not auto-label it; the post may add "🎬 AI-generated".

## Costs
5 s clip ≈ 50 Kling credits; free daily credits (if available) ≈ one clip a day with no retries. Options: cheapest
Kling plan, or alternate video days with image memes (Imgflip/Canva), or batch 2–3 clips on good days.
Google Flow (Veo, 50 free credits/day) works only where the Google account's country is supported (Türkiye yes,
Russia no; VPN does not help — change the account country via policies.google.com/country-association-form if the
owner really lives there).

## Offer pending
Weekly pack: prompts + EN/RU posts for the next 7 log days (starting day 57 = 2026-11-29; day 63 = robot wakes up).
