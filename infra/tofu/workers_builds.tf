# Builds API の URL は Worker の名前ではなく tag で引くので、一覧から tag を読む。
data "restful_resource" "worker" {
  id           = "/accounts/${var.cloudflare_account_id}/workers/scripts"
  selector     = "result.#(id==\"questmaker\")"
  output_attrs = ["id", "tag"]
}

locals {
  builds_path = "/accounts/${var.cloudflare_account_id}/builds/workers/${data.restful_resource.worker.output.tag}"
}

# デプロイとプレビューのコマンドだけを持つ。ビルドコマンド、ブランチ、環境変数などは持たない。
# 中身は package.json の deploy と deploy:preview に置き、ここは「その script を呼ぶ」だけにする。
# そうすると、コマンドを変えるのはコードの変更（PR）だけで済み、この設定はほぼ変わらない。
#
# Builds の設定は Worker を Git につないだ時点で既にあるので、作成も更新も PATCH にする
# （新しく作るものは無い）。state を失っても、次の apply が同じ値を PATCH するだけで害はない。
resource "restful_resource" "builds" {
  path          = local.builds_path
  read_path     = local.builds_path
  read_selector = "result"
  create_method = "PATCH"
  update_method = "PATCH"
  # 既にあるプレビューにも同じ設定を反映する。
  create_query = { patch_existing_previews = ["true"] }
  update_query = { patch_existing_previews = ["true"] }
  output_attrs = [
    "production_settings.deploy_command",
    "previews_base_config.deploy_command",
  ]

  body = {
    production_settings  = { deploy_command = "pnpm run deploy" }
    previews_base_config = { deploy_command = "pnpm run deploy:preview" }
  }

  lifecycle {
    # destroy は DELETE になり、Builds の設定ごと消える。
    prevent_destroy = true
  }
}
