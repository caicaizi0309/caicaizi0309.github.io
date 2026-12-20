# Leaves handwritten journal archive

The public `/leaves/` page is **read-only**. Entries are in `journal-data/index.json` and processed scans in `journal-images/`. The viewer contains **no upload, GitHub token, import, deletion, or browser OCR controls**.

Workflow: place photos in the local Desktop/1 folder; an authorized assistant reads and reviews the images, corrects perspective, crops to the paper, optimizes lighting, exports metadata-free WebP and transcribes entries. Multiple dated entries on one paper page should be split into separate JSON objects pointing to the same scan; a single entry spanning multiple photos lists both filenames.

Original photos stay on the owner's computer and are not committed. Never use the photo's file modification time as the journal date. Handwritten uncertain passages should be marked with `review` and verified against the original scan before being treated as a verbatim transcription. The `tasks` array describes historical tasks, not a live to-do list.

**Privacy:** This repository and deployed website are public. Journal scans and transcripts are accessible to anyone with the address and might remain in Git history even after deletion. Do not publish content that must remain private.