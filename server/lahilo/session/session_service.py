from datetime import datetime
from typing import List, Optional

from .session import Session, DocumentSession
from lahilo.aws.dynamodb import serialize, deserialize

import boto3


class SessionService:
    """
    Store reading session info

    PK: session:<user_id>
    SK: from_lang:<from_lang>:to_lang:<to_lang>:document_id:<doc_id>
    """

    dynamodb_client: boto3.client
    table_name: str

    def __init__(self, dynamodb_client, table_name: str = "sessions"):
        self.dynamodb_client = dynamodb_client or boto3.client("dynamodb")
        self.table_name = table_name

    def _pk(
        self,
        user_id: str,
    ) -> str:
        return "#".join(["session", user_id])

    def _sk(
        self,
        from_lang: str,
        to_lang: str,
        document_id: Optional[str] = None,
    ) -> str:
        return "#".join(
            [
                *(["from_lang", from_lang] if from_lang is not None else []),
                *(["to_lang", to_lang] if to_lang is not None else []),
                *(["document_id", document_id] if document_id is not None else []),
            ]
        )

    def _key(
        self,
        user_id: str,
        from_lang: Optional[str] = None,
        to_lang: Optional[str] = None,
        document_id: Optional[str] = None,
    ):
        sk = (
            self._sk(
                from_lang=from_lang,
                to_lang=to_lang,
                document_id=document_id,
            )
            if from_lang and to_lang
            else "latest"
        )

        return self._pk(user_id), sk

    def _to_latest_key(self, key: str) -> str:
        return f"latest-{key}"

    def update_session(
        self,
        user_id: str,
        session: Session,
    ):
        pk, sk = self._key(
            user_id=user_id,
            document_id=session.document_id,
            from_lang=session.from_lang,
            to_lang=session.to_lang,
        )

        self.dynamodb_client.put_item(
            TableName=self.table_name,
            Item=serialize(
                {"PK": pk, "SK": sk, **session.dict()},
            ),
        )
        self.dynamodb_client.put_item(
            TableName=self.table_name,
            Item=serialize(
                {
                    "PK": self._to_latest_key(pk),
                    "SK": "latest",
                    **session.dict(
                        include={
                            "document_id",
                            "from_lang",
                            "to_lang",
                            "character_num",
                        }
                    ),
                    "last_updated": str(datetime.now()),
                },
            ),
        )

    def start_session(
        self,
        user_id: str,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ):
        pk, sk = self._key(
            user_id,
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )

        self.dynamodb_client.put_item(
            Item={
                "PK": pk,
                "SK": sk,
                "document_id": document_id,
                "from_lang": from_lang,
                "to_lang": to_lang,
                "last_updated": str(datetime.now()),
                "character_num": 1,
            },
        )

        return self.get_session(
            user_id=user_id,
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )

    def get_latest_session(self, user_id: str) -> Optional[Session]:
        pk, sk = self._key(user_id)

        response = self.dynamodb_client.get_item(
            TableName=self.table_name,
            Key={
                "PK": {"S": self._to_latest_key(pk)},
                "SK": {"S": sk},
            },
        )

        if not response.get("Item"):
            return None

        session = Session(**deserialize(response.get("Item")))

        return self.get_session(
            user_id=user_id,
            document_id=session.document_id,
            from_lang=session.from_lang,
            to_lang=session.to_lang,
        )

    def get_session(
        self,
        user_id: str,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ) -> Optional[Session]:
        pk, sk = self._key(
            user_id=user_id,
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )
        response = self.dynamodb_client.get_item(
            TableName=self.table_name,
            Key={
                "PK": {"S": pk},
                "SK": {"S": sk},
            },
        )

        if not response.get("Item"):
            return None

        return Session(**deserialize(response.get("Item")))

    def get_sessions(
        self,
        user_id: str,
        from_lang: str,
        to_lang: str,
    ) -> List[DocumentSession]:
        pk, sk = self._key(
            user_id=user_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )
        print(f"pk={pk}, sk={sk}, from_lang={from_lang}, to_lang={to_lang}")
        response = self.dynamodb_client.query(
            TableName=self.table_name,
            KeyConditionExpression='#pk = :pk AND begins_with(#sk, :sk)',
            ExpressionAttributeNames={ '#pk': 'PK', '#sk': 'SK' },
            ExpressionAttributeValues={
                ':pk': { "S": pk },
                ':sk': { "S": sk },
            },
        )

        return [DocumentSession(**deserialize(r)) for r in response.get("Items")]
