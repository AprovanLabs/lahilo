#!/bin/bash

while getopts "r:i:n:" opt; do
  case "$opt" in
    r)
      region=$OPTARG
      ;;
    i)
      account_id=$OPTARG
      ;;
    n)
      repository=$OPTARG
  esac
done

region=${region:-$(aws configure get region)}
account_id=${account_id:-$(aws sts get-caller-identity --query Account --output text)}

[ -z $region ] && echo "Missing AWS region"
[ -z $account_id ] && echo "Missing AWS account ID"
[ -z $repository ] && echo "Missing repository name"

ecr_url=${account_id}.dkr.ecr.${region}.amazonaws.com

echo "Authenticating with ECR: ${ecr_url}"

docker logout
aws ecr get-login-password --region $region \
  | docker login --username AWS --password-stdin $ecr_url

# Create repository if it doesn't exist
aws ecr create-repository --repository-name $repository || true

policy=$(jq -cn '{
  "rules": [
    {
      "rulePriority": 1,
      "description": "Remove Untagged Images",
      "selection": {
        "tagStatus": "untagged",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 1
      },
      "action": {
        "type": "expire"
      }
    }
  ]
}')

(aws ecr put-lifecycle-policy --repository-name $repository \
--lifecycle-policy-text "$policy" | /dev/null) || true
