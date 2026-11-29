using System.Text.Json;
using Daas.Domain.Entities;

namespace Daas.Api.Generation;

internal static class AiGenerationOutputValidator
{
    public static List<object>? TryValidate(string json, Schema schema, int count)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Array || root.GetArrayLength() != count) return null;

            var expectedFields = schema.Fields.ToDictionary(field => field.FieldName, StringComparer.Ordinal);
            var records = new List<object>(count);
            foreach (var item in root.EnumerateArray())
            {
                var values = ReadObject(item, expectedFields);
                if (values is null) return null;
                records.Add(values);
            }

            return records;
        }
        catch (JsonException)
        {
            return null;
        }
        catch (ArgumentException)
        {
            return null;
        }
    }

    private static Dictionary<string, object>? ReadObject(JsonElement item, Dictionary<string, FieldDefinition> fields)
    {
        if (item.ValueKind != JsonValueKind.Object) return null;
        var values = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var property in item.EnumerateObject())
        {
            if (!fields.TryGetValue(property.Name, out var field) || values.ContainsKey(property.Name))
                return null;
            if (field.FieldType == FieldTypes.OBJECT)
            {
                var children = field.Fields!.ToDictionary(child => child.FieldName, StringComparer.Ordinal);
                var nested = ReadObject(property.Value, children);
                if (nested is null) return null;
                values.Add(property.Name, nested);
            }
            else
            {
                if (!MatchesType(property.Value, field.FieldType)) return null;
                values.Add(property.Name, property.Value.Clone());
            }
        }
        return values.Count == fields.Count ? values : null;
    }

    private static bool MatchesType(JsonElement value, FieldTypes type) => type switch
    {
        FieldTypes.INT => value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out _),
        FieldTypes.FLOAT => value.ValueKind == JsonValueKind.Number && value.TryGetSingle(out _),
        FieldTypes.DOUBLE => value.ValueKind == JsonValueKind.Number && value.TryGetDouble(out _),
        FieldTypes.BOOLEAN => value.ValueKind is JsonValueKind.True or JsonValueKind.False,
        FieldTypes.STRING => value.ValueKind == JsonValueKind.String,
        FieldTypes.CHAR => value.ValueKind == JsonValueKind.String && value.GetString()?.Length == 1,
        FieldTypes.GUID or FieldTypes.UUID => value.ValueKind == JsonValueKind.String && Guid.TryParse(value.GetString(), out _),
        FieldTypes.DATE or FieldTypes.DATETIME => value.ValueKind == JsonValueKind.String && DateTime.TryParse(value.GetString(), out _),
        _ => false
    };
}
