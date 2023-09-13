from boto3.dynamodb.types import TypeSerializer, TypeDeserializer


def serialize(item, type_serializer: TypeSerializer = TypeSerializer()):
    serialized_item = type_serializer.serialize(
        vars(item) if hasattr(item, "__dict__") else item
    )

    return item if "M" not in serialized_item else serialized_item["M"]


def deserialize(r, type_deserializer=TypeDeserializer()):
    return type_deserializer.deserialize({"M": r})
