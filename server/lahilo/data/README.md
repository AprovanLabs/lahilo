# Documents Bucket

This bucket is used to store documents that are uploaded by users. The documents are stored in the following structure:

```txt
<documents_bucket_name>
└── group=public
    ├── group_id=demo
    ├── group_id=poetry
    ├── group_id=community
    └── group_id=...
└── group=users
    └── group_id=<cognito_sub>
└── group=orgs
    └── group_id=<org_uuid>
```

Each of these directory structures contain the same structure of documents. The documents are stored in the following structure:

```txt
lang=<lang_id>
└── variant=<variant_id>
    └── document_id=<document_id>
        ├── document.epub
        ├── info=metadata
        │   └── meta.json
        ├── section_type=chapter
        │   └── section_id=<section_id>
        └── to_lang=<lang_id>
            └── to_variant=<variant_id>
                └── to_lang_meta.json
```

**Note**: The document ID includes the group/group ID so as to:

1. Authorize incoming requests to the correct group without a mapping table
2. Prevent collisions between documents with the same ID in different groups

_e.g. `users:b4f6e7f4-7b2f-4b31-8ec1-540a5a62ec32:0f0f722f-4333-4d99-8b02-c65829385de9`_

## Schemas

```sql
CREATE TABLE documents (
  id string,
  title string,
  author string,
  description string,
  url string,
  format string,
  file_name string,
  subjects array<string>,
  difficulty int,
  num_chapters int,
  license string,
  popularity int,
  index array<
    struct<
      chapter_num:int,
      num_characters:int,
      title:string
    >
  >,
  to_langs array<string>,

  -- Partitions
  group string,
  group_id string,
  lang string,
  variant string,
  document_id string,
  info string,
);
```

```sql
CREATE TABLE document_translations (
    id VARCHAR PRIMARY KEY,
    group_id VARCHAR NOT NULL,
    document_id VARCHAR NOT NULL,
    lang VARCHAR(4),
    variant VARCHAR(4),
    to_lang VARCHAR(4),
    to_variant VARCHAR(4),
    "mapping" JSONB NOT NULL
);
```

## Syncing with S3

This 'data' bucket is a partial mirror of the S3 bucket. If loading documents into S3 direction, the [sync-s3-documents.sh](../../../infra/scripts/sync-s3-documents.sh) script uses a checkpoint file (.CHECKPOINT) to keep track of the last synced document time and number of documents synced. Only 'new' documents on the file system are copied.

While this sounds like a stripped-down version of `aws s3 sync`, this alternative path is required due to an issue with special characters in S3 file prefixes. The ':' character must be aliased to '%3A' when copying to the S3 bucket (https://stackoverflow.com/a/58811465). The files show up with a ':' in the S3 console/Athena, but may now be properly queried via Athena/Presto.
