FROM public.ecr.aws/lambda/python:3.10

RUN python3 -m pip install poetry
RUN python3 -m pip install spacy

COPY server/pyproject.toml ${LAMBDA_TASK_ROOT}/pyproject.toml
COPY server/poetry.lock ${LAMBDA_TASK_ROOT}/poetry.lock

RUN poetry config virtualenvs.create false
RUN cd ${LAMBDA_TASK_ROOT} && poetry install

COPY server/lahilo ${LAMBDA_TASK_ROOT}/lahilo

# Setup language packs
RUN rm -rf ${LAMBDA_TASK_ROOT}/lahilo/data \
    && cd ${LAMBDA_TASK_ROOT} \
    && python3 -m lahilo.prepare --skip-dictionaries

CMD ["lahilo.app.handler"]
