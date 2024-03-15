from constructs import Construct
from aws_cdk import (
    Stack,
    Duration,
    RemovalPolicy,
    aws_cognito as cognito,
)
from core.constants import environment


class Auth(Construct):
    cognito_user_pool: cognito.UserPool
    user_pool_client: cognito.UserPoolClient
    sign_in_url: str
    domain_name: str

    def __init__(
        self,
        scope: "Construct",
        id: str,
        callback_url: str,
        logout_url: str,
    ) -> None:
        super().__init__(scope, id)

        stack = Stack.of(self)

        self.cognito_user_pool = cognito.UserPool(
            self,
            "Pool",
            removal_policy=RemovalPolicy.DESTROY,
            user_pool_name=f"{id}-UserPool",
            custom_attributes={
                "account_type": cognito.StringAttribute(
                    min_len=1,
                    mutable=True,
                )
            },
            sign_in_aliases=cognito.SignInAliases(
                username=False,
                email=True,
            ),
            auto_verify=cognito.AutoVerifiedAttrs(
                email=True,
            ),
            password_policy=cognito.PasswordPolicy(
                min_length=6,
                require_lowercase=False,
                require_uppercase=False,
                require_digits=False,
                require_symbols=False,
                temp_password_validity=Duration.days(7),
            ),
            self_sign_up_enabled=True,
            user_verification=cognito.UserVerificationConfig(
                email_subject="Verify your email for Lahilo",
                email_body="""Thanks for signing up to to Lahilo! Verify account by clicking on {##Verify Email##}
                """,
                email_style=cognito.VerificationEmailStyle.LINK,
            ),
            user_invitation=cognito.UserInvitationConfig(
                email_subject="Invite to Lahilo",
                email_body="""Hello {username},
                
                You've been invited to join Lahilo! Your temporary password is {####}
                """,
            ),
            standard_attributes=cognito.StandardAttributes(
                email=cognito.StandardAttribute(required=True, mutable=True),
            ),
        )

        self.user_pool_client = self.cognito_user_pool.add_client(
            id.lower(),
            o_auth=cognito.OAuthSettings(
                flows=cognito.OAuthFlows(authorization_code_grant=True),
                scopes=[
                    cognito.OAuthScope.OPENID,
                    cognito.OAuthScope.COGNITO_ADMIN,
                ],
                # TODO: Include local only in development environment
                callback_urls=[
                    callback_url,
                    "http://localhost",
                    "capacitor://localhost",
                    "com.aprovan.lahilo://lahilo.aprovan.com",
                    "http://localhost:4300",
                ],
                logout_urls=[
                    logout_url,
                    "http://localhost",
                    "capacitor://localhost",
                    "com.aprovan.lahilo://lahilo.aprovan.com",
                    "http://localhost:4300",
                ],
            ),
        )

        self.domain_name = f"lahilo-{environment}"
        cognito_domain = cognito.CognitoDomainOptions(
            domain_prefix=self.domain_name,
        )
        self.cognito_user_pool.add_domain(
            "Domain",
            cognito_domain=cognito_domain,
        )

        self.sign_in_url = f"""
        https://{self.domain_name}.auth.{stack.region}.amazoncognito.com
        """
