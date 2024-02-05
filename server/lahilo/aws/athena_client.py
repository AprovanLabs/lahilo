from typing import Mapping, Optional, Protocol, Tuple
import time

import boto3


def _process_result_set(result_set, includes_header=False):
    header = [data["Name"] for data in result_set["ResultSetMetadata"]["ColumnInfo"]]
    return [
        {
            header[i]: data.get("VarCharValue")
            for i, data in enumerate(
                row["Data"],
            )
        }
        for row in (result_set["Rows"][1:] if includes_header else result_set["Rows"])
    ]


def _wait_for_query_completion(athena: boto3.client, query_execution_id: str):
    while True:
        time.sleep(0.25)
        progress = athena.get_query_execution(
            QueryExecutionId=query_execution_id,
        )
        if progress["QueryExecution"]["Status"]["State"] in [
            "FAILED",
            "SUCCEEDED",
        ]:
            return


def _execute(
    athena: boto3.client,
    *,
    output_location: str,
    database: str,
    workgroup: str,
    query: str,
    params: Optional[Mapping[str, str]] = None,
) -> Tuple[str, str]:
    if params is None:
        params = {}

    # Substitute template variables of the format :var_name
    # Convert strings to quoted 'values' and leave numbers unquoted
    for key, value in sorted(
        params.items(),
        key=lambda x: len(x[0]),
        reverse=True,
    ):
        if isinstance(value, str):
            value = f"'{value}'"
        query = query.replace(f":{key}", str(value))

    query_execution = athena.start_query_execution(
        QueryString=query,
        ResultConfiguration={"OutputLocation": output_location},
        WorkGroup=workgroup,
        QueryExecutionContext={
            "Database": database,
            "Catalog": "AwsDataCatalog",
        },
    )
    query_execution_id = query_execution["QueryExecutionId"]

    _wait_for_query_completion(athena, query_execution_id)

    return query_execution_id


def execute(
    athena: boto3.client,
    output_location: str,
    database: str,
    workgroup: str,
    query: str,
    params: Optional[Mapping[str, str]] = None,
    limit: Optional[int] = None,
    cursor: Optional[str] = None,
):
    query_execution_id, token = (
        cursor.split(":")
        if cursor
        else [
            _execute(
                athena,
                query=query,
                database=database,
                workgroup=workgroup,
                output_location=output_location,
                params=params,
            ),
            None,
        ]
    )

    paginator = athena.get_paginator("get_query_results")
    pagination_config = {}

    if token:
        pagination_config = {"StartingToken": token}

    if limit:
        # Add +1 to account for header on first page
        pagination_config["PageSize"] = limit + 1 if token is None else limit

    response = next(
        iter(
            paginator.paginate(
                QueryExecutionId=query_execution_id,
                PaginationConfig=pagination_config,
            )
        ),
        None,
    )

    rows = _process_result_set(
        response["ResultSet"],
        includes_header=token is None,
    )
    cursor = (
        f"{query_execution_id}:{response['NextToken']}"
        if response.get("NextToken")
        else None
    )

    return [rows, cursor]


class SqlClient(Protocol):
    def execute(
        self,
        query: str,
        *,
        params: Mapping[str, str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ): ...


class AthenaClient(SqlClient):
    def __init__(
        self,
        database: str,
        athena_workgroup: str,
        athena_output_location: str,
        athena=boto3.client("athena"),
    ):
        self.__database = database
        self.__athena_workgroup = athena_workgroup
        self.__athena_output_location = athena_output_location
        self.__athena = athena

    def execute(
        self,
        query: str,
        *,
        params: Mapping[str, str] = None,
        limit: Optional[int] = None,
        cursor: Optional[str] = None,
    ):
        if params is None:
            params = {}

        return execute(
            self.__athena,
            self.__athena_output_location,
            self.__database,
            self.__athena_workgroup,
            query,
            params,
            limit=limit,
            cursor=cursor,
        )
