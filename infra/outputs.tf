output "url" {
  value = module.web.url
}

output "secret_name" {
  description = "Put the values of secrets.json here."
  value       = module.api.secret_name
}

output "nat_ip" {
  description = "Address to allow in MongoDB Atlas, when enable_nat_gateway is on."
  value       = module.network.nat_ip
}

output "github_variables" {
  description = "Add these as variables of the \"production\" environment in GitHub."
  value = {
    AWS_REGION                 = var.region
    AWS_DEPLOY_ROLE_ARN        = module.github_deploy.role_arn
    ECR_REPOSITORY             = module.api.repository_url
    ECS_CLUSTER                = module.api.cluster_name
    ECS_SERVICE                = module.api.service_name
    ECS_TASK_FAMILY            = module.api.task_family
    LOG_GROUP                  = module.api.log_group_name
    WEB_BUCKET                 = module.web.web_bucket
    CLOUDFRONT_DISTRIBUTION_ID = module.web.distribution_id
  }
}
