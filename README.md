# Español

A Spanish (Spain) learning app for B1 and above. 200 lessons, 1,200 entries, spaced repetition, games, a word of the day and a daily crossword. It is a plain website: nothing to build or install.

## Put it on your iPhone

1. In the Files app, tap the zip file. A folder with 10 files appears.
2. In Safari, sign in to github.com and create a new **public** repository, for example `espanol`. (On a free account, GitHub Pages needs a public repository. Your progress is never uploaded.)
3. In the repository, choose **uploading an existing file** (or **Add file**, then **Upload files**). If you can't see it, open the page menu in Safari's address bar and choose **Request Desktop Website**.
4. Tap **choose your files**, open the folder, select all 10 files and confirm. Then tap **Commit changes**. Upload the files themselves, not the zip.
5. Go to **Settings**, then **Pages**. Under **Branch** choose `main` and `/ (root)`, then **Save**.
6. Wait a minute or two and open `https://YOUR-USERNAME.github.io/espanol/` in Safari.
7. Tap **Share**, then **Add to Home Screen**. Always open it from that icon: Safari and the icon keep separate progress.

After the first opening it also works offline.

## Your progress

Progress is stored on the phone only. Use **Settings > Save a backup** in the app from time to time. Deleting the icon can delete the progress.

## Changing the content

All lessons are in `data.js`. Each line is `["Spanish", "English", "example with *the gap*", "translation"]`. Keep the first field unchanged for words you have already learnt, because progress is linked to it.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `styles.css` | page and appearance |
| `app.js` | screens and games |
| `lib.js` | answer checking, scheduling, crossword builder |
| `data.js` | the lessons |
| `sw.js`, `manifest.json`, `icon-*.png` | home screen and offline use |
