/* Integration tests need the local Supabase URL and keys, which live in
   .env.local. Next.js loads that file; a bare Jest process does not, and Node's
   process.loadEnvFile writes to a process object the test sandbox does not
   share. So the file is read directly into process.env here. */
import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"

const envPath = resolve(process.cwd(), ".env.local")

if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (!match) continue

    const [, key, raw] = match
    let value = raw
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (process.env[key] === undefined) process.env[key] = value
  }
}

export {};
