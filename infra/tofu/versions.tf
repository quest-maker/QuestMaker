# questmaker の Workers Builds の設定（デプロイとプレビューのコマンド）を持つ root。
# Workers Builds の設定は cloudflare.config.ts にも wrangler の設定にも置けず
# （https://developers.cloudflare.com/workers/ci-cd/builds/configuration/）、公式 provider にも
# resource が無いので、restful provider で Builds API を直接読み書きする。
# 前例: tktcorporation/discord-tts-bot の infra/tofu/worker_builds.tf。
terraform {
  # ephemeral な変数（token を state と plan に残さない）に 1.11 以降が要る。
  required_version = ">= 1.11"

  required_providers {
    restful = {
      source  = "magodo/restful"
      version = "0.25.2"
    }
  }
}

provider "restful" {
  base_url = "https://api.cloudflare.com/client/v4"
  security = {
    http = {
      token = {
        token  = var.cloudflare_api_token
        scheme = "Bearer"
      }
    }
  }
}
