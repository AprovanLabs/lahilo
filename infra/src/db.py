from aws_cdk import (
    aws_athena as athena,
    aws_glue as glue,
    aws_s3 as s3,
    Duration,
    Stack,
)
from constructs import Construct

from .tables import DocumentsTable
from core.constants import environment


class Db(Construct):
    database_name: str = f"lahilo_{environment}"
    athena_s3_prefix: str = "athena"
    athena_workgroup: athena.CfnWorkGroup
    athena_output_location: str

    def __init__(
        self,
        scope: Construct,
        id: str,
        bucket: s3.Bucket,
        **kwargs,
    ):
        super().__init__(scope, id, **kwargs)

        stack = Stack.of(self)

        glue_database = glue.CfnDatabase(
            self,
            id=f"{id}-Database",
            catalog_id=stack.account,
            database_input=glue.CfnDatabase.DatabaseInputProperty(
                name=self.database_name,
                description="Lahilo database",
            ),
        )

        DocumentsTable(
            self,
            f"{id}-Documents",
            glue_database=glue_database,
            s3_path=f"s3://{bucket.bucket_name}/documents",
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
