import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const env = {
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
};

function run(cmd) {
  console.log(`[build-prep] Running: ${cmd}`);
  execSync(cmd, { stdio: "inherit", env });
}

run("npx prisma generate");

if (env.DATABASE_URL.startsWith("file:")) {
  run("npx prisma db push --skip-generate");
  run("npx tsx prisma/seed.ts");

  const src = path.join(process.cwd(), "prisma", "dev.db");
  const dst = path.join(process.cwd(), "prisma", "seed.db");
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
    const sizeKb = Math.round(fs.statSync(dst).size / 1024);
    console.log(`[build-prep] Snapshot ready: prisma/seed.db (${sizeKb} KB)`);
  }
} else {
  console.log("[build-prep] Non-SQLite DATABASE_URL detected; skipping local SQLite snapshot.");
}
