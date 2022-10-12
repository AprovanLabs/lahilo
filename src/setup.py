#!/usr/bin/env python3

from pathlib import Path

from setuptools import find_namespace_packages, setup

source_dir = Path(__file__).parent.absolute()

try:
    long_description = Path(source_dir / "README.md", encoding="utf-8").read_text()
except Exception:
    long_description = ""

requirements = Path(source_dir / "requirements.txt", encoding="utf-8").read_text().split("\n")

setup(
    name="lahilo",
    python_requires=">=3.8",
    description="",
    packages=find_namespace_packages(),
    long_description=long_description,
    long_description_content_type="text/markdown",
    version="0.1",
    install_requires=requirements,
    author="Jacob Sampson",
    author_email="jacob.samps@gmail.com",
    url="https://github.com/JacobSampson/lahilo",
    license="Proprietary",
    classifiers=[
        "License :: MIT",
        "Natural Language :: English",
        "Operating System :: OS Independent",
        "Programming Language :: Python",
    ],
)
