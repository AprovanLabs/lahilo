from typing import Optional

from fastapi import Request

from aws.lambda_requests import get_cognito_sub_from_request


def _parse_document_id(document_id: str):
    group, group_id, *_ = document_id.split(":")

    return group, group_id


class RequestAuthorizer:
    @staticmethod
    def authorize_document_request(
        request: Request,
        *,
        document_id: Optional[str] = None,
        group: Optional[str] = None,
        group_id: Optional[str] = None,
    ):
        user_id = get_cognito_sub_from_request(request.scope)
        if (group is None or group_id is None) and document_id:
            group, group_id, *_ = _parse_document_id(document_id)

        if group and group == "user" and group_id != user_id:
            raise Exception("Unauthorized")
