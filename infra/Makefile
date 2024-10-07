include .env
export

.PHONY: status
status:
	aws sts get-caller-identity

.PHONY:
image-lahilo:
	./scripts/create-ecr-repository.sh \
		-i $(AWS_ACCOUNT_ID) \
		-r $(AWS_DEFAULT_REGION) \
		-n "lahilo-$(ENVIRONMENT)/app"

	$(eval IMAGE_URI=$(shell echo "$(AWS_ACCOUNT_ID).dkr.ecr.$(AWS_DEFAULT_REGION).amazonaws.com/lahilo-$(ENVIRONMENT)/app:latest"))

	@echo "Building 'Lahilo' image"
	( \
		cd .. \
		&& docker build . \
			-f server/Dockerfile \
			-t ${IMAGE_URI} \
		&& docker push ${IMAGE_URI} \
	)

.PHONY:
push-to-dockerhub:
	$(eval IMAGE_URI=$(shell echo "$(AWS_ACCOUNT_ID).dkr.ecr.$(AWS_DEFAULT_REGION).amazonaws.com/lahilo-$(ENVIRONMENT)/app:latest"))

	docker tag ${IMAGE_URI} aprovan/lahilo:latest
	echo ${DOCKERHUB_TOKEN} | docker login --username aprovan --password-stdin
	docker push aprovan/lahilo:latest

.PHONY: image
image: image-lahilo

.PHONY: server-lahilo
server-lahilo:
	@echo "Deploying 'Lahilo' stack"
	cdk bootstrap
	cdk synth
	cdk deploy \
		--outputs-file cdk.out/outputs.json \
		--require-approval never

	 $(eval USER_POOL_ID=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolId' \
	))

	$(eval USER_POOL_CLIENT_ID=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolClientId' \
	))

	$(eval STYLESHEET="$(shell cat ../client/cognito/style.css | tr '\t' ' ' | tr '\n' ' ')")

	aws cognito-idp set-ui-customization \
		--user-pool-id $(USER_POOL_ID) \
		--client-id $(USER_POOL_CLIENT_ID) \
		--css $(STYLESHEET) \
		--image-file "fileb://../client/public/logo-6x.png" > /dev/null

.PHONY: server
server: server-lahilo

.PHONY: client-lahilo
client-lahilo:
	$(eval REACT_APP_AWS_REGION=$(shell echo "$(AWS_DEFAULT_REGION)"))

	# UI/API
	$(eval REACT_APP_API_URL=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.ApiUrl' \
	))
	$(eval REACT_APP_PUBLIC_API_URL=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.PublicApiUrl' \
	))
	$(eval REACT_APP_UI_URL=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.WebUrl' \
	))

	# Cognito
	$(eval REACT_APP_USER_POOL_ID=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolId' \
	))
	$(eval REACT_APP_COGNITO_CLIENT_ID=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolClientId' \
	))
	$(eval REACT_APP_COGNITO_DOMAIN_NAME=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolDomainName' \
	))

	(cd ../client && npm run build)

	( \
		cd ../client \
		&& aws s3 sync \
			build/ \
			"s3://${ORG_ID}-lahilo-${ENVIRONMENT}-web-${AWS_DEFAULT_REGION}" \
			--delete \
	)

	aws cloudfront create-invalidation \
		--distribution-id ${CLOUDFRONT_ID} \
		--paths "/index.html" &> /dev/null

.PHONY: client
client: client-lahilo

.PHONY: install
install:
	@echo "Install libraries"
	pip install -r requirements.txt
	npm install -g aws-cdk

	@echo "Login to AWS"
	# aws configure

.PHONY: sync
sync:
	( \
		cd ../server/lahilo/data \
		&& ./scripts/sync-s3-documents.sh \
			-b "${ORG_ID}-lahilo-${ENVIRONMENT}-data-${AWS_DEFAULT_REGION}" \
			-f "documents" \
			-c ".CHECKPOINT" \
	)

	aws athena start-query-execution \
		--query-string "MSCK REPAIR TABLE documents" \
		--work-group "lahilo-production-db" \
		--query-execution-context Database=lahilo_${ENVIRONMENT},Catalog=AwsDataCatalog &> /dev/null

.PHONY: act
act:
	( \
		cd .. \
		&& act pull_request --secret-file infra/.env --var-file infra/.env \
	)

.env:
	echo "" > .env
