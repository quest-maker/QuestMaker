# infra/tofu

Workers Builds の設定のうち、デプロイとプレビューのコマンドだけを OpenTofu で持つ。
コマンドの中身は `package.json` の `deploy` と `deploy:preview` にあり、Workers Builds はそれを呼ぶだけ。

## なぜ tofu か

Workers Builds の設定は `cloudflare.config.ts` にも wrangler の設定にも置けない
（[公式](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)）。
`cf builds workers update` でも変えられるが、命令で書き換えるだけで、今の値との差分を見られない。

## 変えるとき

1. `workers_builds.tf` を変えて PR を出す。
2. マージ後、`.envrc.sample` を `.envrc` にコピーして値を入れ、ここで次を実行する。

```sh
direnv allow && tofu init && tofu apply
```

state は git に入れない（`.gitignore` に理由）。手元に無いときの plan は「作成」と出るが、中身は今の値への PATCH。
