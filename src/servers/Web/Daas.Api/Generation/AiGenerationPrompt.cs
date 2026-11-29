using System.Text.Json;
using Daas.Domain.Entities;

namespace Daas.Api.Generation;

internal static class AiGenerationPrompt
{
    public static string Build(Schema schema, int count)
    {
        return $"Return exactly {count} realistic JSON objects as an array. Each object must contain exactly these fields with values matching their types: {DescribeObject(schema.Fields)}. Return JSON only.";
    }

    private static string DescribeObject(List<FieldDefinition> fields)
    {
        var members = fields.Select(field =>
        {
            var type = field.FieldType == FieldTypes.OBJECT ? DescribeObject(field.Fields!) : field.FieldType.ToString();
            return $"{JsonSerializer.Serialize(field.FieldName)}: {type}";
        });
        return "{" + string.Join(", ", members) + "}";
    }
}
