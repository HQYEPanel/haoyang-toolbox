// 生成 Tauri updater 的 latest.json 与发布用更新包（Desktop Build 在 tag 触发时上传到 GitHub Release）。
// 环境变量：TAG（如 v0.50.0）、VERSION（去掉前导 v 的版本号，可省略由 TAG 推导）、GITHUB_REPOSITORY。
import fs from "node:fs";
import path from "node:path";

const rawTag = process.env.TAG ?? "";
const rawVersion = process.env.VERSION || rawTag;
const version = rawVersion.replace(/^v/, "");
const tag = rawTag || `v${version}`;
const repo = process.env.GITHUB_REPOSITORY || "HQYEPanel/haoyang-toolbox";
const nsisDir = path.resolve("apps/desktop/src-tauri/target/release/bundle/nsis");
const outDir = path.resolve("updater-dist");

if (!version || !/^\d+\.\d+\.\d+/.test(version)) {
  console.error(`invalid VERSION/TAG: ${JSON.stringify({ TAG: rawTag, VERSION: rawVersion })}`);
  process.exit(1);
}
if (!fs.existsSync(nsisDir)) {
  console.error(`NSIS output directory not found: ${nsisDir}`);
  process.exit(1);
}

const candidates = fs.readdirSync(nsisDir).filter((name) => name.endsWith("-setup.exe"));
const exeName = candidates.find((name) => name.includes("_x64-")) ?? candidates[0];
if (!exeName) {
  console.error(`NSIS installer not found in ${nsisDir}`);
  process.exit(1);
}
const sigPath = path.join(nsisDir, `${exeName}.sig`);
if (!fs.existsSync(sigPath)) {
  console.error(`Updater signature not found: ${sigPath}`);
  process.exit(1);
}
const signature = fs.readFileSync(sigPath, "utf8").trim();
if (!signature) {
  console.error(`Updater signature is empty: ${sigPath}`);
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const assetName = `haoyang-toolbox_${version}_x64-setup.exe`;
fs.copyFileSync(path.join(nsisDir, exeName), path.join(outDir, assetName));
fs.copyFileSync(sigPath, path.join(outDir, `${assetName}.sig`));

const manifest = {
  version,
  notes: `Haoyang Toolbox v${version}`,
  pub_date: new Date().toISOString(),
  platforms: {
    "windows-x86_64": {
      signature,
      url: `https://github.com/${repo}/releases/download/${tag}/${assetName}`,
    },
  },
};
fs.writeFileSync(path.join(outDir, "latest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`updater manifest written for ${version} -> ${outDir} (${assetName})`);
