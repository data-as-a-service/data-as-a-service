using Daas.Domain.Entities;

namespace Daas.Api.Generation;

internal static class AiGenerationJsonSchema
{
    public static object Build(Schema schema, int count) => new
    {
        type = "array",
        minItems = count,
        maxItems = count,
        items = DescribeObject(schema.Fields)
    };

    private static object DescribeObject(List<FieldDefinition> fields)
    {
        var properties = fields.ToDictionary(field => field.FieldName, DescribeField, StringComparer.Ordinal);
        return new
        {
            type = "object",
            properties,
            required = properties.Keys.ToArray(),
            additionalProperties = false
        };
    }

    private static object DescribeField(FieldDefinition field) => field.FieldType switch
    {
        FieldTypes.OBJECT => DescribeObject(field.Fields!),
        FieldTypes.INT => new { type = "integer" },
        FieldTypes.FLOAT or FieldTypes.DOUBLE => new { type = "number" },
        FieldTypes.BOOLEAN => new { type = "boolean" },
        FieldTypes.GUID or FieldTypes.UUID => new { type = "string", format = "uuid" },
        FieldTypes.DATE => new { type = "string", format = "date" },
        FieldTypes.DATETIME => new { type = "string", format = "date-time" },
        _ => new { type = "string" }
    };
}
