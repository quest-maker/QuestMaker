# infra

## Workers Builds の設定（`workers-builds.json`）

Workers Builds の設定のうち、ここに書いた項目だけを管理する。今はデプロイとプレビューのコマンドだけで、
中身は `package.json` の `deploy` と `deploy:preview` にあり、Workers Builds はそれを呼ぶだけ。

### 反映のしかた

`workers-builds.json` を変える PR をマージしたあと、`cf auth login` 済みの手元で次を実行する。
今の設定と比べて差分を出し、確認のあとに反映して、反映後の値を読み直して確かめる。

```sh
cd "$(git rev-parse --show-toplevel)" && git switch main && git pull && pnpm install && pnpm run builds:sync
```

差分だけを見るときは `pnpm run builds:sync --check`（差分があれば終了コード 1）。

### なぜ cf で、tofu ではないか

- Workers Builds の設定は `cloudflare.config.ts` にも wrangler の設定にも置けない（[公式](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)）。変えられるのはダッシュボード、cf、Builds API だけ。
- Builds API はユーザー所有の token しか受け付けず（アカウント所有は coming soon）、tofu の Cloudflare プロバイダには Builds のリソースがない（[terraform-provider-cloudflare #6924](https://github.com/cloudflare/terraform-provider-cloudflare/issues/6924)）。tofu で持つには、ユーザー所有の token を作って保存するしかない。
- `cf auth login` のログインには Builds の書き込み権限が入っているので、保存する token を増やさずに済む。

プロバイダが Builds のリソースに対応するか、アカウント所有の token が使えるようになったら、tofu に戻す。
