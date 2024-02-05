import logging
from typing import List


def _get_cognito_claims_from_request(scope):
    request_context = scope.get("aws.event", {}).get(
        "requestContext",
        {},
    )

    return request_context.get("authorizer", {}).get("claims", {})


def get_cognito_username_from_request(scope) -> str:
    claims = _get_cognito_claims_from_request(scope)
    cognito_username = claims.get("cognito:username")

    if cognito_username:
        logging.info("Cognito username '%s'", cognito_username)
        return cognito_username

    return None


def get_cognito_sub_from_request(scope) -> str:
    user_id = next(
        iter(
            [h[1] for h in scope.get("headers", []) if h[0] == b"x-user-id"],
        ),
        None,
    )

    if user_id:
        logging.warn("Using x-user-id header")
        return user_id.decode("utf-8")

    try:
        claims = _get_cognito_claims_from_request(scope)
        cognito_sub = claims.get("sub")

        if cognito_sub:
            logging.info("Cognito user '%s'", cognito_sub)
            return cognito_sub

    except Exception:
        logging.exception("Failed to parse Cognito user")

    return None


def get_cognito_groups_from_request(scope) -> List[str]:
    try:
        claims = _get_cognito_claims_from_request(scope)
        cognito_groups = claims.get("cognito:groups", "").split(",")

        logging.info("Cognito groups '%s'", cognito_groups)

        return cognito_groups

    except Exception:
        logging.exception("Failed to parse Cognito groups")

    return []
