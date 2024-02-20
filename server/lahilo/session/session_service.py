from datetime import datetime
from typing import Optional

from .session import Session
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
    ):
        return "#".join(["session", user_id])

    def _sk(
        self,
        document_id: str,
        from_lang: str,
        to_lang: str,
    ):
        return "#".join(
            [
                "from_lang",
                from_lang,
                "to_lang",
                to_lang,
                "document_id",
                document_id,
            ]
        )

    def _key(
        self,
        user_id: str,
        document_id: Optional[str] = None,
        from_lang: Optional[str] = None,
        to_lang: Optional[str] = None,
    ):
        sk = (
            self._sk(
                document_id=document_id,
                from_lang=from_lang,
                to_lang=to_lang,
            )
            if document_id and from_lang and to_lang
            else "latest"
        )

        return self._pk(user_id), sk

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
                    "PK": pk,
                    "SK": "latest",
                    **session.dict(
                        include={
                            "document_id",
                            "from_lang",
                            "to_lang",
                            "last_updated",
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
        self.dynamodb_client.put_item(
            Item={
                **self._key(user_id),
                "document_id": document_id,
                "from_lang": from_lang,
                "to_lang": to_lang,
                "last_updated": str(datetime.now()),
            },
        )

        session = self.get_session(
            user_id=user_id,
            document_id=document_id,
            from_lang=from_lang,
            to_lang=to_lang,
        )

        if session:
            return session

        response = self.dynamodb_client.put_item(
            TableName=self.table_name,
            Item={
                **self.__key(
                    user_id=user_id,
                    document_id=document_id,
                    from_lang=from_lang,
                    to_lang=to_lang,
                ),
                "last_updated": str(datetime.now()),
                "num_characters": 0,
            },
        )

        if not response.get("Item"):
            return None

        return Session(**response.get("Item"))

    def get_latest_session(self, user_id: str) -> Optional[str]:
        pk, sk = self._key(user_id)

        response = self.dynamodb_client.get_item(
            TableName=self.table_name,
            Key={
                "PK": {"S": pk},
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
