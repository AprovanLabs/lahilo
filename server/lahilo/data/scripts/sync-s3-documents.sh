#!/bin/bash

set -e

while getopts "c:b:f:" flag; do
    case "$flag" in
        b) BUCKET_NAME=${OPTARG};;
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

tmp_dir=$(mktemp -d)

echo "Syncing to a temporary directory: ${tmp_dir}"

num_files_synced=0

for file in $(find ${FILE_DIR} ${args[@]} ); do
    # Skip files that are not '.json' or '.txt'
    if [[ ! ${file} =~ \.(json|txt)$ ]]; then
        continue
    fi

    # Convert any ':' characters to '%3A'
    new_path=${file//:/%3A}

    # Copy the file to the temporary directory
    file_dir=$(dirname ${new_path})
    mkdir -p ${tmp_dir}/${file_dir}
    cp ${file} ${tmp_dir}/${new_path}

    num_files_synced=$((num_files_synced+1))
done

if [[ ${VERBOSE} == "true" ]]; then
    echo "Syncing ${num_files_synced} files to s3://${BUCKET_NAME}"
    echo ""
    echo "aws s3 sync --quiet ${tmp_dir} s3://${BUCKET_NAME}"
fi

# Sync the file to S3
aws s3 sync --quiet ${tmp_dir} s3://${BUCKET_NAME}

# Clear the checkpoint file
if [[ -n ${CHECKPOINT_FILE} ]]; then
    echo "$(date): ${num_files_synced}" >> ${CHECKPOINT_FILE}
fi
