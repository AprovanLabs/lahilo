from aws_cdk import (
    Duration,
    Stack,
    aws_apigateway as apigateway,
    aws_lambda as lambda_,
    aws_cognito as cognito,
    aws_s3 as s3,
    aws_ecr as ecr,
    aws_dynamodb as dynamodb,
    aws_iam as iam,
)
from constructs import Construct
from core.constants import (
    project_id,
    environment,
)

basic_method_responses = [
    apigateway.MethodResponse(
        status_code="200",
        response_parameters={
            "method.response.header.Access-Control-Allow-Headers": True,
            "method.response.header.Access-Control-Allow-Methods": True,
            "method.response.header.Access-Control-Allow-Origin": True,
        },
    ),
    apigateway.MethodResponse(status_code="400"),
]


class Api(Construct):
    authorizer: apigateway.RequestAuthorizer

    def _add_methods(
        self,
        resource,
        integration,
        http_methods=["GET", "POST", "PUT", "DELETE"],
        **kwargs,
    ):
        [
            resource.add_method(
                http_method=http_method,
                integration=integration,
                method_responses=basic_method_responses,
                **kwargs,
            )
            for http_method in http_methods
        ]

    def _add_private_methods(
        self,
        api,
        session_lambda_integration,
        docs_lambda_integration,
        **kwargs,
    ):
        users_resource = api.root.add_resource("users")

        # /user/orgs
        self._add_methods(
            users_resource.add_resource("orgs"),
            session_lambda_integration,
            ["GET"],
            **kwargs,
        )

        # /user/sessions
        sessions_resource = users_resource.add_resource("sessions")

        self._add_methods(
            sessions_resource,
            session_lambda_integration,
            ["PUT"],
            **kwargs,
        )

        # /user/sessions/latest
        self._add_methods(
            sessions_resource.add_resource("latest"),
            session_lambda_integration,
            ["GET"],
            **kwargs,
        )

        # /user/sessions/documents/{document_id}
        sessions_docs_resource = sessions_resource.add_resource(
            "documents"
        ).add_resource("{document_id}")

        self._add_methods(
            sessions_docs_resource,
            session_lambda_integration,
            ["POST", "PUT"],
            **kwargs,
        )
        self._add_methods(
            sessions_docs_resource,
            docs_lambda_integration,
            ["GET"],
            **kwargs,
        )

        # /orgs/{org_id}
        orgs_resource = api.root.add_resource("orgs")
        org_resource = orgs_resource.add_resource("{org_id}")
        self._add_methods(
            org_resource,
            session_lambda_integration,
            ["GET"],
            **kwargs,
        )

        # /orgs/{org_id}/sign-up
        self._add_methods(
            org_resource.add_resource("sign-up"),
            session_lambda_integration,
            ["POST"],
            **kwargs,
        )

    def _add_public_methods(
        self,
        api,
        docs_lambda_integration,
        definition_lambda_integration,
        **kwargs,
    ):
        docs_resource = api.root.add_resource("docs")
        doc_resource = docs_resource.add_resource("{document_id}")

        # /docs
        # /docs/{document_id}/overview
        self._add_methods(
            docs_resource,
            docs_lambda_integration,
            ["GET", "POST"],
            **kwargs,
        )
        self._add_methods(
            doc_resource.add_resource("overview"),
            docs_lambda_integration,
            ["GET"],
            **kwargs,
        )
        # /docs/{document_id}/chapters/{chapter_num}
        self._add_methods(
            doc_resource.add_resource("chapters").add_resource("{chapter_num}"),
            docs_lambda_integration,
            ["GET"],
            **kwargs,
        )

        health_resource = api.root.add_resource("healthz")

        # /healthz
        self._add_methods(
            health_resource,
            docs_lambda_integration,
            ["GET"],
            **kwargs,
        )

        definitions_resource = api.root.add_resource("definitions")

        # /definitions/{word}
        self._add_methods(
            definitions_resource.add_resource("{word}"),
            definition_lambda_integration,
            ["GET"],
            **kwargs,
        )

    def _create_lambda_function(
        self,
        id: str,
        data_bucket: s3.Bucket,
        table: dynamodb.Table,
        repository: ecr.Repository,
        environment: dict = None,
        **kwargs,
    ) -> lambda_.Function:
        lambda_function = lambda_.DockerImageFunction(
            self,
            id,
            code=lambda_.DockerImageCode.from_ecr(
                repository=repository, cmd=["app.handler"]
            ),
            timeout=Duration.seconds(60),
            environment={
                "DOCUMENT_BUCKET": data_bucket.bucket_name,
                "SESSION_TABLE": table.table_name,
                **(environment or {}),
            },
            **kwargs,
        )
        # alias = lambda_function.add_alias("live")

        data_bucket.grant_read_write(lambda_function)
        table.grant_read_write_data(lambda_function)

        return lambda_function

    def __init__(
        self,
        scope: Construct,
        id: str,
        api: apigateway.RestApi,
        public_api: apigateway.RestApi,
        cognito_user_pool: cognito.UserPool,
        table: dynamodb.Table,
        data_bucket: s3.Bucket,
        image_name: str = "lahilo",
        **kwargs,
    ):
        super().__init__(scope, id, **kwargs)

        stack = Stack.of(self)

        self.authorizer = apigateway.CognitoUserPoolsAuthorizer(
            self,
            "Authorizer",
            cognito_user_pools=[cognito_user_pool],
        )

        repository = ecr.Repository.from_repository_name(
            self,
            "ApiRepository",
            repository_name=f"{project_id}-{environment}/app",
        )

        # Separate Lambda function for each set of API endpoints
        docs_lambda_function = self._create_lambda_function(
            "DocsLambda",
            data_bucket,
            table,
            repository=repository,
            memory_size=2048,
        )
        definition_lambda_function = self._create_lambda_function(
            "DefinitionLambda",
            data_bucket,
            table,
            repository=repository,
            reserved_concurrent_executions=1,
            memory_size=2048,
        )

        session_lambda_function = self._create_lambda_function(
            "SessionLambda",
            data_bucket,
            table,
            repository=repository,
            environment={"USER_POOL_ID": cognito_user_pool.user_pool_id},
        )
        session_lambda_function.add_to_role_policy(
            iam.PolicyStatement(
                actions=[
                    "cognito-idp:AdminListGroupsForUser",
                    "cognito-idp:GetGroup",
                    "cognito-idp:AdminAddUserToGroup",
                ],
                resources=[
                    f"arn:aws:cognito-idp:{stack.region}:{stack.account}"
                    f":userpool/{cognito_user_pool.user_pool_id}"
                ],
            )
        )

        """
        # Python Lambda
        lambda_dir = f"{server_root_dir}/src"
        lambda_layer = lambda_.LayerVersion(
            self,
            "ApiLambdaLayer",
            code=code_from_requirements(lambda_dir),
            compatible_runtimes=[lambda_.Runtime.PYTHON_3_8],
        )
        lxml_lambda_layer = lambda_.LayerVersion(
            self,
            "ApiLxmlLambdaLayer",
            code=lambda_.Code.from_asset(str(infra_root_dir / "layers/lxml.zip")),
            compatible_runtimes=[lambda_.Runtime.PYTHON_3_8],
        )

        lambda_function = lambda_.Function(
            self,
            "ApiLambda",
            code=lambda_.Code.from_asset(lambda_dir),
            handler="app.handler",
            runtime=lambda_.Runtime.PYTHON_3_8,
            timeout=Duration.seconds(60),
            memory_size=1024,
            environment={
                "DOCUMENT_BUCKET": data_bucket.bucket_name,
                "LANGUAGE_PAIRS": "es-es,en-us;en-us,es-es",
            },
            layers=[lxml_lambda_layer, lambda_layer],
        )
        """
        docs_lambda_integration = apigateway.LambdaIntegration(
            docs_lambda_function,
            proxy=True,
        )
        definition_lambda_integration = apigateway.LambdaIntegration(
            definition_lambda_function,
            proxy=True,
        )
        session_lambda_integration = apigateway.LambdaIntegration(
            session_lambda_function,
            proxy=True,
        )

        self._add_public_methods(
            api,
            docs_lambda_integration=docs_lambda_integration,
            definition_lambda_integration=definition_lambda_integration,
            authorizer=self.authorizer,
            authorization_type=apigateway.AuthorizationType.COGNITO,
        )
        self._add_private_methods(
            api,
            session_lambda_integration=session_lambda_integration,
            docs_lambda_integration=docs_lambda_integration,
            authorizer=self.authorizer,
            authorization_type=apigateway.AuthorizationType.COGNITO,
        )

        self._add_public_methods(
            public_api,
            docs_lambda_integration=docs_lambda_integration,
            definition_lambda_integration=definition_lambda_integration,
        )

        # Basic rate throttling
        api.add_usage_plan(
            "UsagePlan",
            name="Basic",
            throttle=apigateway.ThrottleSettings(
                rate_limit=10,
                burst_limit=20,
            ),
        )

        # Basic rate throttling
        public_api.add_usage_plan(
            "PublicApiUsagePlan",
            name="Basic",
            throttle=apigateway.ThrottleSettings(
                rate_limit=5,
                burst_limit=10,
            ),
        )
