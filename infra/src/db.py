from aws_cdk import (
    aws_athena as athena,
    aws_dynamodb as dynamodb,
    aws_glue as glue,
    aws_s3 as s3,
    aws_sam as sam,
    Duration,
    Stack,
)
from constructs import Construct

from .tables import DocumentsTable, SessionsTable
from core.constants import environment


class Db(Construct):
    database_name: str = f"lahilo_{environment}"
    athena_s3_prefix: str = "athena"
    athena_workgroup: athena.CfnWorkGroup
    athena_output_location: str
    glue_database: glue.CfnDatabase
    dynamodb_database: glue.CfnDatabase

    def __init__(
        self,
        scope: Construct,
        id: str,
        bucket: s3.Bucket,
        table: dynamodb.Table,
        **kwargs,
    ):
        super().__init__(scope, id, **kwargs)

        stack = Stack.of(self)

        self.glue_database = glue.CfnDatabase(
            self,
            id=f"{id}-Database",
            catalog_id=stack.account,
            database_input=glue.CfnDatabase.DatabaseInputProperty(
                name=self.database_name,
                description="Lahilo database",
            ),
        )
        self.dynamodb_database = glue.CfnDatabase(
            self,
            id=f"{id}-DynamoDbDatabase",
            catalog_id=stack.account,
            database_input=glue.CfnDatabase.DatabaseInputProperty(
                name=f"{self.database_name}_dynamodb",
                description="Lahilo DynamoDB database",
                location_uri="dynamo-db-flag",
            ),
        )

        DocumentsTable(
            self,
            f"{id}-Documents",
            glue_database=self.glue_database,
            s3_path=f"s3://{bucket.bucket_name}/documents",
        )
        SessionsTable(
            self,
            f"{id}-Sessions",
            dynamodb_database=self.dynamodb_database,
            glue_database=self.glue_database,
            table=table,
        )

        self.athena_output_location = (
            f"s3://{bucket.bucket_name}/{self.athena_s3_prefix}"
        )
        self.athena_workgroup = athena.CfnWorkGroup(
            self,
            id=f"{id}-WorkGroup",
            name=id.lower(),
            state="ENABLED",
            recursive_delete_option=True,
            work_group_configuration=athena.CfnWorkGroup.WorkGroupConfigurationProperty(
                bytes_scanned_cutoff_per_query=2147483647,
                result_configuration=athena.CfnWorkGroup.ResultConfigurationProperty(
                    output_location=self.athena_output_location
                ),
            ),
        )

        # Expire Athena output after 1 day
        bucket.add_lifecycle_rule(
            expiration=Duration.days(1),
            prefix=self.athena_s3_prefix,
        )

        # Allow Athena to query DynamoDb
        dynamodb_catalog_name = f"{self.database_name}_dynamodb"
        dynamodb_catalog = athena.CfnDataCatalog(
            self,
            id=f"{id}-DynamoDbCatalog",
            name=dynamodb_catalog_name,
            type="LAMBDA",
            description="Lahilo DynamoDB catalog",
            parameters={
                "function": (
                    f"arn:aws:lambda:{stack.region}:{stack.account}"
                    f":function:{dynamodb_catalog_name}"
                ),
            },
        )
        sam.CfnApplication(
            self,
            id=f"{id}-AthenaDynamoDb",
            location=sam.CfnApplication.ApplicationLocationProperty(
                application_id="arn:aws:serverlessrepo:us-east-1:292517598671:applications/AthenaDynamoDBConnector",
                semantic_version="2024.6.1",
            ),
            parameters={
                "AthenaCatalogName": dynamodb_catalog_name,
                "SpillBucket": bucket.bucket_name,
                "SpillPrefix": self.athena_s3_prefix,
            },
        ).add_depends_on(dynamodb_catalog)
