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
    id VARCHAR PRIMARY KEY,
    group_id VARCHAR NOT NULL,
    document_id VARCHAR NOT NULL,
    lang VARCHAR(4),
    variant VARCHAR(4),
    title TEXT NOT NULL,
    "description" TEXT,
    "author" TEXT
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
