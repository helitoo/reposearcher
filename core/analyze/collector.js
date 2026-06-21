import { existsSync, mkdirSync, rmSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMP_DIR = join(__dirname, "../temp/temp-source-code");

export function getTempDir() {
  return TEMP_DIR;
}

export function cleanTemp() {
  if (existsSync(TEMP_DIR)) {
    rmSync(TEMP_DIR, { recursive: true, force: true });
  }
}

export async function collectSource(input, onProgress) {
  const isGithubUrl = /^https?:\/\/(www\.)?github\.com\/.+/.test(input);
  const isZip = /\.(zip|tar\.gz|tgz|tar\.bz2|tar)$/i.test(input);

  if (isGithubUrl) {
    return await cloneRepo(input, onProgress);
  } else if (isZip) {
    return await extractArchive(input, onProgress);
  } else if (existsSync(input)) {
    onProgress?.("Using local path: " + input);
    return input;
  } else {
    throw new Error(
      `Path not found: "${input}". Provide a GitHub URL, archive file, or local directory path.`,
    );
  }
}

async function cloneRepo(url, onProgress) {
  const { default: simpleGit } = await import("simple-git");
  const git = simpleGit();

  cleanTemp();
  mkdirSync(TEMP_DIR, { recursive: true });

  onProgress?.(`Cloning repository: ${url}`);
  await git.clone(url, TEMP_DIR, ["--depth=1"]);
  onProgress?.("Repository cloned successfully");
  return TEMP_DIR;
}

async function extractArchive(filePath, onProgress) {
  const path = await import("path");

  cleanTemp();
  mkdirSync(TEMP_DIR, { recursive: true });

  onProgress?.(`Extracting archive: ${filePath}`);

  if (filePath.endsWith(".zip")) {
    const AdmZip = (await import("adm-zip")).default;
    const zip = new AdmZip(filePath);
    zip.extractAllTo(TEMP_DIR, true);
  } else if (filePath.match(/\.tar(\.gz|\.bz2)?$|\.tgz$/)) {
    const { execSync } = await import("child_process");
    execSync(`tar -xf "${filePath}" -C "${TEMP_DIR}"`, { stdio: "pipe" });
  } else {
    throw new Error(
      "Unsupported archive format. Supported: .zip, .tar, .tar.gz, .tgz, .tar.bz2",
    );
  }

  onProgress?.("Archive extracted successfully");
  return TEMP_DIR;
}
