#!/bin/sh
# Everything that must pass before a push, side by side: types, lint, a build
# and the tests by group. Prints only what failed.
cd "$(dirname "$0")/.." || exit 1
out=$(mktemp -d)
run() { name=$1; shift; ("$@" >"$out/$name" 2>&1 || echo "$name" >>"$out/failed") & }
run types npx tsc -b
run worker-types npm run typecheck --workspace worker
run worker npm test --workspace worker
run lint npx oxlint --deny-warnings
run build npx vite build --logLevel error
run app npx vitest run src shared/cards shared/games/search.test.ts
run online npx vitest run shared/online
for game in shared/games/*/; do ls "$game" | grep -q test && run "$(basename "$game")" npx vitest run "$game"; done
wait
grep -h "Tests " "$out"/* 2>/dev/null
if [ -e "$out/failed" ]; then
  for name in $(cat "$out/failed"); do echo "FAILED: $name"; tail -40 "$out/$name"; done
  exit 1
fi
echo "All passed"
