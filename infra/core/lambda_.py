import subprocess
from pathlib import Path
from uuid import uuid4
import os

from aws_cdk import aws_lambda as lambda_


def code_from_requirements(root_dir: Path) -> lambda_.Code:
    install_path = Path(f"/tmp/layers/{uuid4()}")
    requirements_path = f"{install_path}/requirements.txt"

    os.makedirs(install_path, exist_ok=True)
    with open(requirements_path, "w") as f:
        subprocess.run(
            [
                "poetry",
                "export",
                "--without-hashes",
                "--format=requirements.txt",
            ],
            cwd=str(root_dir),
            stdout=f,
        )

    subprocess.run(
        [
            "pip",
            "install",
            "-t",
            str(install_path / "python"),
            "-r",
            requirements_path,
            "--upgrade",
        ],
        cwd=str(root_dir),
    )

    return lambda_.Code.from_asset(str(install_path))
