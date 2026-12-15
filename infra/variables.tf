variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "project" {
  type    = string
  default = "dukaan"
}

variable "environment" {
  type    = string
  default = "prod"

  validation {
    condition     = length("${var.project}-${var.environment}") <= 20
    error_message = "Project and environment together can have at most 20 characters, because AWS limits the length of names."
  }
}

variable "alert_email" {
  description = "Receives alarms and budget warnings."
  type        = string
}

variable "from_email" {
  description = "Sender of the emails to customers. AWS sends a confirmation link to this address."
  type        = string
}

variable "github_repository" {
  description = "Repository that may deploy, as owner/name."
  type        = string
  default     = "AnshGaur28/Dukaan"
}

variable "create_github_oidc_provider" {
  description = "Set this to false when the AWS account already has the GitHub OIDC provider, for example from another project."
  type        = bool
  default     = true
}

variable "domain_name" {
  description = "Own domain such as shop.example.com. Without it the shop gets a free cloudfront.net address."
  type        = string
  default     = null
}

variable "hosted_zone_id" {
  description = "Route 53 zone of the domain."
  type        = string
  default     = null

  validation {
    condition     = (var.hosted_zone_id == null) == (var.domain_name == null)
    error_message = "Set domain_name and hosted_zone_id together."
  }
}

variable "min_tasks" {
  description = "Copies of the API that always run. Use 2 for real traffic, or 0 to pause the shop."
  type        = number
  default     = 1
}

variable "max_tasks" {
  type    = number
  default = 4

  validation {
    condition     = var.max_tasks >= var.min_tasks
    error_message = "max_tasks cannot be lower than min_tasks."
  }
}

variable "enable_nat_gateway" {
  description = "Run the tasks in private subnets. Adds about 40 USD a month, and gives a fixed IP address for the MongoDB Atlas access list."
  type        = bool
  default     = false
}

variable "chat_url" {
  description = "Address of Baatein, such as https://chat.example.com, for the chat bubble. It also needs BAATEIN_KEY and BAATEIN_SECRET."
  type        = string
  default     = null
}

variable "monthly_budget_usd" {
  type    = number
  default = 50
}
