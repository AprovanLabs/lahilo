import os
from pathlib import Path

environment = os.getenv("ENVIRONMENT", "production")
org_id = os.getenv("ORG_ID", "lahilo")
project_id = "lahilo"

project_root_dir = Path(__file__).parent.absolute() / "../.."
server_root_dir = project_root_dir / "server"
client_root_dir = project_root_dir / "client"
infra_root_dir = project_root_dir / "infra"
