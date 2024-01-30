from typing import Optional

from fastapi import Request

from lahilo.aws.lambda_requests import (
    get_cognito_sub_from_request,
    get_cognito_groups_from_request,
)
from lahilo.documents.document import get_group_and_group_id_from_document_id


def _parse_document_id(document_id: str):
    group, group_id = get_group_and_group_id_from_document_id(document_id)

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

        if not group or group in ["public"]:
            return

        if group == "user" and group_id != user_id:
            raise Exception("Unauthorized")

        if group == "orgs" and group_id not in get_cognito_groups_from_request(
            request.scope
        ):
            raise Exception("Unauthorized")
