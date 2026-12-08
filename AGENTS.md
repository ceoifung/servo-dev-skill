# servo-dev-skill

This repository is a portable agent skill. Follow `SKILL.md`.

Generate an extension only by writing an answers JSON file and running `node scripts/generate.mjs`, then `node scripts/verify.mjs`. Generation fetches the latest `main` of `ceoifung/servo_sdk` for the framers. Do not edit, commit, or push the local `servo_sdk` checkout. After verification and an explicit user request, run `node scripts/open-pr.mjs` to open a pull request against `ceoifung/servo_sdk`. Do not hand-write `extension.js` for the memory-table or command protocols.
