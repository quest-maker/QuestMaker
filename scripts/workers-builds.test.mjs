import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { confirm, diff, pickTag, unwrap } from "./workers-builds.mjs";

test("unwrap は envelope でも中身でも中身を返す", () => {
  assert.deepEqual(unwrap({ success: true, result: { a: 1 } }), { a: 1 });
  assert.deepEqual(unwrap({ a: 1 }), { a: 1 });
  assert.deepEqual(unwrap([{ id: "x" }]), [{ id: "x" }]);
});

test("pickTag は完全一致の 1 件だけを選ぶ", () => {
  const items = [
    { id: "t1", script_name: "questmaker" },
    { id: "t2", script_name: "questmaker-old" },
  ];
  assert.equal(pickTag(items, "questmaker"), "t1");
  assert.throws(() => pickTag(items, "nothing"));
  assert.throws(() => pickTag([...items, { id: "t3", script_name: "questmaker" }], "questmaker"));
});

test("diff は望む項目だけを比べる", () => {
  const desired = { production_settings: { deploy_command: "pnpm run deploy" } };
  const same = {
    production_settings: { deploy_command: "pnpm run deploy", build_command: "x" },
    other: 1,
  };
  assert.deepEqual(diff(same, desired), []);
  assert.deepEqual(
    diff({ production_settings: { deploy_command: "npx wrangler deploy" } }, desired),
    [
      {
        path: "production_settings.deploy_command",
        current: "npx wrangler deploy",
        desired: "pnpm run deploy",
      },
    ],
  );
  assert.deepEqual(diff({}, desired), [
    { path: "production_settings.deploy_command", current: undefined, desired: "pnpm run deploy" },
  ]);
});

test("workers-builds.json のコマンドは package.json の script を指す", () => {
  const config = JSON.parse(
    readFileSync(new URL("../infra/workers-builds.json", import.meta.url), "utf8"),
  );
  const { scripts } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  for (const section of Object.values(config.settings)) {
    const name = section.deploy_command.replace(/^pnpm run /, "");
    assert.ok(scripts[name], `package.json に ${name} が無い`);
  }
});

test("confirm は空の入力では決めず、y か n まで聞き直す", async () => {
  const answers = ["", "maybe", "Y"];
  assert.equal(await confirm("?", async () => answers.shift()), true);
  assert.deepEqual(answers, []);
  assert.equal(await confirm("?", async () => "no"), false);
});
