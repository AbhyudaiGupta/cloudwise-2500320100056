import { execSync } from 'node:child_process';

let localCommit = 'dev';
try {
  localCommit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();
} catch {
  localCommit = 'dev';
}

const gitCommit = (
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.GIT_COMMIT ||
  process.env.RENDER_GIT_COMMIT ||
  localCommit
).slice(0, 7);

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_APP_COMMIT: gitCommit,
  },
  reactStrictMode: true,
};

export default nextConfig;
