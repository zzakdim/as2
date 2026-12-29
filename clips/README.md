# Short clips for TikTok, Reels and Shorts

Vertical 1080x1920 clips filmed from the real games, frame by frame, with the games' own sound. The scenes are staged
(we place the creatures or pick the hand) but the rules, art and results are the game's. Videos are not kept in the repo.

    export NODE_PATH=$(npm root -g)                      # for playwright; ffmpeg must be installed
    (cd wrackline && npm ci && npm run build)            # Age of Crab
    (cd mahjong && npm ci && node scripts/build-www.mjs) # Mahjong Night
    node clips/crab.js out                               # all, or: node clips/crab.js out lobster tide
    node clips/mahjong.js out soon                       # "live" once Mahjong Night is on the App Store

`film.js` replaces the page's clock, so animation and sound stay in step however slow the machine is. It blocks all network
requests, so filming never counts in the statistics.
