from aws_cdk import (
    Duration,
    Stack,
    RemovalPolicy,
    aws_apigateway as apigateway,
    aws_lambda as lambda_,
    aws_cognito as cognito,
    aws_s3 as s3,
)
from constructs import Construct
from core.constants import server_root_dir, org_id, project_id, environment
from core.lambda_ import code_from_requirements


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
                method_responses=[
                    apigateway.MethodResponse(
                        status_code="200",
                        response_parameters={
                            "method.response.header.Access-Control-Allow-Headers": True,
                            "method.response.header.Access-Control-Allow-Methods": True,
                            "method.response.header.Access-Control-Allow-Origin": True,
                        },
                    ),
                    apigateway.MethodResponse(status_code="400"),
                ],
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
            bucket_name=f"{org_id}-{project_id}-{environment}-documents-{stack.region}",
            encryption=None,
            removal_policy=RemovalPolicy.DESTROY,
            access_control=s3.BucketAccessControl.PRIVATE,
            public_read_access=False,
        )

        lambda_dir = f"{server_root_dir}/src"
        lambda_layer = lambda_.LayerVersion(
            self,
            "ApiLambdaLayer",
            code=code_from_requirements(lambda_dir),
            compatible_runtimes=[lambda_.Runtime.PYTHON_3_9],
        )

        lambda_function = lambda_.Function(
            self,
            "ApiLambda",
            code=lambda_.Code.from_asset(lambda_dir),
            handler="main.handler",
            runtime=lambda_.Runtime.PYTHON_3_9,
            timeout=Duration.seconds(60),
            memory_size=1024,
            environment={
                "DOCUMENT_BUCKET": document_bucket.bucket_name,
            },
            layers=[lambda_layer],
        )

        lambda_integration = apigateway.LambdaIntegration(
            lambda_function,
            proxy=True,
        )

        docs_resource = api.root.add_resource("docs")
        doc_resource = docs_resource.add_resource("{document_id}")

        # /docs/{document_id}/overview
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
