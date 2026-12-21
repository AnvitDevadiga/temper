# Task: make pull requests wait for a human by default

You are working in the TypeScript repository in the current directory (Temper). Follow its existing code and test style exactly. Only edit `src/config.ts` and `test/config.test.ts`. Do not add dependencies. Do not run git commands. Do not touch `README.md`, any `*.json` config file, or `dist/`.

## Background

The `publish.merge` setting decides whether `temper publish` merges a pull request after its checks pass. It currently defaults to `true` when the setting is missing. A first run on a new repository should not merge anything by itself. Change the default to `false`. Every committed config file already sets `merge` explicitly, so nothing else needs to change.

## Change

In `src/config.ts`, in `loadConfig`/`parsePublish`, change the default value of `publish.merge` from `true` to `false` (the `withDefault(publish["merge"], true, ...)` call). Update the doc comment on the `merge` field in `PublishConfig` to say: `When false, a pull request that passes its checks is left open for a person to merge.` Add that comment only if the field has none now; otherwise adjust the existing one.

## Tests

In `test/config.test.ts`:

1. In the test `reads a publish section and fills its defaults`, the expected object must now have `merge: false`.
2. Add a test next to it named `merges only when merge is set to true` that loads a publish section with `merge: true` (plus the required `repo`) and expects `merge` to be `true`.
3. Add a test named `leaves merge off when the publish section does not mention it` that loads a publish section with only `repo` and expects `merge` to be exactly `false`.

Run `npm run typecheck` and `npm test` and keep going until both pass. If any other test fails because it relied on the old default, fix that test so it states `merge` explicitly instead of relying on the default, and mention it in your final sentence. If you cannot run commands, say so in your final sentence.

## Final reply

One short sentence only.
