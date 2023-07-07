import datetime
from typing import Optional

from .session import Session

import boto3


class SessionService:
    """
    Store reading session info

    PK: session:<user_id>
    SK: <doc_id>:<from_lang>:<to_lang>
    """

    dynamodb_client: boto3.client
    table_name: str

    def __init__(self, dynamodb_client, table_name: str = "sessions"):
        self.dynamodb_client = dynamodb_client or boto3.client("dynamodb")
        self.table_name = table_name

    def _pk(
        self,
        user_id: str,
    ):
        return ":".join(["session", user_id])

    def _sk(
        self,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ):
        return ":".join(
            [
                "document_id",
                document_id,
                "from_lang",
                from_lang,
                "to_lang",
                to_lang,
            ]
        )

    def _key(
        self,
        user_id: str,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ):
        return {
            "SK": {"S": self._sk(from_lang, to_lang)},
            "PK": {"S": self._pk(user_id, document_id)},
        }

    def update_session(
        self,
        user_id: str,
        session: Session,
    ) -> Optional[Session]:
        response = self.dynamodb_client.update_item(
            TableName=self.table_name,
            UpdateExpression="SET last_updated = :now",
            Key=self._key(
                user_id=user_id,
                document_id=session.document_id,
                from_lang=session.from_lang,
                to_lang=session.to_lang,
            ),
            # ExpressionAttributeValues={":now": {"S": str(datetime.now())}},
            ReturnValues="ALL_NEW",
        )
        return Session(**response.get("Attributes"))

    def start_session(self, user_id: str):
        response = self.dynamodb_client.put_item(
            TableName=self.table_name,
            Item={
                "PK": {"S": self._pk(user_id)},
                "SK": {"S": self._sk()},
                "user_id": user_id,
                "last_updated": {"S": str(datetime.now())},
            },
        )
        return response.get("Item")

    def get_latest_session(self, session_id: str) -> Optional[str]:
        response = self.dynamodb_client.get_item(
            TableName=self.table_name,
            Key=self._key(session_id),
        )
        return response.get("Item", {}).get("user_id")

    def get_session(
        self,
        user_id: str,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ):
        response = self.dynamodb_client.query(
            TableName=self.table_name,
            KeyConditionExpression="PK = :pk AND begins_with(SK, :sk)",
            ExpressionAttributeValues={
                ":pk": self._pk(user_id),
                ":sk": self._sk(document_id, from_lang, to_lang),
            },
        )
        return response.get("Item")

    def get_session_(
        self,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ) -> Session:
        response = self.dynamodb_client.get_item(
            TableName=self.table_name,
            Key=self._key(
                document_id,
                from_lang=from_lang,
                to_lang=to_lang,
            ),
        )
        return Session(**response.get("Item"))
