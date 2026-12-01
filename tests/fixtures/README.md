`Code-stage1.gs` is the Apps Script server exactly as it was after stage 1 (commit `f7362d4`).
`tests/stage2.test.js` runs it on data migrated by the current server, to prove that rolling the server back is safe.
It is kept here so the tests run from the ZIP, without the Git history.
