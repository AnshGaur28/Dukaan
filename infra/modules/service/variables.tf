variable "name" { type = string }
variable "vpc_id" { type = string }
variable "lb_subnet_ids" { type = list(string) }
variable "task_subnet_ids" { type = list(string) }
variable "assign_public_ip" { type = bool }

variable "container_port" { type = number }

variable "health_check_path" {
  type    = string
  default = "/readyz"
}

variable "cpu" {
  type    = number
  default = 256
}

variable "memory" {
  type    = number
  default = 512
}

variable "min_tasks" { type = number }
variable "max_tasks" { type = number }

variable "use_spot" {
  description = "Run the tasks above the first one on Fargate Spot, which is about 70% cheaper but can be stopped with two minutes notice."
  type        = bool
  default     = true
}

variable "sticky_sessions" {
  description = "Send a client to the same task each time. Socket.IO needs this while it uses long polling."
  type        = bool
  default     = false
}

variable "environment" {
  type    = map(string)
  default = {}
}

variable "secret_keys" {
  description = "Names of the keys in the secret that become environment variables."
  type        = set(string)
}

variable "task_policy_json" {
  description = "What the application itself may do in AWS."
  type        = string
}

variable "scheduled_command" {
  description = "Command to run regularly with the application image. Null for none."
  type        = list(string)
  default     = null
}

variable "schedule" {
  type    = string
  default = "rate(5 minutes)"
}

variable "log_retention_days" {
  type    = number
  default = 14
}
