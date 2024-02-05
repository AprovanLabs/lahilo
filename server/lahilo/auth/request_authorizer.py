from typing import Optional

from lahilo.documents.document import get_group_and_group_id_from_document_id

from .user import User


def _parse_document_id(document_id: str):
    group, group_id = get_group_and_group_id_from_document_id(document_id)

    return group, group_id


class RequestAuthorizer:
    @staticmethod
    def authorize_document_request(
        user: User,
        *,
        document_id: Optional[str] = None,
        group: Optional[str] = None,
        group_id: Optional[str] = None,
    ):
        if (group is None or group_id is None) and document_id:
            group, group_id, *_ = _parse_document_id(document_id)

        if not group or group in ["public"]:
            return

        if group == "user" and group_id != user.id:
            raise Exception("Unauthorized. User does not own document")

        if group == "orgs" and group_id not in user.groups:
            raise Exception(
                "Unauthorized. User is not in the document group",
            )
