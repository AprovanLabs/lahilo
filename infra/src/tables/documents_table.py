from constructs import Construct
from aws_cdk import aws_glue as glue


class DocumentsTable(Construct):
    glue_table: glue.CfnTable

    def __init__(
        self,
        scope: "Construct",
        id: str,
        glue_database: glue.CfnDatabase,
        s3_path: str,
    ):
        super().__init__(scope, id)

        self.glue_table = glue.CfnTable(
            self,
            f"{id}-Table",
            catalog_id=glue_database.catalog_id,
            database_name=glue_database.database_input.name,
            table_input=glue.CfnTable.TableInputProperty(
                name="documents",
                description="Document metadata",
                table_type="EXTERNAL_TABLE",
                partition_keys=[
                    glue.CfnTable.ColumnProperty(
                        name=name,
                        type=type_,
                    )
                    for name, type_ in [
                        ("group", "string"),
                        ("group_id", "string"),
                        ("lang", "string"),
                        ("variant", "string"),
                        ("document_id", "string"),
                        ("info", "string"),
                    ]
                ],
                storage_descriptor=glue.CfnTable.StorageDescriptorProperty(
                    columns=[
                        glue.CfnTable.ColumnProperty(
                            name=name,
                            type=type_,
                        )
                        for name, type_ in [
                            ("id", "string"),
                            ("title", "string"),
                            ("author", "string"),
                            ("description", "string"),
                            ("url", "string"),
                            ("format", "string"),
                            ("file_name", "string"),
                            ("subjects", "array<string>"),
                            ("difficulty", "int"),
                            ("num_chapters", "int"),
                            ("license", "string"),
                            ("popularity", "int"),
                            (
                                "index",
                                "array<struct<chapter_num:int,num_characters:int,title:string>>",
                            ),
                            ("to_langs", "array<string>"),
                        ]
                    ],
                    location=s3_path,
                    compressed=False,
                    input_format="org.apache.hadoop.mapred.TextInputFormat",
                    output_format="org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat",
                    serde_info=glue.CfnTable.SerdeInfoProperty(
                        serialization_library="org.openx.data.jsonserde.JsonSerDe",
                        # https://docs.aws.amazon.com/athena/latest/ug/openx-json-serde.html
                        # parameters={"ignore.malformed.json": "TRUE"},
                    ),
                ),
            ),
        )
