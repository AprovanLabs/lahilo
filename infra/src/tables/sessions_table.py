import base64
import json

from constructs import Construct
from aws_cdk import aws_dynamodb as dynamodb, aws_glue as glue


class SessionsTable(Construct):
    glue_table: glue.CfnTable

    def __init__(
        self,
        scope: "Construct",
        id: str,
        dynamodb_database: glue.CfnDatabase,
        glue_database: glue.CfnDatabase,
        table: dynamodb.Table,
    ):
        super().__init__(scope, id)

        self.glue_table = glue.CfnTable(
            self,
            f"{id}-Table",
            catalog_id=dynamodb_database.catalog_id,
            database_name=dynamodb_database.database_input.name,
            table_input=glue.CfnTable.TableInputProperty(
                name="sessions",
                description="Sessions table",
                parameters={
                    "classification": "dynamodb",
                    "sourceTable": table.table_name,
                    "columnMapping": "pk=PK,sk=SK",
                },
                storage_descriptor=glue.CfnTable.StorageDescriptorProperty(
                    columns=[
                        glue.CfnTable.ColumnProperty(
                            name=name,
                            type=type_,
                        )
                        for name, type_ in [
                            ("pk", "string"),
                            ("sk", "string"),
                            ("character_num", "int"),
                            ("document_id", "string"),
                            ("from_lang", "string"),
                            ("to_lang", "string"),
                            ("vocab", "array<array<string>>"),
                        ]
                    ],
                ),
            ),
        )
        self.glue_table.add_dependency(dynamodb_database)

        view_template = {
            "catalog": glue_database.catalog_id,
            "schema": glue_database.database_input.name,
            "columns": [
                {"name": "pk", "type": "varchar"},
                {"name": "sk", "type": "varchar"},
                {"name": "character_num", "type": "int"},
                {"name": "document_id", "type": "varchar"},
                {"name": "from_lang", "type": "varchar"},
                {"name": "to_lang", "type": "varchar"},
                {"name": "vocab", "type": "array(array(varchar))"},
            ],
            "originalSql": (
                f"SELECT pk, sk, character_num, document_id, from_lang, to_lang, vocab "
                f"FROM {glue_database.database_input.name}_dynamodb"
                f".{glue_database.database_input.name}_dynamodb.sessions"
            ),
        }
        encoded_view = str(
            base64.b64encode(json.dumps(view_template).encode("utf-8")),
        )[2:-1]

        glue.CfnTable(
            self,
            f"{id}-View",
            catalog_id=glue_database.catalog_id,
            database_name=glue_database.database_input.name,
            table_input=glue.CfnTable.TableInputProperty(
                name="sessions",
                description="User sessions",
                table_type="VIRTUAL_VIEW",
                parameters={"presto_view": True},
                view_original_text=f"/* Presto View: {encoded_view} */",
                view_expanded_text="/* Presto View */",
                storage_descriptor=glue.CfnTable.StorageDescriptorProperty(
                    serde_info=dict(),
                    columns=[
                        glue.CfnTable.ColumnProperty(
                            name=name,
                            type=type_,
                        )
                        for name, type_ in [
                            ("pk", "string"),
                            ("sk", "string"),
                            ("character_num", "int"),
                            ("document_id", "string"),
                            ("from_lang", "string"),
                            ("to_lang", "string"),
                            ("vocab", "array<array<string>>"),
                        ]
                    ],
                ),
            ),
        ).add_dependency(self.glue_table)
