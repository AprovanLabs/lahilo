import logging
from typing import List


def _get_cognito_claims_from_request(scope):
    request_context = scope.get("aws.event", {}).get(
        "requestContext",
        {},
    )

    return request_context.get("authorizer", {}).get("claims", {})


def get_cognito_username_from_request(scope) -> str:
    return "jacob.samps@gmail.com"
    claims = _get_cognito_claims_from_request(scope)
    cognito_username = claims.get("cognito:username")

    if cognito_username:
        logging.info("Cognito username '%s'", cognito_username)
        return cognito_username

    return None


def get_cognito_sub_from_request(scope) -> str:
    return "b4f6e7f4-7b2f-4b31-8ec1-540a5a62ec32"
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
    return ["school:uwrf:span35x"]
    try:
        claims = _get_cognito_claims_from_request(scope)
        cognito_groups = claims.get("cognito:groups", [])

        logging.info("Cognito groups '%s'", cognito_groups)

        return cognito_groups

    except Exception:
        logging.exception("Failed to parse Cognito groups")

    return []
