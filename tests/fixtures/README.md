# Studio draft browser QA

Run `node tests/studio-qa.mjs mount`, start `npm run dev`, and visit `http://localhost:3000/__studio_qa` at 1440px and 390px. Use a fresh browser profile each time. The fixture automatically exercises real controlled block inputs, draft recovery, undo/redo, ID-preserving movement through the operation pipeline, local persistence and export. Reports contain only generated test data and go to `/tmp/basetree-studio-qa-{width}.json`.

Run `node tests/studio-qa.mjs verify` to assert both reports, and `node tests/studio-qa.mjs clean` **before** a production build or commit. Mount/clean refuse to overwrite unrelated routes. Both temporary routes also reject production use.

Inspect desktop/mobile screenshots and console output separately. The fixture does not test a real wallet, pointer/touch dragging, chain publication or a live authorized model turn. Those require the corresponding phase's integration tests and an owner's explicit wallet confirmation; never use a user's private key in a test.
