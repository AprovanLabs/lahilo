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
	$(eval REACT_APP_SC_CLIENT_ID=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolClientId' \
	))
	$(eval REACT_APP_SC_DOMAIN_NAME=$(shell \
		cat cdk.out/outputs.json \
		| jq -r 'to_entries[0].value.UserPoolDomainName' \
	))

	(cd ../client && npm run build)

	( \
		cd ../client \
		&& aws s3 sync \
			build/ \
			"s3://aprovan-lahilo-${ENVIRONMENT}-web-${AWS_DEFAULT_REGION}" \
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
	@echo "Copying 'Lahilo' data"
	( \
		cd ../server/lahilo/data \
		&& aws s3 sync \
		. \
		s3://aprovan-lahilo-${ENVIRONMENT}-data-${AWS_DEFAULT_REGION} \
		--exclude .gitignore \
		--exclude .DS_Store \
		--exclude *.DS_Store \
		--exclude README.md \
		--exclude 'holding/*' \
		--exclude 'mistakes/*' \
	)
	# --exclude */document.epub \
