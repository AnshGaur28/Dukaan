# Checks the plan without an AWS account: terraform test

mock_provider "aws" {
  mock_data "aws_availability_zones" {
    defaults = { names = ["ap-south-1a", "ap-south-1b", "ap-south-1c"] }
  }
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
  mock_data "aws_region" {
    defaults = { region = "ap-south-1" }
  }
}

variables {
  alert_email = "alerts@example.com"
  from_email  = "shop@example.com"
}

run "default_setup" {
  command = plan

  assert {
    condition     = output.nat_ip == null
    error_message = "There should be no NAT gateway by default, it costs money all the time."
  }
}

run "api_is_private" {
  command = plan

  module {
    source = "./modules/service"
  }

  variables {
    name              = "test"
    vpc_id            = "vpc-1"
    lb_subnet_ids     = ["subnet-1", "subnet-2"]
    task_subnet_ids   = ["subnet-3", "subnet-4"]
    assign_public_ip  = true
    container_port    = 5454
    min_tasks         = 1
    max_tasks         = 4
    secret_keys       = ["JWT_SECRET"]
    task_policy_json  = "{}"
    scheduled_command = ["node", "scripts/expireOrders.js"]
  }

  assert {
    condition     = aws_lb.this.internal
    error_message = "The load balancer must not have a public address."
  }
  assert {
    condition     = aws_vpc_security_group_ingress_rule.lb_from_cloudfront.cidr_ipv4 == null
    error_message = "Only CloudFront may reach the load balancer."
  }
  assert {
    condition     = aws_vpc_security_group_ingress_rule.tasks_from_lb.cidr_ipv4 == null
    error_message = "Only the load balancer may reach the tasks."
  }
  assert {
    condition     = aws_ecs_service.this.deployment_circuit_breaker[0].rollback
    error_message = "A broken version must be rolled back."
  }
}

run "paused_shop_runs_no_jobs" {
  command = plan

  module {
    source = "./modules/service"
  }

  variables {
    name              = "test"
    vpc_id            = "vpc-1"
    lb_subnet_ids     = ["subnet-1", "subnet-2"]
    task_subnet_ids   = ["subnet-3", "subnet-4"]
    assign_public_ip  = true
    container_port    = 5454
    min_tasks         = 0
    max_tasks         = 4
    secret_keys       = ["JWT_SECRET"]
    task_policy_json  = "{}"
    scheduled_command = ["node", "scripts/expireOrders.js"]
  }

  assert {
    condition     = aws_scheduler_schedule.this[0].state == "DISABLED"
    error_message = "A paused shop must not start tasks."
  }
}

run "personal_answers_are_not_cached" {
  command = plan

  module {
    source = "./modules/web"
  }

  variables {
    name             = "test"
    lb_arn           = "arn:aws:elasticloadbalancing:ap-south-1:123456789012:loadbalancer/app/test/1"
    lb_dns_name      = "internal-test.ap-south-1.elb.amazonaws.com"
    api_paths        = ["/api/*"]
    cached_api_paths = ["/api/v1/products"]
    chat_url         = "https://chat.example.com"
  }

  assert {
    condition = one([
      for behavior in aws_cloudfront_distribution.this.ordered_cache_behavior : behavior.cache_policy_id
      if behavior.path_pattern == "/api/*"
    ]) == data.aws_cloudfront_cache_policy.disabled.id
    error_message = "CloudFront must not cache the API in general."
  }
  assert {
    condition = strcontains(
      aws_cloudfront_response_headers_policy.this.security_headers_config[0].content_security_policy[0].content_security_policy,
      "script-src 'self' https://chat.example.com;"
    )
    error_message = "The chat bubble has to be allowed by the content security policy."
  }
  assert {
    condition     = alltrue([for block in aws_s3_bucket_public_access_block.this : block.block_public_policy && block.restrict_public_buckets])
    error_message = "The buckets must stay private."
  }
}

run "own_domain" {
  command = plan

  variables {
    domain_name    = "shop.example.com"
    hosted_zone_id = "Z123"
  }

  assert {
    condition     = output.url == "https://shop.example.com"
    error_message = "The shop should use the domain."
  }
}

run "domain_needs_a_zone" {
  command = plan

  variables {
    domain_name = "shop.example.com"
  }

  expect_failures = [var.hosted_zone_id]
}
