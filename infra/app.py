import os

import aws_cdk as cdk
from aws_cdk import Stack, Tags, CfnOutput, RemovalPolicy
from aws_cdk import (
    aws_certificatemanager as certificatemanager,
    aws_dynamodb as dynamodb,
)
from constructs import Construct
from modules import (
    ApiModule,
    WebModule,
    AuthModule,
)
from core.constants import environment, project_id


class LahiloStack(Stack):
    def __init__(self, scope: Construct, id: str, **kwargs) -> None:
        super().__init__(scope, id, **kwargs)

        table = dynamodb.Table(
            self,
            "Table",
            table_name=f"{id}",
            partition_key=dynamodb.Attribute(
                name="PK", type=dynamodb.AttributeType.STRING
            ),
            sort_key=dynamodb.Attribute(
                name="SK",
                type=dynamodb.AttributeType.STRING,
            ),
            removal_policy=RemovalPolicy.DESTROY,
        )

        table.add_global_secondary_index(
            index_name="GSI_Index",
            projection_type=dynamodb.ProjectionType.ALL,
            partition_key=dynamodb.Attribute(
                name="GSI", type=dynamodb.AttributeType.NUMBER
            ),
            sort_key=dynamodb.Attribute(
                name="SK",
                type=dynamodb.AttributeType.STRING,
            ),
        )

        web_module = WebModule(
            self,
            f"{id}-Web",
            domain_name=os.getenv("DOMAIN_NAME"),
            certificate=certificatemanager.Certificate.from_certificate_arn(
                self,
                "Certificate",
                certificate_arn=os.getenv("CERTIFICATE_ARN"),
            ),
        )

        auth_module = AuthModule(
            self,
            f"{id}-Auth",
            callback_url=web_module.callback_url,
            logout_url=web_module.logout_url,
        )

        ApiModule(
            self,
            f"{id}-Api",
            api=web_module.api,
            cognito_user_pool=auth_module.cognito_user_pool,
            table=table,
        )

        CfnOutput(self, "ApiUrl", value=web_module.api.url)
        CfnOutput(self, "WebUrl", value=web_module.url)
        CfnOutput(
            self,
            "UserPoolId",
            value=auth_module.cognito_user_pool.user_pool_id,
        )
        CfnOutput(
            self,
            "UserPoolClientId",
            value=auth_module.user_pool_client.user_pool_client_id,
        )
        CfnOutput(
            self,
            "UserPoolDomainName",
            value=auth_module.domain_name,
        )


app = cdk.App()

project_name = project_id.capitalize()
stack = LahiloStack(
    app,
    f"{project_name}-{environment.capitalize()}",
    env=cdk.Environment(
        account=os.environ["CDK_DEFAULT_ACCOUNT"],
        region=os.environ["CDK_DEFAULT_REGION"],
    ),
)
Tags.of(stack).add("Project", project_name)
Tags.of(stack).add("Environment", environment.capitalize())

app.synth()
