from typing import Any, List, Optional

from pydantic import BaseModel, Field


class Org(BaseModel, allow_population_by_field_name=True):
    id: Optional[str]
    name: str
    description: str
    primary_color: Optional[str] = Field(
        alias="primaryColor",
        default=None,
    )
    secondary_color: Optional[str] = Field(
        alias="secondaryColor",
        default=None,
    )
    image_url: Optional[str] = Field(
        alias="imageUrl",
        default=None,
    )
    code: Optional[str]


class OrgService:
    cognito_client: Any
    user_pool_id: str

    def __init__(
        self,
        cognito_client,
        *,
        user_pool_id: str = None,
    ):
        self.cognito_client = cognito_client
        self.user_pool_id = user_pool_id

    @classmethod
    def _convert_description_to_org(cls, description: str, group_id) -> Org:
        name, description_, colors, image_url, code, *_ = description.split("\n") + [
            None,
            None,
            None,
            None,
            None,
        ]
        primary_color, secondary_color, *_ = (colors or "").split(" ") + [None, None]

        return Org(
            id=group_id,
            name=name,
            description=description_,
            primary_color=primary_color,
            secondary_color=secondary_color,
            image_url=image_url,
            code=code,
        )

    def get_orgs_by_username(self, username: str) -> List[Org]:
        groups = self.cognito_client.admin_list_groups_for_user(
            Username=username,
            UserPoolId=self.user_pool_id,
        ).get("Groups", [])

        return [
            self._convert_description_to_org(
                group.get("Description", ""), group.get("GroupName")
            )
            for group in groups
        ]

    def get_org_by_id(self, org_id: str) -> Optional[Org]:
        group = self.cognito_client.get_group(
            GroupName=org_id,
            UserPoolId=self.user_pool_id,
        ).get("Group")

        if group is None:
            return None

        return self._convert_description_to_org(
            group.get("Description", ""),
            org_id,
        )

    def sign_up_user(self, org_id: str, sub: str, *, code: str):
        org = self.get_org_by_id(org_id=org_id)

        if org.code != code:
            raise ValueError(f"Invalid code: {org.code} != {code}")

        self.cognito_client.admin_add_user_to_group(
            UserPoolId=self.user_pool_id,
            Username=sub,
            GroupName=org_id,
        )
