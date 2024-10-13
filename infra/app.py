import os

import aws_cdk as cdk
from aws_cdk import Stack, Tags, CfnOutput, RemovalPolicy
from aws_cdk import (
    aws_certificatemanager as certificatemanager,
    aws_dynamodb as dynamodb,
    aws_s3 as s3,
)
from constructs import Construct
from src import (
    Api,
    Web,
    Auth,
    Db,
)
from core.constants import environment, project_id, org_id


class LahiloStack(Stack):
    def __init__(self, scope: Construct, id: str, **kwargs) -> None:
        super().__init__(scope, id, **kwargs)

        stack = Stack.of(self)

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
            read_capacity=1,
            write_capacity=1,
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

        data_bucket = s3.Bucket(
            self,
            "DataBucket",
            bucket_name="-".join(
                [
                    org_id,
                    project_id,
                    environment,
                    "data",
                    stack.region,
                ]
            ),
            encryption=None,
            removal_policy=RemovalPolicy.DESTROY,
            access_control=s3.BucketAccessControl.PRIVATE,
            public_read_access=False,
        )

        db = Db(
            self,
            f"{id}-Db",
            bucket=data_bucket,
            table=table,
        )

        certificate = certificatemanager.Certificate.from_certificate_arn(
            self,
            "Certificate",
            certificate_arn=os.getenv("CERTIFICATE_ARN"),
        )
        domain_name = os.getenv("DOMAIN_NAME")
        web = Web(
            self,
            f"{id}-Web",
            domain_name=domain_name,
            certificate=certificate,
        )

        auth = Auth(
            self,
            f"{id}-Auth",
            google_client_id=os.getenv("GOOGLE_CLIENT_ID"),
            google_client_secret=os.getenv("GOOGLE_CLIENT_SECRET"),
            callback_url=web.callback_url,
            logout_url=web.logout_url,
            domain_name=domain_name,
            certificate=certificate,
        )

        Api(
            self,
            f"{id}-Api",
            db=db,
            api=web.api,
            public_api=web.public_api,
            cognito_user_pool=auth.cognito_user_pool,
            table=table,
            data_bucket=data_bucket,
        )

        CfnOutput(self, "ApiUrl", value=web.api.url)
        CfnOutput(self, "PublicApiUrl", value=web.public_api.url)
        CfnOutput(self, "WebUrl", value=web.url)
        CfnOutput(
            self,
            "UserPoolId",
            value=auth.cognito_user_pool.user_pool_id,
        )
        CfnOutput(
            self,
            "UserPoolClientId",
            value=auth.user_pool_client.user_pool_client_id,
        )
        CfnOutput(
            self,
            "UserPoolDomainName",
            value=auth.domain_name,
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
