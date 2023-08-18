import logging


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
        request_context = scope.get("aws.event", {}).get(
            "requestContext",
            {},
        )

        cognito_sub = (
            request_context.get(
                "authorizer",
                {},
            )
            .get("claims", {})
            .get("sub")
        )

        if cognito_sub:
            logging.info("Cognito user '%s'", cognito_sub)
            return cognito_sub

    except Exception:
        logging.exception("Failed to parse Cognito user")

    return None
