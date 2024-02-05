#!/bin/bash

set -e

while getopts "c:p:f:" flag; do
    case "$flag" in
        p) BUCKET_PATH=${OPTARG};;
        f) FILE_DIR=${OPTARG};;
        c) CHECKPOINT_FILE=${OPTARG};;
    esac
done

args=(
    -type f
)

if [[ -n ${CHECKPOINT_FILE} ]]; then
    args+=(-newer ${CHECKPOINT_FILE})
fi

num_files_synced=0
for file in $(find ${FILE_DIR} ${args[@]} ); do
    # Skip files that are not '.json' or '.txt'
    if [[ ! ${file} =~ \.(json|txt)$ ]]; then
        continue
    fi

    # Remove the file directory from the file path
    s3_prefix=${file#${FILE_DIR}}

    # Remove leading '/'
    s3_prefix=${s3_prefix#/}

    # Convert any ':' characters to '%3A'
    s3_prefix=${s3_prefix//:/%3A}

    if [[ ${VERBOSE} == "true" ]]; then
        echo "aws s3 cp ${file} s3://${BUCKET_PATH}/${s3_prefix}"
    fi

    # Sync the file to S3
    aws s3 cp --quiet ${file} s3://${BUCKET_PATH}/${s3_prefix}
    num_files_synced=$((num_files_synced+1))
done

# Clear the checkpoint file
if [[ -n ${CHECKPOINT_FILE} ]]; then
    echo "$(date): ${num_files_synced}" >> ${CHECKPOINT_FILE}
fi
