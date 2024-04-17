def lambda_handler(event, _context):
    email = event["request"]["userAttributes"]["email"]
    if email.lower() != email:
        raise Exception("Email must be lowercase")

    return event
