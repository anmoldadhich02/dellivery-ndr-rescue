#!/bin/bash
set -eu
target=.private/host
test -f "$target/.openai/hosting.json"
mkdir -p "$target/drizzle"
cp -R src scripts tests migrations "$target"
cp package*.json tsconfig.json index.html .gitignore .env.example "$target"
awk 'NR>1{print "--> statement-breakpoint"} {print}' migrations/0001.sql > "$target/drizzle/0001.sql"
