from typing import Optional

from constructs import Construct
from aws_cdk import (
    Stack,
    Duration,
    RemovalPolicy,
    aws_cognito as cognito,
    aws_lambda as lambda_,
    aws_certificatemanager as certificatemanager,
    aws_route53 as route53,
    aws_route53_targets as targets,
)
from core.constants import environment, infra_root_dir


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
        domain_name: str,
        certificate: certificatemanager.Certificate,
        google_client_id: Optional[str] = None,
        google_client_secret: Optional[str] = None,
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
            # Cannot be update after creation. See below post sign-up trigger
            # as a workaround to block case-sensitive emails
            # sign_in_case_sensitive=True,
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
                email_subject="Verify Your Email for Lahilo",
                email_body="""Thanks for signing up for Lahilo! Verify account by clicking on {##Verify Email##}
                """,
                email_style=cognito.VerificationEmailStyle.LINK,
            ),
            user_invitation=cognito.UserInvitationConfig(
                email_subject="Invite to Join Lahilo",
                email_body="""Hello {username},

                You've been invited to join Lahilo! Your temporary password is {####}
                """,
            ),
            standard_attributes=cognito.StandardAttributes(
                email=cognito.StandardAttribute(required=True, mutable=True),
            ),
        )

        auth_domain = f"auth-{domain_name}"
        user_pool_auth_domain = self.cognito_user_pool.add_domain(
            "AuthDomain",
            custom_domain=cognito.CustomDomainOptions(
                domain_name=auth_domain,
                certificate=certificate,
            ),
        )

        root_domain = ".".join(auth_domain.split(".")[-2:])
        zone = route53.HostedZone.from_lookup(
            self,
            "AuthHostedZone",
            domain_name=root_domain,
        )
        route53.ARecord(
            self,
            "AuthAliasRecord",
            zone=zone,
            target=route53.RecordTarget.from_alias(
                targets.UserPoolDomainTarget(user_pool_auth_domain),
            ),
            record_name=auth_domain,
            comment=f"Cognito custom domain for {auth_domain}",
        )

        self.user_pool_client = self.cognito_user_pool.add_client(
            id.lower(),
            o_auth=cognito.OAuthSettings(
                flows=cognito.OAuthFlows(authorization_code_grant=True),
                scopes=[
                    cognito.OAuthScope.OPENID,
                    cognito.OAuthScope.PROFILE,
                    cognito.OAuthScope.EMAIL,
                    cognito.OAuthScope.COGNITO_ADMIN,
                ],
                # TODO: Include local only in development environment
                callback_urls=[
                    callback_url,
                    "http://localhost",
                    "https://localhost",
                    "capacitor://localhost",
                    "com.aprovan.lahilo://lahilo.aprovan.com",
                    "app.aprovan.lahilo://lahilo.aprovan.com",
                    "http://localhost:4300",
                ],
                logout_urls=[
                    logout_url,
                    "http://localhost",
                    "https://localhost",
                    "capacitor://localhost",
                    "com.aprovan.lahilo://lahilo.aprovan.com",
                    "app.aprovan.lahilo://lahilo.aprovan.com",
                    "http://localhost:4300",
                ],
            ),
            supported_identity_providers=[
                cognito.UserPoolClientIdentityProvider.COGNITO,
                cognito.UserPoolClientIdentityProvider.GOOGLE,
            ],
        )

        self.cognito_user_pool.add_trigger(
            cognito.UserPoolOperation.PRE_SIGN_UP,
            fn=lambda_.Function(
                self,
                "PreSignUpTrigger",
                runtime=lambda_.Runtime.PYTHON_3_9,
                handler="app.lambda_handler",
                code=lambda_.Code.from_asset(
                    f"{infra_root_dir}/lambdas/auth/pre_sign_up_trigger",
                ),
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

        if google_client_id and google_client_secret:
            cognito.UserPoolIdentityProviderGoogle(
                self,
                "GoogleProvider",
                user_pool=self.cognito_user_pool,
                client_id=google_client_id,
                client_secret=google_client_secret,
                attribute_mapping=cognito.AttributeMapping(
                    email=cognito.ProviderAttribute.GOOGLE_EMAIL,
                ),
                scopes=["email"],
            )

        # cfn_user_pool_client: cognito.CfnUserPoolClient = (
        #     self.user_pool_client.node.default_child
        # )
        # cfn_user_pool_client.analytics_configuration = (
        #     cognito.CfnUserPoolClient.AnalyticsConfigurationProperty(
        #         application_arn=pinpoint_app.attr_arn,
        #         user_data_shared=False,
        #     )
        # )
