import os

from lahilo.aws.lambda_requests import (
    get_cognito_sub_from_request,
    get_cognito_groups_from_request,
    get_cognito_username_from_request,
)

from .request_authorizer import RequestAuthorizer
from .user import User


class CurrentUserService:
    def get_current_user_from_request(self, request):
        return User(
            id=get_cognito_sub_from_request(request.scope),
            username=get_cognito_username_from_request(request.scope),
            groups=get_cognito_groups_from_request(request.scope),
        )

    def authorize_document_request(
        self,
        user: User,
        group: str = None,
        group_id: str = None,
        document_id: str = None,
    ):
        RequestAuthorizer.authorize_document_request(
            user,
            group=group,
            group_id=group_id,
            document_id=document_id,
        )


class LocalCurrentUserService:
    def __init__(self):
        self.__user = User(
            id=os.getenv("LOCAL_USER_ID"),
            username=os.getenv("LOCAL_USERNAME"),
            groups=os.getenv("LOCAL_USER_GROUPS", "").split(","),
        )

    def get_current_user_from_request(self, *_):
        return self.__user

    def authorize_document_request(
        self,
        user: User,
        group: str = None,
        group_id: str = None,
        document_id: str = None,
    ):
        RequestAuthorizer.authorize_document_request(
            user,
            group=group,
            group_id=group_id,
            document_id=document_id,
        )
