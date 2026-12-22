from pathlib import Path

from setuptools import setup, find_packages

runtime = [line for line in Path('requirements-minimal.txt').read_text(encoding='utf-8').splitlines()
           if line and not line.startswith('#')]

with open("README.md", "r", encoding="utf-8") as fh:
    long_description = fh.read()

setup(
    name="qpds",
    version="1.1.0",
    author="QPDS Team",
    description="Quantitative Poker Decision System",
    long_description=long_description,
    long_description_content_type="text/markdown",
    url="https://github.com/APhysickui/QPDS",
    packages=find_packages(include=["backend", "backend.*"]) + ["backend.frontend"],
    package_dir={"backend.frontend": "frontend"},
    package_data={"backend.frontend": [
        "index.html", "*.js", "*.css", "assets/fonts/*.woff2", "assets/fonts/*-license.txt"
    ]},
    exclude_package_data={"backend.frontend": ["vite.config.js"]},
    classifiers=[
        "Development Status :: 3 - Alpha",
        "Intended Audience :: Developers",
        "License :: OSI Approved :: MIT License",
        "Operating System :: OS Independent",
        "Programming Language :: Python :: 3",
        "Programming Language :: Python :: 3.8",
        "Programming Language :: Python :: 3.9",
        "Programming Language :: Python :: 3.10",
        "Programming Language :: Python :: 3.11",
        "Programming Language :: Python :: 3.12",
        "Programming Language :: Python :: 3.13",
        "Programming Language :: Python :: 3.14",
        "Topic :: Games/Entertainment",
        "Topic :: Scientific/Engineering :: Artificial Intelligence",
    ],
    python_requires=">=3.8",
    install_requires=runtime,
    extras_require={
        "dev": [
            "pytest>=7.4.0",
            "black>=23.7.0",
            "flake8>=6.0.0",
            "mypy>=1.4.0",
        ],
        "ml": [
            "numpy>=1.24.4,<3",
            "scikit-learn>=1.3.0",
            "lightgbm>=4.0.0",
        ],
    },
    entry_points={
        "console_scripts": [
            "qpds=backend.api.app:main",
        ],
    },
)
