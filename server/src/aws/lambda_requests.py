import logging


def get_cognito_sub_from_request(scope) -> str:
    request_context = scope.get("aws.event", {}).get(
        "requestContext",
        {},
    )
    logging.info(request_context)
    cognito_sub = request_context.get("identity", {}).get("cognitoIdentityId")

    if cognito_sub:
        return cognito_sub

    user_id = next(
        iter([h[1] for h in scope.get("headers", []) if h[0] == b"x-user-id"]), None
    )

    if user_id:
        logging.warn("Using x-user-id header")
        return user_id.decode("utf-8")

    raise Exception("Unauthorized")
