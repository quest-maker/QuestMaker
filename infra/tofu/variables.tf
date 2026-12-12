variable "cloudflare_account_id" {
  description = "questmaker の Worker がある Cloudflare アカウントの ID。"
  type        = string
}

variable "cloudflare_api_token" {
  description = <<-EOT
    ユーザー所有の API token（My Profile > API Tokens で作る）。Builds API はアカウント所有の
    token を受け付けない。権限: Workers Builds Configuration Edit、Workers Scripts Read。
  EOT
  type        = string
  sensitive   = true
  ephemeral   = true
}
