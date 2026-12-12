// infra/workers-builds.json の Workers Builds の設定を、cf のログインで Cloudflare へ反映する。
// 使い方は infra/README.md。cf にはこの設定の plan が無いので、get と比べて差分を出してから edit する。
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** 想定内の失敗。スタックを出さずにメッセージだけを出して終わる。 */
class SyncError extends Error {}

/** cf の出力は、一覧なら result の配列、それ以外は envelope か result そのもの。どちらでも中身を返す。 */
export function unwrap(json) {
  return json && typeof json === "object" && "result" in json ? json.result : json;
}

/** 名前で検索した結果から、その名前の Worker の ID（tag）を選ぶ。部分一致も返ってくるので完全一致だけを見る。 */
export function pickTag(items, worker) {
  const matches = items.filter(
    (item) => item.script_name === worker && item.environment_is_default !== false,
  );
  if (matches.length !== 1) {
    throw new SyncError(`Worker "${worker}" がちょうど 1 つ見つからない（${matches.length} 件）`);
  }
  return matches[0].id;
}

/** 望む設定のうち、今の値と違う項目を { path, current, desired } で返す。望む設定に無い項目は見ない。 */
export function diff(current, desired, path = []) {
  return Object.entries(desired).flatMap(([key, want]) => {
    const have = current?.[key];
    if (want && typeof want === "object" && !Array.isArray(want)) {
      return diff(have, want, [...path, key]);
    }
    return JSON.stringify(have) === JSON.stringify(want)
      ? []
      : [{ path: [...path, key].join("."), current: have, desired: want }];
  });
}

function cf(args) {
  let out;
  try {
    out = execFileSync("cf", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    });
  } catch {
    // cf 自身のエラー（未ログインなど）は stderr にそのまま出ている。
    throw new SyncError(
      `cf ${args.slice(0, 3).join(" ")} が失敗した。上の cf のエラーを見る（未ログインなら cf auth login）。`,
    );
  }
  return unwrap(JSON.parse(out));
}

/** y か n をはっきり受け取るまで聞き直す。前のコマンドの途中で押した Enter が残っていても、それで決めない。 */
export async function confirm(question, ask) {
  for (;;) {
    const answer = (await ask(question)).trim().toLowerCase();
    if (answer === "y" || answer === "yes") return true;
    if (answer === "n" || answer === "no") return false;
    console.log("y か n を入れてください。");
  }
}

async function askTty(question) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await confirm(question, (q) => rl.question(q));
  } finally {
    rl.close();
  }
}

async function main(argv) {
  const check = argv.includes("--check");
  const yes = argv.includes("--yes");
  const { worker, settings } = JSON.parse(
    readFileSync(join(root, "infra/workers-builds.json"), "utf8"),
  );

  const tag = pickTag(cf(["workers", "scripts", "search", "--name", worker]), worker);
  const changes = diff(cf(["builds", "workers", "get", tag]), settings);
  if (changes.length === 0) {
    console.log("差分なし。Workers Builds の設定は infra/workers-builds.json と同じ。");
    return 0;
  }
  for (const c of changes) {
    console.log(`~ ${c.path}: ${JSON.stringify(c.current)} -> ${JSON.stringify(c.desired)}`);
  }
  if (check) return 1;
  if (!yes) {
    if (!process.stdin.isTTY) {
      console.error("端末でないので確認できず、反映しなかった。反映するなら --yes を付ける。");
      return 1;
    }
    if (!(await askTty("この差分を反映しますか？ [y/n] "))) {
      console.log("反映しなかった。");
      return 1;
    }
  }

  // 既存の Preview にも同じ設定を当てる（当てないと、今あるブランチの Preview は古いコマンドのまま）。
  cf([
    "builds",
    "workers",
    "edit",
    tag,
    "--patch-existing-previews",
    "true",
    "--body",
    JSON.stringify(settings),
  ]);
  const left = diff(cf(["builds", "workers", "get", tag]), settings);
  if (left.length > 0) {
    console.error(`反映後も違う項目がある: ${left.map((c) => c.path).join(", ")}`);
    return 1;
  }
  console.log("反映した。読み直して infra/workers-builds.json と同じことを確かめた。");
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof SyncError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
