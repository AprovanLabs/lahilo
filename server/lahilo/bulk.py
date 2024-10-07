from argparse import ArgumentParser
from pathlib import Path
import os

import boto3

from lahilo.documents import (
    AwsDocumentReader,
    DocumentService,
)
from lahilo.aws.dynamodb import serialize, deserialize
from lahilo.aws import AthenaClient
from lahilo.session import SessionService


def main():
    document_bucket = os.getenv("DOCUMENT_BUCKET")
    dynamodb_client = boto3.client("dynamodb")

    athena_client = AthenaClient(
        os.getenv("ATHENA_DATABASE"),
        os.getenv("ATHENA_WORKGROUP"),
        os.getenv("ATHENA_OUTPUT_LOCATION"),
    )
    bucket = boto3.resource("s3").Bucket(document_bucket)
    document_reader = AwsDocumentReader(
        bucket,
        athena_client,
        s3_prefix="documents",
    )
    document_service = DocumentService(document_reader=document_reader)
    table_name = os.getenv("SESSION_TABLE")

    for item in dynamodb_client.scan(TableName=table_name).get("Items"):
        if not item.get("PK").get("S").startswith("session#"):
            continue

        session = deserialize(item)

        overview = document_service.get_overview(
            document_id=session.get("document_id"),
            from_lang=session.get("from_lang"),
            to_lang=session.get("to_lang"),
        )

        dynamodb_client.put_item(
            TableName=table_name,
            Item=serialize({
                **overview.dict(exclude={"index"}),
                **session,
            }),
        )


if __name__ == "__main__":
    main()
