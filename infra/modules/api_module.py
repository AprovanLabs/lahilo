from aws_cdk import (
    Duration,
    Stack,
    RemovalPolicy,
    aws_apigateway as apigateway,
    aws_lambda as lambda_,
    aws_cognito as cognito,
    aws_s3 as s3,
    aws_ecr as ecr,
    aws_dynamodb as dynamodb,
)
from constructs import Construct
from core.constants import (
    org_id,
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


class ApiModule(Construct):
    authorizer: apigateway.RequestAuthorizer

    def _add_methods(
        self,
        resource,
        integration,
        http_methods=["GET", "POST", "PUT", "DELETE"],
    ):
        [
            resource.add_method(
                http_method=http_method,
                integration=integration,
                method_responses=basic_method_responses,
                authorizer=self.authorizer,
                authorization_type=apigateway.AuthorizationType.COGNITO,
            )
            for http_method in http_methods
        ]

    def __init__(
        self,
        scope: Construct,
        id: str,
        api: apigateway.RestApi,
        cognito_user_pool: cognito.UserPool,
        table: dynamodb.Table,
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

        document_bucket = s3.Bucket(
            self,
            "DocumentBucket",
            bucket_name="-".join(
                [
                    org_id,
                    project_id,
                    environment,
                    "documents",
                    stack.region,
                ]
            ),
            encryption=None,
            removal_policy=RemovalPolicy.DESTROY,
            access_control=s3.BucketAccessControl.PRIVATE,
            public_read_access=False,
        )

        lambda_function = lambda_.DockerImageFunction(
            self,
            "ApiLambda",
            code=lambda_.DockerImageCode.from_ecr(
                repository=ecr.Repository.from_repository_name(
                    self,
                    "ApiRepository",
                    repository_name=f"{project_id}-{environment}/app",
                ),
                cmd=["app.handler"],
            ),
            memory_size=1024,
            timeout=Duration.seconds(60),
            environment={
                "DOCUMENT_BUCKET": document_bucket.bucket_name,
                "SESSION_TABLE": table.table_name,
            },
        )

        document_bucket.grant_read_write(lambda_function)
        table.grant_read_write_data(lambda_function)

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
                "DOCUMENT_BUCKET": document_bucket.bucket_name,
                "LANGUAGE_PAIRS": "es-ar,en-us;en-us,es-ar",
            },
            layers=[lxml_lambda_layer, lambda_layer],
        )
        """

        lambda_integration = apigateway.LambdaIntegration(
            lambda_function,
            proxy=True,
        )

        docs_resource = api.root.add_resource("docs")
        doc_resource = docs_resource.add_resource("{document_id}")

        # /docs/{document_id}/overview
        self._add_methods(
            docs_resource,
            lambda_integration,
            ["GET"],
        )
        self._add_methods(
            doc_resource.add_resource("overview"),
            lambda_integration,
            ["GET"],
        )
        # /docs/{document_id}/chapters/{chapter_num}
        self._add_methods(
            doc_resource.add_resource("chapters").add_resource("{chapter_num}"),
            lambda_integration,
            ["GET"],
        )

        health_resource = api.root.add_resource("healthz")

        # /healthz
        self._add_methods(health_resource, lambda_integration, ["GET"])

        definition_resource = api.root.add_resource("definition")

        # /definition/{word}
        self._add_methods(
            definition_resource.add_resource("{word}"),
            lambda_integration,
            ["GET"],
        )

        # /user/session
        users_resource = api.root.add_resource("users")
        user_resource = users_resource.add_resource("{sub}")
        self._add_methods(
            user_resource.add_resource("sessions"),
            lambda_integration,
            ["GET"],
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
