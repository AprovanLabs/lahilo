FROM public.ecr.aws/lambda/python:3.10

RUN python3 -m pip install poetry
RUN python3 -m pip install spacy

COPY server/pyproject.toml ${LAMBDA_TASK_ROOT}/pyproject.toml
COPY server/poetry.lock ${LAMBDA_TASK_ROOT}/poetry.lock

RUN poetry config virtualenvs.create false
RUN cd ${LAMBDA_TASK_ROOT} && poetry install

COPY server/src ${LAMBDA_TASK_ROOT}

# Setup language pairs
ENV LANGUAGE_PAIRS=es-ar,en-us;en-us,es-ar;es-es,en-us;fr-fr,en-us
RUN python3 ${LAMBDA_TASK_ROOT}/prepare.py
RUN unset LANGUAGE_PAIRS


CMD ["app.handler"]
