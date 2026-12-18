#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# WARMTH RUN: THE LAST MILE — Temporary AWS Teardown Script (Dec 22, 2026)
# Account: 247673029886
# Region (Backend/S3): ap-south-1
# Region (ACM): us-east-1
#
# SAFETY: Strictly targets Warmth Run resources ONLY.
# Never modifies golixco / lolixco / lol.golixco.com infrastructure.
# Review before executing manually on December 22, 2026.
# ==============================================================================

ACCOUNT_ID="247673029886"
REGION="ap-south-1"
CF_DIST_ID="E25DUQUFO4QTHN"
OAC_ID="E1PW2RI1FCMPT"
ACM_CERT_ARN="arn:aws:acm:us-east-1:247673029886:certificate/90d49a9f-9072-4d8f-b5bb-8993bfa29eef"
SITE_BUCKET="warmthrun-site-247673029886-ap-south-1"
ARTIFACTS_BUCKET="warmthrun-artifacts-247673029886-ap-south-1"
STACK_NAME="warmth-run-backend"
BUDGET_NAME="WarmthRun-Project-Budget-25USD"

echo "1) Verifying AWS Account..."
CURRENT_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
if [[ "$CURRENT_ACCOUNT" != "$ACCOUNT_ID" ]]; then
  echo "ERROR: Expected account $ACCOUNT_ID, got $CURRENT_ACCOUNT. Aborting."
  exit 1
fi

echo "2) Deleting CloudFormation backend stack ($STACK_NAME in $REGION)..."
# Deletes: Lambda warmth-run-backend-api, Function URL, Permissions,
# DynamoDB table warmth-run-backend-data, IAM Role, LogGroup /aws/lambda/warmth-run-backend-api
aws cloudformation delete-stack --region "$REGION" --stack-name "$STACK_NAME"
aws cloudformation wait stack-delete-complete --region "$REGION" --stack-name "$STACK_NAME"
echo "   Backend stack deleted."

echo "3) Disabling and deleting CloudFront distribution ($CF_DIST_ID)..."
if aws cloudfront get-distribution --id "$CF_DIST_ID" >/dev/null 2>&1; then
  TMP_CFG=$(mktemp)
  aws cloudfront get-distribution-config --id "$CF_DIST_ID" > "$TMP_CFG"
  ETAG=$(node -e "const d=JSON.parse(require('fs').readFileSync('$TMP_CFG','utf8')); console.log(d.ETag)")
  ENABLED=$(node -e "const d=JSON.parse(require('fs').readFileSync('$TMP_CFG','utf8')); console.log(d.DistributionConfig.Enabled)")
  if [[ "$ENABLED" == "true" ]]; then
    node -e "const fs=require('fs'); const d=JSON.parse(fs.readFileSync('$TMP_CFG','utf8')); d.DistributionConfig.Enabled=false; fs.writeFileSync('$TMP_CFG.disabled', JSON.stringify(d.DistributionConfig));"
    aws cloudfront update-distribution --id "$CF_DIST_ID" --if-match "$ETAG" --distribution-config "file://$TMP_CFG.disabled" >/dev/null
    echo "   Waiting for CloudFront distribution to disable (can take a few minutes)..."
    aws cloudfront wait distribution-deployed --id "$CF_DIST_ID"
  fi
  DEL_ETAG=$(aws cloudfront get-distribution-config --id "$CF_DIST_ID" --query ETag --output text)
  aws cloudfront delete-distribution --id "$CF_DIST_ID" --if-match "$DEL_ETAG"
  rm -f "$TMP_CFG" "$TMP_CFG.disabled"
  echo "   CloudFront distribution deleted."
fi

echo "4) Deleting CloudFront Origin Access Control ($OAC_ID)..."
if OAC_ETAG=$(aws cloudfront get-origin-access-control --id "$OAC_ID" --query ETag --output text 2>/dev/null); then
  aws cloudfront delete-origin-access-control --id "$OAC_ID" --if-match "$OAC_ETAG"
  echo "   OAC deleted."
fi

echo "5) Deleting ACM certificate ($ACM_CERT_ARN in us-east-1)..."
aws acm delete-certificate --region us-east-1 --certificate-arn "$ACM_CERT_ARN" || true

echo "6) Emptying and deleting Warmth Run S3 buckets..."
for BUCKET in "$SITE_BUCKET" "$ARTIFACTS_BUCKET"; do
  if aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
    aws s3 rm "s3://$BUCKET" --recursive
    aws s3api delete-bucket --bucket "$BUCKET" --region "$REGION"
    echo "   Deleted bucket $BUCKET"
  fi
done

echo "7) Removing Warmth Run project budget alert ($BUDGET_NAME)..."
aws budgets delete-budget --account-id "$ACCOUNT_ID" --budget-name "$BUDGET_NAME" || true

echo "=== TEARDOWN COMPLETE ==="
echo "Reminder: Delete the Cloudflare DNS CNAME records for warmthrun.golixco.com and _354bd274498ea0352079f775bfb762fd.warmthrun."

